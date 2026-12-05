// liep.io Serverless Real-Time Online Multiplayer Manager — Netcode v3 (v41)
// Multi-strategy zero-backend WebRTC DataChannels + local BroadcastChannel bridge:
//   1. Trystero 0.27 (@trystero-p2p/nostr + @trystero-p2p/mqtt + @trystero-p2p/torrent in parallel!)
//      Reliable 'msg' channel for control/static/meta + direct pre-negotiated unordered/unreliable
//      RTCDataChannel ('liep-fast', ordered: false, maxRetransmits: 0) with bufferedAmount backpressure!
//   2. BroadcastChannel bridge — instant <2ms sync across tabs on the same browser / local verification.
// Features 0ms Guest Client-Side Prediction with sim-accurate acks & adaptive Host sim-rate sync,
// <12KiB single-frame 20Hz delta snapshots, zero bufferbloat backpressure, live RTT ping, and background-tab Host yield.

import { TANKS, TIER_LEVELS, getAvailableUpgrades } from './tanks.js?v=48';
import { GAME_MODES, LEVEL_XP, MAX_LEVEL } from './config.js?v=48';

// Permanent app namespace — NEVER tie to patch numbers so cached & fresh tabs always meet in the same lobby!
const APP_ID = 'landrcy.github.io/liep';
const FAST_DC_ID = 77;
const FAST_DC_MAX_BYTES = 15200;
const FAST_DC_MAX_BUFFER = 32768;

const RTC_CONFIG = {
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ],
};

// Load multiple independent decentralized signaling strategies in parallel (Nostr primary, MQTT + Torrent backups)
const TRYSTERO_STRATEGIES = [
  {
    id: 'nostr',
    label: 'Nostr',
    urls: [
      'https://esm.sh/@trystero-p2p/nostr@0.27.0',
      'https://cdn.jsdelivr.net/npm/@trystero-p2p/nostr@0.27.0/+esm',
    ],
  },
  {
    id: 'mqtt',
    label: 'MQTT',
    urls: [
      'https://esm.sh/@trystero-p2p/mqtt@0.27.0',
      'https://cdn.jsdelivr.net/npm/@trystero-p2p/mqtt@0.27.0/+esm',
    ],
  },
  {
    id: 'torrent',
    label: 'Torrent',
    urls: [
      'https://esm.sh/@trystero-p2p/torrent@0.27.0',
      'https://cdn.jsdelivr.net/npm/@trystero-p2p/torrent@0.27.0/+esm',
    ],
  },
];

const strategyModPromises = new Map();
function loadStrategyModule(strat) {
  if (strategyModPromises.has(strat.id)) return strategyModPromises.get(strat.id);
  const p = (async () => {
    for (const url of strat.urls) {
      try {
        const mod = await import(/* @vite-ignore */ url);
        if (mod && typeof mod.joinRoom === 'function') return mod;
      } catch {
        // Offline, blocked CDN, or relay package unavailable — try next mirror/strategy
      }
    }
    return null;
  })();
  strategyModPromises.set(strat.id, p);
  return p;
}

function makeSortablePeerId() {
  // Zero-padded timestamp ensures the earliest player in a room wins Host election cleanly
  const ts = String(Date.now()).padStart(14, '0');
  const rand = Math.random().toString(36).slice(2, 7).padEnd(5, '0');
  return `p_${ts}_${rand}`;
}

