// liep.io Serverless Real-Time Online Multiplayer Manager
// Multi-strategy zero-backend WebRTC DataChannels + local BroadcastChannel bridge:
//   1. Trystero 0.27 (@trystero-p2p/nostr + @trystero-p2p/mqtt + @trystero-p2p/torrent in parallel!)
//      Redundant decentralized public relays + multi-STUN ICE traversal so friends connect reliably across the internet.
//   2. BroadcastChannel bridge — instant <5ms sync across tabs on the same browser / local verification.
// Features permanent version-independent APP_ID, mode-agnostic private room codes (Guests auto-sync Host mode!),
// resilient hello retries, deterministic earliest-joiner Host election, automatic Host migration,
// 20Hz viewport-culled snapshots, Guest input streaming, and reliable stat/upgrade/respawn/Smol RPCs.

import { TANKS, TIER_LEVELS, getAvailableUpgrades } from './tanks.js?v=33';
import { GAME_MODES, LEVEL_XP, MAX_LEVEL } from './config.js?v=33';

// Permanent app namespace — NEVER tie to patch numbers so cached & fresh tabs always meet in the same lobby!
const APP_ID = 'landrcy.github.io/liep';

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

    // Connected remote peers keyed by logical peerId
    // peer = { id, via, rtcLinks: Map<stratId, rtcPeerId>, lastSeen, nick, modeId, joined }
    this.peers = new Map();
    // Map `${stratId}:${rtcPeerId}` -> logical peerId
    this.rtcToLogical = new Map();

    // Transports
    this.bc = null;
    this.rtcTransports = []; // [{ id, label, room, send }]
    this.rtcReady = false;
    this.rtcConnecting = false;
    this.activeStrategies = [];
    this.transportLabel = 'Offline';
    this._pendingLeavePromise = Promise.resolve();
    this._retryTimers = new Set();

    // Tick accumulators
    this._snapAccum = 0;
    this._inputAccum = 0;
    this._hbAccum = 0;
    this._lastInputSig = '';
    this._guestSpawnedOnce = false;
    this._guestJoinedSentTo = null;
    this._sessionNonce = 0;

    // Callbacks wired by main.js / ui.js
    this.onStatusChange = null;
    this.onGuestDeath = null;
    this.onToast = null;
    this.onModeSync = null;

    // Hook Host-side remote player death notifications
    this.engine.onRemotePlayerDeath = (victim, summary) => {
      if (!this.active || this.role !== 'host' || !victim?.peerId) return;
      this._sendTo(victim.peerId, 'death', summary);
    };

    window.addEventListener('beforeunload', () => {
      if (this.active) {
        this._broadcast('bye', { id: this.selfId });
      }
    });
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

  _notifyStatus() {
    if (this.onStatusChange) this.onStatusChange(this.getStatus());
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
    this.peers.clear();
    this.rtcToLogical.clear();
    this._snapAccum = 0;
    this._inputAccum = 0;
    this._hbAccum = 0;
    this._lastInputSig = '';
    this._guestSpawnedOnce = false;
    this._guestJoinedSentTo = null;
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
    this._broadcast('hello', {
      id: this.selfId,
      nick: this.nick,
      modeId: this.modeId,
    });
    this._scheduleRetry(() => {
      if (!this.active || nonce !== this._sessionNonce) return;
      this._broadcast('hello', { id: this.selfId, nick: this.nick, modeId: this.modeId });
    }, 350);
    this._notifyStatus();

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

    const sendPacket = (pkt, rtcPeerId = null) => {
      try {
        const res = rtcPeerId ? action.send(pkt, { target: rtcPeerId }) : action.send(pkt);
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {}
    };

    const transport = { id: strat.id, label: strat.label, room, send: sendPacket };
    this.rtcTransports.push(transport);
    this.rtcReady = true;
    if (!this.activeStrategies.includes(strat.label)) {
      this.activeStrategies.push(strat.label);
    }
    this.transportLabel = `WebRTC (${this.activeStrategies.join('+')})`;

    action.onMessage((pkt, ctx) => {
      if (!this.active || nonce !== this._sessionNonce) return;
      const rtcPeerId = typeof ctx === 'string' ? ctx : ctx?.peerId;
      if (!pkt || !pkt.from || pkt.from === this.selfId) return;
      if (pkt.to && pkt.to !== this.selfId) return;
      if (rtcPeerId) this.rtcToLogical.set(`${strat.id}:${rtcPeerId}`, pkt.from);
      this._handleMessage(pkt.from, pkt.t, pkt.d, 'rtc', strat.id, rtcPeerId || null);
    });

    const sendHelloToRtcPeer = (rtcPeerId) => {
      if (!this.active || nonce !== this._sessionNonce || !rtcPeerId) return;
      sendPacket(
        {
          from: this.selfId,
          to: null,
          t: 'hello',
          d: { id: this.selfId, nick: this.nick, modeId: this.modeId },
        },
        rtcPeerId
      );
    };

    room.onPeerJoin((info) => {
      if (!this.active || nonce !== this._sessionNonce) return;
      const rtcPeerId = typeof info === 'string' ? info : info?.peerId;
      if (!rtcPeerId) return;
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
      const mapKey = `${strat.id}:${rtcPeerId}`;
      const logicalId = this.rtcToLogical.get(mapKey);
      this.rtcToLogical.delete(mapKey);
      if (!logicalId) return;
      const peer = this.peers.get(logicalId);
      if (!peer) return;
      peer.rtcLinks.delete(strat.id);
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

    if (this.bc) {
      try { this.bc.close(); } catch {}
      this.bc = null;
    }

    const oldTransports = this.rtcTransports.splice(0, this.rtcTransports.length);
    if (oldTransports.length > 0) {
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
    this._guestSpawnedOnce = false;
    this._guestJoinedSentTo = null;
    this.engine._remoteLeaderboard = null;
    this.engine._remoteLeader = null;
    this.engine.remoteHumanCount = 1;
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

  _sendTo(targetPeerId, type, data) {
    const peer = this.peers.get(targetPeerId);
    const pkt = { from: this.selfId, to: targetPeerId, t: type, d: data };
    if (peer?.via === 'bc' && this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
      return;
    }
    if (peer?.rtcLinks && peer.rtcLinks.size > 0) {
      for (let i = 0; i < this.rtcTransports.length; i++) {
        const tr = this.rtcTransports[i];
        const rtcPeerId = peer.rtcLinks.get(tr.id);
        if (rtcPeerId) {
          tr.send(pkt, rtcPeerId);
          return;
        }
      }
    }
    // Fallback broadcast if peer link map isn't populated yet
    if (this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
    }
    for (let i = 0; i < this.rtcTransports.length; i++) {
      this.rtcTransports[i].send(pkt, null);
    }
  }

  // ==================== PEER & HOST ELECTION ====================
  _touchPeer(peerId, via, stratId, rtcPeerId, nick = null, modeId = null) {
    const existing = this.peers.get(peerId);
    const now = performance.now();
    if (existing) {
      existing.lastSeen = now;
      if (via === 'bc') existing.via = 'bc'; // Prefer instant local BroadcastChannel if same browser
      if (stratId && rtcPeerId) existing.rtcLinks.set(stratId, rtcPeerId);
      if (nick) existing.nick = nick;
      if (modeId && GAME_MODES[modeId]) existing.modeId = modeId;
      return false;
    }
    const rtcLinks = new Map();
    if (stratId && rtcPeerId) rtcLinks.set(stratId, rtcPeerId);
    this.peers.set(peerId, {
      id: peerId,
      via,
      rtcLinks,
      lastSeen: now,
      nick: nick || 'Player',
      modeId: (modeId && GAME_MODES[modeId]) ? modeId : null,
      joined: false,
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

  _recomputeHost() {
    if (!this.active) return;
    let bestId = this.selfId;
    for (const id of this.peers.keys()) {
      if (id < bestId) bestId = id;
    }

    const prevRole = this.role;
    const prevHost = this.hostId;
    this.hostId = bestId;

    if (bestId === this.selfId) {
      this.role = 'host';
      if (prevRole === 'guest') {
        // Host left — seamlessly promote this client to authoritative Arena Host!
        const prevLv = this.engine.player?.level || this.startLevel || 1;
        const prevClass = this.engine.player?.classId || 'tank';
        this.engine.initArena(this.modeId, false);
        this.engine.spawnPlayer(this.nick, prevLv);
        if (this.engine.player && prevClass !== 'tank' && TANKS[prevClass]) {
          this.engine.setTankClass(this.engine.player, prevClass);
        }
        this._guestSpawnedOnce = false;
        this._guestJoinedSentTo = null;
        if (this.onToast) this.onToast('Previous host left — you are now the Arena Host!', 'is-online');
      }
    } else {
      this.role = 'guest';
      const hostPeer = this.peers.get(bestId);
      if (hostPeer?.modeId) {
        this._syncGuestModeFromHost(hostPeer.modeId);
      }
      if (prevRole !== 'guest' || prevHost !== bestId) {
        // Joining an existing Host's live arena
        this._guestSpawnedOnce = false;
        this._guestJoinedSentTo = bestId;
        this._lastInputSig = '';
        this._sendTo(bestId, 'join', {
          nick: this.nick,
          startLevel: this.startLevel,
        });
      }
    }
  }

  // ==================== INCOMING MESSAGE HANDLER ====================
  _handleMessage(fromId, type, data, via, stratId, rtcPeerId) {
    if (!this.active || !fromId) return;

    if (type === 'bye') {
      this._removePeer(fromId);
      return;
    }

    const isNew = this._touchPeer(fromId, via, stratId, rtcPeerId, data?.nick || null, data?.modeId || null);

    // If a brand-new peer or a peer with an earlier host ID appears on ANY packet (hello or hb), sync immediately!
    if (isNew || (this.hostId && fromId < this.hostId)) {
      this._sendTo(fromId, 'hello', {
        id: this.selfId,
        nick: this.nick,
        modeId: this.modeId,
      });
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

    // ---- HOST-ONLY HANDLERS ----
    if (this.role === 'host') {
      if (type === 'join') {
        const nick = data?.nick || 'Player';
        const lv = Math.max(1, Math.min(MAX_LEVEL, data?.startLevel || 1));
        const peer = this.peers.get(fromId);
        const alreadyJoined = !!(peer && peer.joined);
        if (peer) {
          peer.nick = nick;
          peer.joined = true;
        }
        this.engine.spawnRemotePlayer(fromId, nick, lv);
        if (!alreadyJoined && this.onToast) {
          this.onToast(`${nick} joined the arena!`, 'is-online');
        }
        // Push an immediate snapshot so Guest sees themselves with minimal latency
        this._sendTo(fromId, 'snap', this.engine.exportSnapshotForPeer(fromId));
        this._notifyStatus();
        return;
      }

      if (type === 'input') {
        const tk = this.engine.getRemotePlayerTank(fromId);
        if (!tk || !tk.alive) return;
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
      if (type === 'snap') {
        if (data?.m) this._syncGuestModeFromHost(data.m);
        const hadPlayer = !!(this.engine.player && this.engine.player.alive);
        this.engine.applyRemoteSnapshot(data);
        if (!this._guestSpawnedOnce && this.engine.player && this.engine.player.alive) {
          this._guestSpawnedOnce = true;
          this.engine.camera.x = this.engine.player.x;
          this.engine.camera.y = this.engine.player.y;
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
        if (this.onGuestDeath) this.onGuestDeath(data);
        return;
      }
    }
  }

  _handleHostAction(fromId, act) {
    if (!act || !act.kind) return;
    if (act.kind === 'respawn') {
      const nick = act.nick || this.peers.get(fromId)?.nick || 'Player';
      const lv = Math.max(1, Math.min(MAX_LEVEL, act.startLevel || 1));
      this.engine.spawnRemotePlayer(fromId, nick, lv);
      this._sendTo(fromId, 'snap', this.engine.exportSnapshotForPeer(fromId));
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
    // Immediate snapshot reply so Guest UI updates crisply
    this._sendTo(fromId, 'snap', this.engine.exportSnapshotForPeer(fromId));
  }

  // ==================== GUEST ACTION RPC HELPERS ====================
  sendAction(kind, payload = {}) {
    if (!this.isGuest() || !this.hostId) return false;
    this._sendTo(this.hostId, 'act', { kind, ...payload });
    return true;
  }

  // ==================== FIXED-STEP NETWORK TICK ====================
  tick(dt) {
    if (!this.active) return;

    // 1. Periodic hello heartbeat & stale peer cleanup (always carries id + nick + modeId so lost handshakes self-heal!)
    this._hbAccum += dt;
    if (this._hbAccum >= 1.8) {
      this._hbAccum = 0;
      this._broadcast('hello', {
        id: this.selfId,
        nick: this.nick,
        modeId: this.modeId,
      });
      const now = performance.now();
      for (const [peerId, peer] of [...this.peers.entries()]) {
        if (now - peer.lastSeen > 7500) {
          this._removePeer(peerId);
        }
      }
      // Retry join if Guest hasn't received initial spawn snapshot yet
      if (this.role === 'guest' && this.hostId && !this._guestSpawnedOnce && this.engine.playing) {
        this._sendTo(this.hostId, 'join', {
          nick: this.nick,
          startLevel: this.startLevel,
        });
      }
    }

    // 2. Host: push 20Hz tailored viewport-culled snapshots to every joined Guest
    if (this.role === 'host') {
      this._snapAccum += dt;
      if (this._snapAccum >= 0.05) {
        this._snapAccum = 0;
        for (const [peerId, peer] of this.peers.entries()) {
          if (!peer.joined && !this.engine.getRemotePlayerTank(peerId)) continue;
          const snap = this.engine.exportSnapshotForPeer(peerId);
          this._sendTo(peerId, 'snap', snap);
        }
      }
      return;
    }

    // 3. Guest: stream inputs at 20Hz (and immediately whenever fire/repel/keys flip!)
    if (this.role === 'guest' && this.hostId) {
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
      if (sig !== this._lastInputSig || this._inputAccum >= 0.05) {
        this._lastInputSig = sig;
        this._inputAccum = 0;
        this._sendTo(this.hostId, 'input', { mx, my, ax, ay, f, r, af, as });
      }
    }
  }
}
