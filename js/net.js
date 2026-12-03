// liep.io Serverless Real-Time Online Multiplayer Manager
// Dual transport:
//   1. Trystero (@trystero-p2p/mqtt) — zero-backend WebRTC DataChannels over the real internet (works on GitHub Pages!)
//   2. BroadcastChannel bridge — instant <5ms sync across tabs on the same browser / local verification
// Features deterministic earliest-joiner Host election, automatic Host migration,
// 20Hz viewport-culled snapshots, Guest input streaming, and reliable stat/upgrade/respawn RPCs.

import { TANKS, getAvailableUpgrades } from './tanks.js?v=19';
import { LEVEL_XP, MAX_LEVEL } from './config.js?v=19';

const APP_ID = 'landrcy-liep-io-online-v19';
const TRYSTERO_CDNS = [
  'https://esm.sh/@trystero-p2p/mqtt@0.26.0',
  'https://cdn.jsdelivr.net/npm/@trystero-p2p/mqtt@0.26.0/+esm',
];

let trysteroModPromise = null;
function loadTrystero() {
  if (trysteroModPromise) return trysteroModPromise;
  trysteroModPromise = (async () => {
    for (const url of TRYSTERO_CDNS) {
      try {
        const mod = await import(/* @vite-ignore */ url);
        if (mod && typeof mod.joinRoom === 'function') return mod;
      } catch {
        // Offline or CDN blocked — BroadcastChannel transport still works seamlessly
      }
    }
    return null;
  })();
  return trysteroModPromise;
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
    this.peers = new Map();
    // Map Trystero opaque rtcPeerId -> logical peerId
    this.rtcToLogical = new Map();

    // Transports
    this.bc = null;
    this.rtcRoom = null;
    this.rtcSend = null;
    this.rtcReady = false;
    this.transportLabel = 'Offline';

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

  // ==================== JOIN / LEAVE ====================
  join(modeId, roomCode = '', nick = 'Player', startLevel = 1) {
    this.leave(true);

    const cleanCode = sanitizeRoomCode(roomCode);
    this.active = true;
    this.role = 'host'; // Start immediately as provisional host so gameplay begins with 0ms latency
    this.modeId = modeId || 'ffa';
    this.roomCode = cleanCode;
    this.roomKey = cleanCode ? `room-${this.modeId}-${cleanCode}` : `pub-${this.modeId}`;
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
    this.transportLabel = 'LAN';
    const nonce = ++this._sessionNonce;

    // 1. BroadcastChannel (instant same-browser / multi-tab P2P bridge)
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(`liep-online-v19:${this.roomKey}`);
        this.bc.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg.from === this.selfId) return;
          if (msg.to && msg.to !== this.selfId) return;
          this._handleMessage(msg.from, msg.t, msg.d, 'bc', null);
        };
      } catch {
        this.bc = null;
      }
    }

    // Immediate local discovery ping
    this._broadcast('hello', {
      id: this.selfId,
      nick: this.nick,
      modeId: this.modeId,
    });
    this._notifyStatus();

    // 2. Lazy-load Trystero WebRTC (real internet P2P over MQTT relays, zero backend)
    this._initWebRTC(nonce);
  }

  async _initWebRTC(nonce) {
    const mod = await loadTrystero();
    if (!mod || !this.active || nonce !== this._sessionNonce) return;
    try {
      const room = mod.joinRoom({ appId: APP_ID, identity: 'none' }, this.roomKey);
      if (!this.active || nonce !== this._sessionNonce) {
        try { room.leave(); } catch {}
        return;
      }
      this.rtcRoom = room;
      const [sendMsg, onMsg] = room.makeAction('msg');
      this.rtcSend = sendMsg;
      this.rtcReady = true;
      this.transportLabel = 'WebRTC';

      onMsg((pkt, rtcPeerId) => {
        if (!this.active || !pkt || !pkt.from || pkt.from === this.selfId) return;
        if (pkt.to && pkt.to !== this.selfId) return;
        this.rtcToLogical.set(rtcPeerId, pkt.from);
        this._handleMessage(pkt.from, pkt.t, pkt.d, 'rtc', rtcPeerId);
      });

      room.onPeerJoin((rtcPeerId) => {
        if (!this.active) return;
        try {
          sendMsg({
            from: this.selfId,
            to: null,
            t: 'hello',
            d: { id: this.selfId, nick: this.nick, modeId: this.modeId },
          }, rtcPeerId);
        } catch {}
      });

      room.onPeerLeave((rtcPeerId) => {
        const logicalId = this.rtcToLogical.get(rtcPeerId);
        this.rtcToLogical.delete(rtcPeerId);
        if (logicalId) {
          const peer = this.peers.get(logicalId);
          // Only drop if this peer was connected via rtc (not same-browser bc)
          if (peer && peer.via === 'rtc') {
            this._removePeer(logicalId);
          }
        }
      });

      this._notifyStatus();
    } catch {
      // Keep running cleanly over BroadcastChannel if WebRTC/MQTT unavailable
    }
  }

  leave(silent = false) {
    if (this.active) {
      this._broadcast('bye', { id: this.selfId });
    }
    this._sessionNonce++;
    if (this.bc) {
      try { this.bc.close(); } catch {}
      this.bc = null;
    }
    if (this.rtcRoom) {
      try { this.rtcRoom.leave(); } catch {}
      this.rtcRoom = null;
    }
    this.rtcSend = null;
    this.rtcReady = false;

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
    if (this.rtcSend && this.rtcReady) {
      try { this.rtcSend(pkt); } catch {}
    }
  }

  _sendTo(targetPeerId, type, data) {
    const peer = this.peers.get(targetPeerId);
    const pkt = { from: this.selfId, to: targetPeerId, t: type, d: data };
    if (peer?.via === 'bc' && this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
      return;
    }
    if (peer?.rtcPeerId && this.rtcSend && this.rtcReady) {
      try { this.rtcSend(pkt, peer.rtcPeerId); } catch {}
      return;
    }
    if (this.bc) {
      try { this.bc.postMessage(pkt); } catch {}
    } else if (this.rtcSend && this.rtcReady) {
      try { this.rtcSend(pkt); } catch {}
    }
  }

  // ==================== PEER & HOST ELECTION ====================
  _touchPeer(peerId, via, rtcPeerId, nick = null) {
    const existing = this.peers.get(peerId);
    const now = performance.now();
    if (existing) {
      existing.lastSeen = now;
      if (via === 'bc') existing.via = 'bc'; // Prefer instant local BroadcastChannel if same browser
      if (rtcPeerId) existing.rtcPeerId = rtcPeerId;
      if (nick) existing.nick = nick;
      return false;
    }
    this.peers.set(peerId, {
      id: peerId,
      via,
      rtcPeerId: rtcPeerId || null,
      lastSeen: now,
      nick: nick || 'Player',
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
  _handleMessage(fromId, type, data, via, rtcPeerId) {
    if (!this.active || !fromId) return;

    if (type === 'bye') {
      this._removePeer(fromId);
      return;
    }

    const isNew = this._touchPeer(fromId, via, rtcPeerId, data?.nick || null);

    if (type === 'hello') {
      if (isNew) {
        // Reply immediately so the joining peer discovers us right away
        this._sendTo(fromId, 'hello', {
          id: this.selfId,
          nick: this.nick,
          modeId: this.modeId,
        });
        this._recomputeHost();
        this._notifyStatus();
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
        if (peer) {
          peer.nick = nick;
          peer.joined = true;
        }
        this.engine.spawnRemotePlayer(fromId, nick, lv);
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
        const hadPlayer = !!(this.engine.player && this.engine.player.alive);
        this.engine.applyRemoteSnapshot(data);
        if (!this._guestSpawnedOnce && this.engine.player && this.engine.player.alive) {
          this._guestSpawnedOnce = true;
          this.engine.camera.x = this.engine.player.x;
          this.engine.camera.y = this.engine.player.y;
          if (!hadPlayer && this.onToast) {
            this.onToast(`Connected online (${this.getPlayerCount()} players)!`, 'is-online');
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
      const nextTier = typeof firstDef?.tier === 'number'
        ? firstDef.tier
        : (typeof curDef?.tier === 'number' ? curDef.tier + 1 : 99);
      tk.ignoredTier = Math.max(nextTier, tk.ignoredTier + 1);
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

    // 1. Heartbeat & stale peer cleanup
    this._hbAccum += dt;
    if (this._hbAccum >= 1.8) {
      this._hbAccum = 0;
      this._broadcast('hb', { id: this.selfId });
      const now = performance.now();
      for (const [peerId, peer] of [...this.peers.entries()]) {
        if (now - peer.lastSeen > 6500) {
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