export function sanitizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export class OnlineSession {
  constructor(engine) {
    this.engine = engine;
    this.active = false;
    this.role = 'solo'; // 'solo' | 'host' | 'guest'
    this.modeId = 'ffa';
    this.roomCode = ''; // '' means Public Lobby for current mode
    this.roomKey = '';
    this.nick = 'Player';
    this.startLevel = 1;
    this.selfId = '';
    this.hostId = null;
    this.hostPriority = 0; // Lower wins; increments if Host yields while tab is hidden

    // Connected remote peers keyed by logical peerId
    // peer = { id, via, rtcLinks, bestStratId, lastSeen, nick, modeId, joined,
    //          hidden, hostPriority, lastInputSeq, snapSeq, forceFull, staticSentVer }
    this.peers = new Map();
    // Map `${stratId}:${rtcPeerId}` -> logical peerId
    this.rtcToLogical = new Map();

    // Transports
    this.bc = null;
    this.rtcTransports = []; // [{ id, label, room, send, sendFast, fastChannels, inFlightFast }]
    this.rtcReady = false;
    this.rtcConnecting = false;
    this.activeStrategies = [];
    this.transportLabel = 'Offline';
    this._pendingLeavePromise = Promise.resolve();
    this._retryTimers = new Set();

    // Tick accumulators & live telemetry
    this._snapAccum = 0;
    this._metaAccum = 0;
    this._inputAccum = 0;
    this._hbAccum = 0;
    this._pingAccum = 0;
    this._lastInputSig = '';
    this._lastSnapSeq = 0;
    this._needFullSnap = false;
    this._lastFullReqAt = 0;
    this._lastStatusSig = '';
    this._guestSpawnedOnce = false;
    this._guestJoinedSentTo = null;
    this._sessionNonce = 0;
    this.pingMs = null; // Smoothed EWMA RTT in ms (Guest)

    // Background-tab Host protection (keeps room ticking + auto-yields if hidden >4s!)
    this._bgTimer = null;
    this._bgLastMs = 0;
    this._hiddenSince = 0;

    // Callbacks wired by main.js / ui.js
    this.onStatusChange = null;
    this.onGuestDeath = null;
    this.onToast = null;
    this.onModeSync = null;

    // Hook Host-side remote player death notifications
    this.engine.onRemotePlayerDeath = (victim, summary) => {
      if (!this.active || this.role !== 'host' || !victim?.peerId) return;
      this._sendTo(victim.peerId, 'death', summary, false);
    };

    window.addEventListener('beforeunload', () => {
      if (this.active) {
        this._broadcast('bye', { id: this.selfId });
      }
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => this._handleVisibilityChange());
    }
  }

  isOnline() {
    return this.active;
  }

  isHost() {
    return this.active && this.role === 'host';
  }

  isGuest() {
    return this.active && this.role === 'guest';
  }

  getSnapshotRateHz() {
    const n = this.peers.size;
    if (n <= 4) return 20;
    return 15;
  }

  getPlayerCount() {
    if (!this.active) return 1;
    if (this.role === 'guest') {
      return Math.max(this.peers.size + 1, this.engine.remoteHumanCount || 1);
    }
    return this.peers.size + 1;
  }

  getStatus() {
    return {
      online: this.active,
      role: this.role,
      modeId: this.modeId,
      roomCode: this.roomCode,
      roomLabel: this.roomCode ? `ROOM ${this.roomCode}` : 'PUBLIC',
      playerCount: this.getPlayerCount(),
      transport: this.transportLabel,
      rtcReady: this.rtcReady,
      rtcConnecting: this.rtcConnecting,
      strategies: [...this.activeStrategies],
      pingMs: this.pingMs !== null ? Math.round(this.pingMs) : null,
      tickHz: this.getSnapshotRateHz(),
    };
  }

  getInviteUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', this.modeId || this.engine.mode.id);
    if (this.roomCode) {
      url.searchParams.set('room', this.roomCode);
    } else {
      url.searchParams.delete('room');
    }
    return url.toString();
  }

  _notifyStatus(force = false) {
    if (!this.onStatusChange) return;
    const st = this.getStatus();
    const sig = `${st.online ? 1 : 0}|${st.role}|${st.modeId}|${st.roomCode}|${st.playerCount}|${st.transport}|${st.rtcReady ? 1 : 0}|${st.rtcConnecting ? 1 : 0}|${st.pingMs ?? ''}|${st.tickHz}`;
    if (!force && sig === this._lastStatusSig) return;
    this._lastStatusSig = sig;
    this.onStatusChange(st);
  }

  _scheduleRetry(fn, delayMs) {
    const tid = setTimeout(() => {
      this._retryTimers.delete(tid);
      fn();
    }, delayMs);
    this._retryTimers.add(tid);
  }

  _clearRetryTimers() {
    for (const tid of this._retryTimers) clearTimeout(tid);
    this._retryTimers.clear();
  }

  _stopBgTicker() {
    if (this._bgTimer) {
      clearInterval(this._bgTimer);
      this._bgTimer = null;
    }
  }

  _handleVisibilityChange() {
    if (!this.active) {
      this._stopBgTicker();
      return;
    }
    const isHidden = typeof document !== 'undefined' && document.hidden;
    if (isHidden) {
      this._hiddenSince = performance.now();
      this._broadcast('hello', this._helloPayload());
      // Keep Host simulation & snapshot loop running while briefly tabbed away
      if (this.role === 'host' && !this._bgTimer) {
        this._bgLastMs = performance.now();
        this._bgTimer = setInterval(() => {
          if (!this.active || this.role !== 'host' || !document.hidden) {
            this._stopBgTicker();
            return;
          }
          const now = performance.now();
          const dt = Math.min(0.05, Math.max(0.01, (now - this._bgLastMs) / 1000));
          this._bgLastMs = now;
          try {
            if (this.peers.size > 0) {
              this.engine.step(dt);
            }
            this.tick(dt);
          } catch {}
          // If Host stays hidden >4s and an active foreground peer exists, smoothly hand off Host!
          if (now - this._hiddenSince > 4000) {
            let hasActiveForegroundPeer = false;
            for (const peer of this.peers.values()) {
              if (!peer.hidden) {
                hasActiveForegroundPeer = true;
                break;
              }
            }
            if (hasActiveForegroundPeer) {
              this.hostPriority++;
              this._broadcast('hello', this._helloPayload());
              this._recomputeHost();
              this._stopBgTicker();
            }
          }
        }, 33);
      }
    } else {
      this._hiddenSince = 0;
      this._stopBgTicker();
      this._broadcast('hello', this._helloPayload());
    }
  }

  _helloPayload() {
    return {
      id: this.selfId,
      nick: this.nick,
      modeId: this.modeId,
      h: (typeof document !== 'undefined' && document.hidden) ? 1 : 0,
      hp: this.hostPriority,
    };
  }

  // ==================== JOIN / LEAVE ====================
  join(modeId, roomCode = '', nick = 'Player', startLevel = 1) {
    this.leave(true);

    const cleanCode = sanitizeRoomCode(roomCode);
    this.active = true;
    this.role = 'host'; // Start immediately as provisional host so gameplay begins with 0ms latency
    this.modeId = modeId || 'ffa';
    this.roomCode = cleanCode;
    // Private rooms are MODE-AGNOSTIC so friends sharing a Room Code ALWAYS meet even if they picked different modes!
    this.roomKey = cleanCode ? `room-${cleanCode}` : `pub-${this.modeId}`;
    this.nick = (nick || 'Player').trim().slice(0, 18) || 'Player';
    this.startLevel = Math.max(1, startLevel | 0);
    this.selfId = makeSortablePeerId();
    this.hostId = this.selfId;
    this.hostPriority = 0;
    this.peers.clear();
    this.rtcToLogical.clear();
    this._snapAccum = 0;
    this._metaAccum = 0;
    this._inputAccum = 0;
    this._hbAccum = 0;
    this._pingAccum = 0;
    this._lastInputSig = '';
    this._lastSnapSeq = 0;
    this._needFullSnap = false;
    this._lastFullReqAt = 0;
    this._lastStatusSig = '';
    this._guestSpawnedOnce = false;
    this._guestJoinedSentTo = null;
    this.pingMs = null;
    this.rtcReady = false;
    this.rtcConnecting = true;
    this.activeStrategies = [];
    this.transportLabel = 'Connecting...';
    const nonce = ++this._sessionNonce;

    // 1. BroadcastChannel (instant same-browser / multi-tab P2P bridge, permanent channel prefix)
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(`liep-online:${this.roomKey}`);
        this.bc.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg.from === this.selfId) return;
          if (msg.to && msg.to !== this.selfId) return;
          this._handleMessage(msg.from, msg.t, msg.d, 'bc', null, null);
        };
      } catch {
        this.bc = null;
      }
    }

    // Immediate local discovery ping (+ quick retry for simultaneous opens)
    this._broadcast('hello', this._helloPayload());
    this._scheduleRetry(() => {
      if (!this.active || nonce !== this._sessionNonce) return;
      this._broadcast('hello', this._helloPayload());
    }, 350);
    this._notifyStatus(true);

    // 2. Parallel multi-strategy Trystero WebRTC (Nostr + MQTT + Torrent relays, zero backend!)
    this._initWebRTC(nonce, this.roomKey);
  }

  async _initWebRTC(nonce, roomKey) {
    // Wait for any previous Trystero room.leave() to settle so rejoining the same roomKey never throws
    try {
      await this._pendingLeavePromise;
    } catch {}
    if (!this.active || nonce !== this._sessionNonce) return;

    const tasks = TRYSTERO_STRATEGIES.map((strat) => this._attachStrategy(strat, nonce, roomKey));
    await Promise.allSettled(tasks);

    if (!this.active || nonce !== this._sessionNonce) return;
    this.rtcConnecting = false;
    if (this.rtcTransports.length === 0) {
      this.transportLabel = 'LAN Only';
    }
    this._notifyStatus();
  }

  async _attachStrategy(strat, nonce, roomKey) {
    const mod = await loadStrategyModule(strat);
    if (!mod || !this.active || nonce !== this._sessionNonce) return;

    let room = null;
    try {
      room = mod.joinRoom(
        {
          appId: APP_ID,
          identity: 'none',
          trickleIce: true,
          rtcConfig: RTC_CONFIG,
        },
        roomKey
      );
    } catch {
      return;
    }

    if (!this.active || nonce !== this._sessionNonce) {
      try { await room.leave(); } catch {}
      return;
    }

    const action = room.makeAction('msg');
    if (!action || typeof action.send !== 'function' || typeof action.onMessage !== 'function') {
      try { await room.leave(); } catch {}
      return;
    }

    // Per-peer direct unordered/unreliable RTCDataChannels (true UDP-like fast lane, zero SCTP HOL blocking!)
    const fastChannels = new Map(); // rtcPeerId -> RTCDataChannel
    const inFlightFast = new Map(); // rtcPeerId -> boolean (backpressure gate for fallback channel)

    const onIncoming = (pkt, ctx) => {
      if (!this.active || nonce !== this._sessionNonce) return;
      const rtcPeerId = typeof ctx === 'string' ? ctx : ctx?.peerId;
      if (!pkt || !pkt.from || pkt.from === this.selfId) return;
      if (pkt.to && pkt.to !== this.selfId) return;
      if (rtcPeerId) {
        this.rtcToLogical.set(`${strat.id}:${rtcPeerId}`, pkt.from);
        ensureFastChannel(rtcPeerId);
      }
      this._handleMessage(pkt.from, pkt.t, pkt.d, 'rtc', strat.id, rtcPeerId || null);
    };

    const ensureFastChannel = (rtcPeerId) => {
      if (!rtcPeerId || fastChannels.has(rtcPeerId)) return;
      try {
        const peersMap = typeof room.getPeers === 'function' ? room.getPeers() : null;
        const entry = peersMap ? peersMap[rtcPeerId] : null;
        const pc = entry?.connection || (typeof RTCPeerConnection !== 'undefined' && entry instanceof RTCPeerConnection ? entry : null);
        if (!pc || typeof pc.createDataChannel !== 'function' || pc.connectionState === 'closed') return;
        const dc = pc.createDataChannel('liep-fast', {
          ordered: false,
          maxRetransmits: 0,
          negotiated: true,
          id: FAST_DC_ID,
        });
        dc.onmessage = (ev) => {
          if (!this.active || nonce !== this._sessionNonce) return;
          try {
            const pkt = typeof ev.data === 'string' ? JSON.parse(ev.data) : null;
            if (pkt) onIncoming(pkt, rtcPeerId);
          } catch {}
        };
        dc.onclose = () => {
          if (fastChannels.get(rtcPeerId) === dc) fastChannels.delete(rtcPeerId);
        };
        dc.onerror = () => {
          if (fastChannels.get(rtcPeerId) === dc) fastChannels.delete(rtcPeerId);
        };
        fastChannels.set(rtcPeerId, dc);
      } catch {}
    };

    const sendReliable = (pkt, rtcPeerId = null) => {
      try {
        const res = rtcPeerId ? action.send(pkt, { target: rtcPeerId }) : action.send(pkt);
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {}
    };

    const sendFast = (pkt, rtcPeerId = null) => {
      if (rtcPeerId) {
        ensureFastChannel(rtcPeerId);
        const dc = fastChannels.get(rtcPeerId);
        if (dc && dc.readyState === 'open') {
          // Hard backpressure gate: NEVER pile up stale snapshots in WebRTC's SCTP send buffer!
          if ((dc.bufferedAmount || 0) > FAST_DC_MAX_BUFFER) return false;
          try {
            const raw = JSON.stringify(pkt);
            if (raw.length <= FAST_DC_MAX_BYTES) {
              dc.send(raw);
              return true;
            }
          } catch {}
        }
        // Fallback via Trystero 'msg' channel with strict single-in-flight backpressure (zero bufferbloat!)
        if (inFlightFast.get(rtcPeerId)) return false;
        inFlightFast.set(rtcPeerId, true);
        try {
          const res = action.send(pkt, { target: rtcPeerId });
          if (res && typeof res.finally === 'function') {
            res.catch(() => {}).finally(() => inFlightFast.delete(rtcPeerId));
          } else {
            inFlightFast.delete(rtcPeerId);
          }
          return true;
        } catch {
          inFlightFast.delete(rtcPeerId);
          return false;
        }
      }
      sendReliable(pkt, null);
      return true;
    };

    const transport = {
      id: strat.id,
      label: strat.label,
      room,
      send: sendReliable,
      sendFast,
      fastChannels,
      inFlightFast,
    };
    this.rtcTransports.push(transport);
    this.rtcReady = true;
    if (!this.activeStrategies.includes(strat.label)) {
      this.activeStrategies.push(strat.label);
    }
    this.transportLabel = `WebRTC (${this.activeStrategies.join('+')})`;

    action.onMessage(onIncoming);

    const sendHelloToRtcPeer = (rtcPeerId) => {
      if (!this.active || nonce !== this._sessionNonce || !rtcPeerId) return;
      ensureFastChannel(rtcPeerId);
      sendReliable(
        {
          from: this.selfId,
          to: null,
          t: 'hello',
          d: this._helloPayload(),
        },
        rtcPeerId
      );
    };

    room.onPeerJoin((info) => {
      if (!this.active || nonce !== this._sessionNonce) return;
      const rtcPeerId = typeof info === 'string' ? info : info?.peerId;
      if (!rtcPeerId) return;
      ensureFastChannel(rtcPeerId);
      // Burst hello immediately + two staggered retries so DataChannel warmup never drops a handshake!
      sendHelloToRtcPeer(rtcPeerId);
      const mapKey = `${strat.id}:${rtcPeerId}`;
      this._scheduleRetry(() => {
        if (!this.rtcToLogical.has(mapKey)) sendHelloToRtcPeer(rtcPeerId);
      }, 450);
      this._scheduleRetry(() => {
        if (!this.rtcToLogical.has(mapKey)) sendHelloToRtcPeer(rtcPeerId);
      }, 1400);
    }, { replay: true });

    room.onPeerLeave((info) => {
      const rtcPeerId = typeof info === 'string' ? info : info?.peerId;
      if (!rtcPeerId) return;
      const dc = fastChannels.get(rtcPeerId);
      if (dc) {
        try { dc.close(); } catch {}
        fastChannels.delete(rtcPeerId);
      }
      inFlightFast.delete(rtcPeerId);
      const mapKey = `${strat.id}:${rtcPeerId}`;
      const logicalId = this.rtcToLogical.get(mapKey);
      this.rtcToLogical.delete(mapKey);
      if (!logicalId) return;
      const peer = this.peers.get(logicalId);
      if (!peer) return;
      peer.rtcLinks.delete(strat.id);
      if (peer.bestStratId === strat.id) peer.bestStratId = null;
      // Only drop this player if they have NO remaining transport links (neither BroadcastChannel nor another WebRTC strategy!)
      if (peer.via !== 'bc' && peer.rtcLinks.size === 0) {
        this._removePeer(logicalId);
      }
    });

    this._notifyStatus();
  }

  leave(silent = false) {
    if (this.active) {
      this._broadcast('bye', { id: this.selfId });
    }
    this._sessionNonce++;
    this._clearRetryTimers();
    this._stopBgTicker();

    if (this.bc) {
      try { this.bc.close(); } catch {}
      this.bc = null;
    }

    const oldTransports = this.rtcTransports.splice(0, this.rtcTransports.length);
    if (oldTransports.length > 0) {
      for (const tr of oldTransports) {
        if (tr.fastChannels) {
          for (const dc of tr.fastChannels.values()) {
            try { dc.close(); } catch {}
          }
          tr.fastChannels.clear();
        }
        if (tr.inFlightFast) tr.inFlightFast.clear();
      }
      this._pendingLeavePromise = Promise.allSettled(
        oldTransports.map((tr) => {
          try {
            return Promise.resolve(tr.room.leave());
          } catch {
            return Promise.resolve();
          }
        })
      );
    }

    this.rtcReady = false;
    this.rtcConnecting = false;
    this.activeStrategies = [];
    this.transportLabel = 'Offline';

    if (this.role === 'host') {
      for (const peerId of this.peers.keys()) {
        this.engine.removeRemotePlayer(peerId);
      }
    }
    this.peers.clear();
    this.rtcToLogical.clear();
    this.active = false;
    this.role = 'solo';
    this.hostId = null;
    this.hostPriority = 0;
    this.pingMs = null;
    this._lastSnapSeq = 0;
    this._needFullSnap = false;
    this._guestSpawnedOnce = false;
    this._guestJoinedSentTo = null;
    this.engine._remoteLeaderboard = null;
    this.engine._remoteLeader = null;
    this.engine.remoteHumanCount = 1;
    this.engine.resetGuestPrediction();
    if (!silent) this._notifyStatus();
  }

  // ==================== TRANSPORT SEND HELPERS ====================
  _broadcast(type, data) {
    const pkt = { from: this.selfId, to: null, t: type, d: data };
    if (this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
    }
    for (let i = 0; i < this.rtcTransports.length; i++) {
      this.rtcTransports[i].send(pkt, null);
    }
  }

  _sendTo(targetPeerId, type, data, fast = false) {
    const peer = this.peers.get(targetPeerId);
    const pkt = { from: this.selfId, to: targetPeerId, t: type, d: data };

    // Prefer <2ms BroadcastChannel if peer is on same browser
    if (peer?.via === 'bc' && this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
      return;
    }

    // Single-best-link WebRTC routing (never spam duplicate snapshots across all 3 relays!)
    if (peer?.rtcLinks && peer.rtcLinks.size > 0) {
      if (peer.bestStratId && peer.rtcLinks.has(peer.bestStratId)) {
        const bestTr = this.rtcTransports.find((tr) => tr.id === peer.bestStratId);
        if (bestTr) {
          const rtcPeerId = peer.rtcLinks.get(bestTr.id);
          if (fast) bestTr.sendFast(pkt, rtcPeerId);
          else bestTr.send(pkt, rtcPeerId);
          return;
        }
      }
      for (let i = 0; i < this.rtcTransports.length; i++) {
        const tr = this.rtcTransports[i];
        const rtcPeerId = peer.rtcLinks.get(tr.id);
        if (rtcPeerId) {
          peer.bestStratId = tr.id;
          if (fast) tr.sendFast(pkt, rtcPeerId);
          else tr.send(pkt, rtcPeerId);
          return;
        }
      }
    }

    // Fallback broadcast if peer link map isn't populated yet
    if (this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
    }
    for (let i = 0; i < this.rtcTransports.length; i++) {
      if (fast) this.rtcTransports[i].sendFast(pkt, null);
      else this.rtcTransports[i].send(pkt, null);
    }
  }

  // ==================== PEER & HOST ELECTION ====================
  _touchPeer(peerId, via, stratId, rtcPeerId, data = null) {
    const existing = this.peers.get(peerId);
    const now = performance.now();
    const nick = data?.nick || null;
    const modeId = data?.modeId || null;
    const hasHidden = data && data.h !== undefined;
    const hasPrio = data && typeof data.hp === 'number';
    if (existing) {
      existing.lastSeen = now;
      if (via === 'bc') existing.via = 'bc'; // Prefer instant local BroadcastChannel if same browser
      if (stratId && rtcPeerId) {
        existing.rtcLinks.set(stratId, rtcPeerId);
        if (!existing.bestStratId) existing.bestStratId = stratId;
      }
      if (nick) existing.nick = nick;
      if (modeId && GAME_MODES[modeId]) existing.modeId = modeId;
      if (hasHidden) existing.hidden = !!data.h;
      if (hasPrio) existing.hostPriority = data.hp;
      return false;
    }
    const rtcLinks = new Map();
    if (stratId && rtcPeerId) rtcLinks.set(stratId, rtcPeerId);
    this.peers.set(peerId, {
      id: peerId,
      via,
      rtcLinks,
      bestStratId: stratId || null,
      lastSeen: now,
      nick: nick || 'Player',
      modeId: (modeId && GAME_MODES[modeId]) ? modeId : null,
      joined: false,
      hidden: hasHidden ? !!data.h : false,
      hostPriority: hasPrio ? data.hp : 0,
      lastInputSeq: 0,
      snapSeq: 0,
      forceFull: true,
      staticSentVer: -1,
    });
    return true;
  }

  _removePeer(peerId) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    this.peers.delete(peerId);
    if (this.role === 'host') {
      const tk = this.engine.getRemotePlayerTank(peerId);
      const name = tk?.name || peer.nick || 'Player';
      this.engine.removeRemotePlayer(peerId);
      if (this.onToast && tk) {
        this.onToast(`${name} left the arena`, '');
      }
    }
    this._recomputeHost();
    this._notifyStatus();
  }

  _syncGuestModeFromHost(hostModeId) {
    if (!hostModeId || !GAME_MODES[hostModeId]) return;
    if (this.modeId !== hostModeId) {
      this.modeId = hostModeId;
      this.engine.mode = GAME_MODES[hostModeId];
      if (this.onModeSync) this.onModeSync(hostModeId);
    }
  }

  _compareHostRank(idA, prioA, idB, prioB) {
    if (prioA !== prioB) return prioA - prioB;
    return idA < idB ? -1 : idA > idB ? 1 : 0;
  }

  _recomputeHost() {
    if (!this.active) return;
    let bestId = this.selfId;
    let bestPrio = this.hostPriority;
    for (const [id, peer] of this.peers.entries()) {
      const p = peer.hostPriority || 0;
      if (this._compareHostRank(id, p, bestId, bestPrio) < 0) {
        bestId = id;
        bestPrio = p;
      }
    }

    const prevRole = this.role;
    const prevHost = this.hostId;
    this.hostId = bestId;

    if (bestId === this.selfId) {
      this.role = 'host';
      this.pingMs = null;
      if (prevRole === 'guest') {
        // Host left or yielded — seamlessly promote this client to authoritative Arena Host!
        const prevLv = this.engine.player?.level || this.startLevel || 1;
        const prevClass = this.engine.player?.classId || 'tank';
        this.engine.initArena(this.modeId, false);
        this.engine.spawnPlayer(this.nick, prevLv);
        if (this.engine.player && prevClass !== 'tank' && TANKS[prevClass]) {
          this.engine.setTankClass(this.engine.player, prevClass);
        }
        this._guestSpawnedOnce = false;
        this._guestJoinedSentTo = null;
        this._lastSnapSeq = 0;
        this._needFullSnap = false;
        if (this.onToast) this.onToast('You are now the Arena Host!', 'is-online');
      }
    } else {
      this.role = 'guest';
      this._stopBgTicker();
      const hostPeer = this.peers.get(bestId);
      if (hostPeer?.modeId) {
        this._syncGuestModeFromHost(hostPeer.modeId);
      }
      if (prevRole !== 'guest' || prevHost !== bestId) {
        // Joining an existing Host's live arena
        this._guestSpawnedOnce = false;
        this._guestJoinedSentTo = bestId;
        this._lastInputSig = '';
        this._lastSnapSeq = 0;
        this._needFullSnap = true;
        this.pingMs = null;
        this.engine.resetGuestPrediction();
        this._sendTo(bestId, 'join', {
          nick: this.nick,
          startLevel: this.startLevel,
        }, false);
        this._sendTo(bestId, 'ping', { t: performance.now() }, false);
      }
    }
  }

  _canSendFast(targetPeerId) {
    const peer = this.peers.get(targetPeerId);
    if (!peer || peer.via === 'bc') return true;
    if (peer.rtcLinks && peer.rtcLinks.size > 0) {
      const stratId = (peer.bestStratId && peer.rtcLinks.has(peer.bestStratId))
        ? peer.bestStratId
        : peer.rtcLinks.keys().next().value;
      const tr = this.rtcTransports.find((t) => t.id === stratId);
      const rtcPeerId = tr ? peer.rtcLinks.get(tr.id) : null;
      if (tr && rtcPeerId) {
        const dc = tr.fastChannels?.get(rtcPeerId);
        if (dc && dc.readyState === 'open') {
          return (dc.bufferedAmount || 0) <= FAST_DC_MAX_BUFFER;
        }
        return !tr.inFlightFast?.get(rtcPeerId);
      }
    }
    return true;
  }

  _sendHostSyncToPeer(peerId, peer, forceFull = false) {
    if (!peer) return;
    // 1. Send static arena geometry ONCE (or whenever arena resets) on reliable channel
    if (peer.staticSentVer !== this.engine._staticVer) {
      peer.staticSentVer = this.engine._staticVer;
      this._sendTo(peerId, 'static', this.engine.exportStaticArena(), false);
    }
    const wantFull = !!(forceFull || peer.forceFull);
    // Skip building & sending a delta snapshot if the transport buffer is already busy (zero bufferbloat + keeps delta cache consistent!)
    if (!wantFull && !this._canSendFast(peerId)) return;

    const tk = this.engine.getRemotePlayerTank(peerId);
    // 2. Send compact delta on unordered/unreliable fast channel, or full keyframe reliably so chunks never vanish!
    const snap = this.engine.exportSnapshotForPeer(peerId, {
      ack: tk ? (tk._ackedInputSeq || 0) : 0,
      snapSeq: ++peer.snapSeq,
      forceFull: wantFull,
    });
    peer.forceFull = false;
    this._sendTo(peerId, 'snap', snap, !snap.pf);
    // 3. Send metadata (leaderboard/killFeed/event) on reliable channel ONLY if changed
    if (forceFull) {
      const meta = this.engine.exportMetaIfChanged(peerId, true);
      if (meta) this._sendTo(peerId, 'meta', meta, false);
    }
  }

  // ==================== INCOMING MESSAGE HANDLER ====================
  _handleMessage(fromId, type, data, via, stratId, rtcPeerId) {
    if (!this.active || !fromId) return;

    if (type === 'bye') {
      this._removePeer(fromId);
      return;
    }

    const prevPrio = this.peers.get(fromId)?.hostPriority;
    const isNew = this._touchPeer(fromId, via, stratId, rtcPeerId, type === 'hello' ? data : null);
    const peer = this.peers.get(fromId);

    // Re-elect Host if a new peer joins, someone yields priority, or an earlier host appears
    const prioChanged = type === 'hello' && prevPrio !== undefined && peer && peer.hostPriority !== prevPrio;
    if (isNew || prioChanged || (this.hostId && peer && this._compareHostRank(fromId, peer.hostPriority || 0, this.hostId, this.hostId === this.selfId ? this.hostPriority : (this.peers.get(this.hostId)?.hostPriority || 0)) < 0)) {
      if (isNew) {
        this._sendTo(fromId, 'hello', this._helloPayload(), false);
      }
      this._recomputeHost();
      this._notifyStatus();
    }

    if (type === 'hello') {
      if (this.role === 'guest' && fromId === this.hostId && data?.modeId) {
        this._syncGuestModeFromHost(data.modeId);
      }
      return;
    }

    if (type === 'hb') {
      return;
    }

    // RTT ping/pong (low-overhead live latency telemetry!)
    if (type === 'ping') {
      this._sendTo(fromId, 'pong', { t: data?.t || 0 }, false);
      return;
    }
    if (type === 'pong') {
      if (this.role === 'guest' && fromId === this.hostId && typeof data?.t === 'number') {
        const rtt = Math.max(1, Math.min(999, performance.now() - data.t));
        this.pingMs = this.pingMs === null ? rtt : (this.pingMs * 0.72 + rtt * 0.28);
        this._notifyStatus();
      }
      return;
    }

    // ---- HOST-ONLY HANDLERS ----
    if (this.role === 'host') {
      if (type === 'join') {
        const nick = data?.nick || 'Player';
        const lv = Math.max(1, Math.min(MAX_LEVEL, data?.startLevel || 1));
        if (peer) {
          peer.nick = nick;
          peer.joined = true;
          peer.lastInputSeq = 0;
          peer.forceFull = true;
          peer.staticSentVer = -1;
        }
        const spawned = this.engine.spawnRemotePlayer(fromId, nick, lv);
        if (spawned) {
          spawned._recvInputSeq = 0;
          spawned._ackedInputSeq = 0;
        }
        // Push static map + full initial keyframe + meta immediately so Guest spawns crisply
        this._sendHostSyncToPeer(fromId, peer, true);
        this._notifyStatus();
        return;
      }

      if (type === 'input') {
        // Drop stale/out-of-order inputs arriving over unordered fast channel
        if (peer && Number.isFinite(data?.s)) {
          if (data.s <= peer.lastInputSeq) return;
          peer.lastInputSeq = data.s;
        }
        if (peer && data?.nf) {
          peer.forceFull = true;
        }
        const tk = this.engine.getRemotePlayerTank(fromId);
        if (!tk || !tk.alive) return;
        // Record received input seq on tank; engine.step() copies to _ackedInputSeq ONLY AFTER simulating it!
        if (Number.isFinite(data?.s)) tk._recvInputSeq = data.s;
        tk.input.mx = Math.max(-1, Math.min(1, Number(data?.mx) || 0));
        tk.input.my = Math.max(-1, Math.min(1, Number(data?.my) || 0));
        if (Number.isFinite(data?.ax)) tk.input.aimX = data.ax;
        if (Number.isFinite(data?.ay)) tk.input.aimY = data.ay;
        tk.input.fire = !!data?.f;
        tk.input.repel = !!data?.r;
        tk.input.autoFire = !!data?.af;
        tk.input.autoSpin = !!data?.as;
        return;
      }

      if (type === 'act') {
        this._handleHostAction(fromId, data);
        return;
      }
    }

    // ---- GUEST-ONLY HANDLERS ----
    if (this.role === 'guest' && fromId === this.hostId) {
      if (type === 'static') {
        if (data?.m) this._syncGuestModeFromHost(data.m);
        this.engine.applyRemoteStatic(data);
        return;
      }

      if (type === 'meta') {
        this.engine.applyRemoteMeta(data, this.engine.player?.id || null);
        return;
      }

      if (type === 'snap') {
        // Drop out-of-order / duplicate snapshots cleanly!
        if (Number.isFinite(data?.s)) {
          if (data.s <= this._lastSnapSeq) return;
          // Rate-limit keyframe recovery requests (min 500ms apart) so transient jitter never triggers a keyframe storm!
          if (this._lastSnapSeq > 0 && data.s > this._lastSnapSeq + 2 && !data.pf) {
            const nowMs = performance.now();
            if (nowMs - this._lastFullReqAt > 500) {
              this._needFullSnap = true;
              this._lastFullReqAt = nowMs;
            }
          }
          this._lastSnapSeq = data.s;
          if (data.pf) this._needFullSnap = false;
        }
        if (data?.m) this._syncGuestModeFromHost(data.m);
        const hadPlayer = !!(this.engine.player && this.engine.player.alive);
        const missingMeta = this.engine.applyRemoteSnapshot(data);
        if (missingMeta) {
          const nowMs = performance.now();
          if (nowMs - this._lastFullReqAt > 500) {
            this._needFullSnap = true;
            this._lastFullReqAt = nowMs;
          }
        }
        if (!this._guestSpawnedOnce && this.engine.player && this.engine.player.alive) {
          this._guestSpawnedOnce = true;
          this.engine.camera.x = this.engine.player.x;
          this.engine.camera.y = this.engine.player.y;
          this._sendTo(this.hostId, 'ping', { t: performance.now() }, false);
          if (!hadPlayer && this.onToast) {
            const modeLabel = GAME_MODES[this.modeId]?.label || this.modeId.toUpperCase();
            this.onToast(`Connected online (${this.getPlayerCount()}P · ${modeLabel})!`, 'is-online');
          }
        }
        this._notifyStatus();
        return;
      }

      if (type === 'death') {
        if (this.engine.player) this.engine.player.alive = false;
        this.engine.lastDeathLevel = data?.level || 1;
        this._guestSpawnedOnce = false;
        this.engine.resetGuestPrediction();
        if (this.onGuestDeath) this.onGuestDeath(data);
        return;
      }
    }
  }

  _handleHostAction(fromId, act) {
    if (!act || !act.kind) return;
    const peer = this.peers.get(fromId);
    if (act.kind === 'respawn') {
      const nick = act.nick || peer?.nick || 'Player';
      const lv = Math.max(1, Math.min(MAX_LEVEL, act.startLevel || 1));
      if (peer) {
        peer.lastInputSeq = 0;
        peer.forceFull = true;
      }
      const spawned = this.engine.spawnRemotePlayer(fromId, nick, lv);
      if (spawned) {
        spawned._recvInputSeq = 0;
        spawned._ackedInputSeq = 0;
      }
      this._sendHostSyncToPeer(fromId, peer, true);
      return;
    }

    const tk = this.engine.getRemotePlayerTank(fromId);
    if (!tk || !tk.alive) return;

    if (act.kind === 'spendStat' && act.statKey) {
      if (act.max) {
        let guard = 0;
        while (guard++ < 20 && this.engine.spendStatPoint(tk, act.statKey)) {
          if (this.engine.admin.overclock && tk.skillPoints <= 0) break;
        }
      } else {
        this.engine.spendStatPoint(tk, act.statKey);
      }
    } else if (act.kind === 'spendSpecial') {
      if (act.max) {
        let guard = 0;
        while (guard++ < 12 && this.engine.spendSpecialPoint(tk)) {
          if (this.engine.admin.overclock && tk.skillPoints <= 0) break;
        }
      } else {
        this.engine.spendSpecialPoint(tk);
      }
    } else if (act.kind === 'upgradeClass' && act.classId) {
      const avail = getAvailableUpgrades(tk.classId, tk.level, tk.ignoredTier);
      if (avail.includes(act.classId) || (this.engine.mode.id === 'sandbox' && TANKS[act.classId])) {
        this.engine.setTankClass(tk, act.classId);
      }
    } else if (act.kind === 'ignoreUpgrade') {
      const avail = getAvailableUpgrades(tk.classId, tk.level, tk.ignoredTier);
      const firstDef = avail.length ? TANKS[avail[0]] : null;
      const curDef = TANKS[tk.classId];
      const tierLv = typeof firstDef?.tier === 'number' ? TIER_LEVELS[firstDef.tier] : null;
      const nextTier = typeof firstDef?.tier === 'number'
        ? ((firstDef.unlockLevel && tierLv && firstDef.unlockLevel < tierLv && tk.level < tierLv) ? (firstDef.tier - 0.5) : firstDef.tier)
        : (typeof curDef?.tier === 'number' ? curDef.tier + 1 : 99);
      tk.ignoredTier = tk.classId === 'tank'
        ? Math.max(nextTier, tk.ignoredTier + 1)
        : Math.max(nextTier, tk.ignoredTier);
    } else if (act.kind === 'toggleAnchor') {
      this.engine.toggleSmolAnchor(tk);
    } else if (act.kind === 'gojoPurple') {
      this.engine.triggerGojoPurple(tk);
    } else if (act.kind === 'gojoDomain') {
      this.engine.triggerGojoDomain(tk);
    } else if (act.kind === 'sandboxLevel' && this.engine.mode.id === 'sandbox') {
      const targetLv = Math.min(MAX_LEVEL, tk.level + (act.delta || 1));
      const needed = Math.max(0, (LEVEL_XP[targetLv] || 0) - tk.xp);
      if (needed > 0) this.engine.grantXp(tk, needed);
    }
    // Immediate delta snapshot reply so Guest UI updates crisply
    this._sendHostSyncToPeer(fromId, peer, false);
  }

  // ==================== GUEST ACTION RPC HELPERS ====================
  sendAction(kind, payload = {}) {
    if (!this.isGuest() || !this.hostId) return false;
    if (kind === 'respawn') {
      this.engine.resetGuestPrediction();
      this._lastSnapSeq = 0;
      this._needFullSnap = true;
    }
    this._sendTo(this.hostId, 'act', { kind, ...payload }, false);
    return true;
  }

  // ==================== FIXED-STEP NETWORK TICK ====================
  tick(dt) {
    if (!this.active) return;

    // 1. Periodic hello heartbeat & stale peer cleanup (generous 12s timeout avoids Wi-Fi hiccup kicks)
    this._hbAccum += dt;
    if (this._hbAccum >= 3.2) {
      this._hbAccum = 0;
      this._broadcast('hello', this._helloPayload());
      const now = performance.now();
      for (const [peerId, peer] of [...this.peers.entries()]) {
        if (now - peer.lastSeen > 12000) {
          this._removePeer(peerId);
        }
      }
      // Retry join if Guest hasn't received initial spawn snapshot yet
      if (this.role === 'guest' && this.hostId && !this._guestSpawnedOnce && this.engine.playing) {
        this._sendTo(this.hostId, 'join', {
          nick: this.nick,
          startLevel: this.startLevel,
        }, false);
      }
    }

    // 2. Host: push adaptive 20Hz (15-20Hz) backpressure-gated compact delta snapshots + low-frequency reliable metadata
    if (this.role === 'host') {
      const snapInterval = 1 / this.getSnapshotRateHz();
      this._snapAccum += dt;
      if (this._snapAccum >= snapInterval) {
        this._snapAccum = 0;
        for (const [peerId, peer] of this.peers.entries()) {
          if (!peer.joined && !this.engine.getRemotePlayerTank(peerId)) continue;
          this._sendHostSyncToPeer(peerId, peer, false);
        }
      }

      // Check leaderboard / kill feed / arena event changes at ~2Hz (sends 0 bytes when unchanged!)
      this._metaAccum += dt;
      if (this._metaAccum >= 0.45) {
        this._metaAccum = 0;
        for (const [peerId, peer] of this.peers.entries()) {
          if (!peer.joined && !this.engine.getRemotePlayerTank(peerId)) continue;
          const meta = this.engine.exportMetaIfChanged(peerId, false);
          if (meta) this._sendTo(peerId, 'meta', meta, false);
        }
      }
      return;
    }

    // 3. Guest: periodic RTT ping (2.0s) + 25Hz input streaming (instant on button/WASD flip!)
    if (this.role === 'guest' && this.hostId) {
      this._pingAccum += dt;
      if (this._pingAccum >= 2.0) {
        this._pingAccum = 0;
        this._sendTo(this.hostId, 'ping', { t: performance.now() }, false);
      }

      const p = this.engine.player;
      if (!p || !p.alive) return;
      const mx = p.input?.mx || 0;
      const my = p.input?.my || 0;
      const ax = Math.round(this.engine.mouseWorld.x);
      const ay = Math.round(this.engine.mouseWorld.y);
      const f = !!p.input?.fire;
      const r = !!p.input?.repel;
      const af = !!this.engine.autoFire;
      const as = !!this.engine.autoSpin;
      const sig = `${mx.toFixed(2)},${my.toFixed(2)},${f ? 1 : 0},${r ? 1 : 0},${af ? 1 : 0},${as ? 1 : 0}`;
      this._inputAccum += dt;
      if (sig !== this._lastInputSig || this._inputAccum >= 0.04 || this._needFullSnap) {
        this._lastInputSig = sig;
        this._inputAccum = 0;
        const pkt = { s: this.engine._predSeq, mx, my, ax, ay, f: f ? 1 : 0, r: r ? 1 : 0, af: af ? 1 : 0, as: as ? 1 : 0 };
        if (this._needFullSnap) {
          pkt.nf = 1;
          this._needFullSnap = false;
        }
        this._sendTo(this.hostId, 'input', pkt, true);
      }
    }
  }
}
