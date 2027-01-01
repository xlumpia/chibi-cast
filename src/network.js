/**
 * Client Multiplayer Hangout & Live Global Leaderboard Manager
 * Connects over platform.connectSocket (TTMinis.game.connectSocket / Browser WebSocket)
 * and platform.httpRequest (TTMinis.game.request / fetch).
 * Gracefully degrades to offline mode if server is unreachable.
 */

import { CONFIG } from './config.js';
import { FISH_SPECIES } from './data.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createNetworkManager(platform, store, callbacks = {}) {
  const remotePlayers = new Map(); // playerId -> interpolated peer state
  let socket = null;
  let connected = false;
  let reconnectTimer = null;
  let lastSendTs = 0;
  let lastSentKey = '';
  let localPlayerId = null;
  let localPlayerName = store.state.playerName || 'Kamu';
  let currentRoom = platform.getQueryParam?.('room') || CONFIG.DEFAULT_ROOM;
  let onlineCount = 1;
  let liveGlobalRows = null;
  let isFetchingLeaderboard = false;

  function findSpecies(id) {
    return FISH_SPECIES.find((f) => f.id === id) || FISH_SPECIES[0];
  }

  function upsertRemotePeer(peerData) {
    if (!peerData || !peerData.playerId || peerData.playerId === localPlayerId) return;
    const prev = remotePlayers.get(peerData.playerId);
    if (!prev) {
      remotePlayers.set(peerData.playerId, {
        playerId: peerData.playerId,
        name: peerData.name || 'Pemancing',
        characterId: peerData.characterId === 'girl' ? 'girl' : 'boy',
        rodId: peerData.rodId || 'bamboo',
        x: peerData.x ?? 860,
        displayX: peerData.x ?? 860,
        facing: peerData.facing === -1 ? -1 : 1,
        isWalking: Boolean(peerData.isWalking),
        fishingPhase: peerData.fishingPhase || 'idle',
        bobberX: peerData.bobberX || 0,
        bobberY: peerData.bobberY || 0,
        walkAnim: 0,
        happyTimer: 0,
        bubbleDuration: 0,
        bubbleSpecies: null,
        phaseOffset: Math.random() * 6,
      });
    } else {
      prev.name = peerData.name || prev.name;
      if (peerData.characterId === 'boy' || peerData.characterId === 'girl') prev.characterId = peerData.characterId;
      if (peerData.rodId) prev.rodId = peerData.rodId;
      if (Number.isFinite(peerData.x)) prev.x = peerData.x;
      if (peerData.facing === 1 || peerData.facing === -1) prev.facing = peerData.facing;
      prev.isWalking = Boolean(peerData.isWalking);
      if (peerData.fishingPhase) prev.fishingPhase = peerData.fishingPhase;
      if (Number.isFinite(peerData.bobberX)) prev.bobberX = peerData.bobberX;
      if (Number.isFinite(peerData.bobberY)) prev.bobberY = peerData.bobberY;
    }
  }

  function handleMessage(raw) {
    let msg;
    try {
      msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      return;
    }
    if (!msg || !msg.type) return;

    if (msg.type === 'welcome') {
      currentRoom = msg.room || currentRoom;
      onlineCount = msg.onlineCount || 1;
      remotePlayers.clear();
      if (Array.isArray(msg.peers)) {
        for (const p of msg.peers) upsertRemotePeer(p);
      }
    } else if (msg.type === 'peer_join') {
      onlineCount = msg.onlineCount || (remotePlayers.size + 2);
      if (msg.peer) {
        upsertRemotePeer(msg.peer);
        callbacks.onToast?.(`${msg.peer.name} masuk dermaga!`, '#4ade80');
      }
    } else if (msg.type === 'peer_state') {
      if (msg.peer) upsertRemotePeer(msg.peer);
    } else if (msg.type === 'peer_catch') {
      const peer = remotePlayers.get(msg.playerId);
      const sp = findSpecies(msg.speciesId);
      if (peer) {
        peer.happyTimer = 2.4;
        peer.bubbleSpecies = sp;
        peer.bubbleDuration = 3.8;
      }
      if (msg.rarity && msg.rarity !== 'common' && msg.rarity !== 'uncommon') {
        callbacks.onToast?.(`★ ${msg.name} dapat ${msg.speciesName} (${msg.kg}kg)!`, '#fde047');
      }
    } else if (msg.type === 'peer_leave') {
      remotePlayers.delete(msg.playerId);
      onlineCount = msg.onlineCount || (remotePlayers.size + 1);
    }
  }

  function scheduleReconnect() {
    if (reconnectTimer || !CONFIG.ENABLE_MULTIPLAYER) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      openWebSocket();
    }, 4500);
  }

  function openWebSocket() {
    if (!CONFIG.ENABLE_MULTIPLAYER || !localPlayerId) return;
    if (CONFIG.SERVER_WS_URL.includes('YOUR_BACKEND_DOMAIN')) return;

    const url = `${CONFIG.SERVER_WS_URL}?room=${encodeURIComponent(currentRoom)}`;
    try {
      socket = platform.connectSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }
    if (!socket) return;

    socket.onOpen(() => {
      connected = true;
      lastSentKey = '';
      const rod = store.getEquippedRod();
      const initial = callbacks.getLocalState ? callbacks.getLocalState() : { x: 895, facing: 1 };
      socket.send(JSON.stringify({
        type: 'join',
        playerId: localPlayerId,
        name: localPlayerName,
        characterId: store.state.characterId,
        rodId: rod.id,
        x: Math.round(initial.x || 895),
        facing: initial.facing || 1,
      }));
      syncScore();
      fetchLeaderboard();
    });

    socket.onMessage((data) => handleMessage(data));

    socket.onClose(() => {
      connected = false;
      remotePlayers.clear();
      onlineCount = 1;
      scheduleReconnect();
    });

    socket.onError(() => {
      connected = false;
    });
  }

  async function init() {
    if (!CONFIG.ENABLE_MULTIPLAYER) return;
    try {
      const auth = await platform.login();
      if (auth.name) localPlayerName = auth.name;
      localPlayerId = auth.guestId || `p_${Math.random().toString(36).slice(2, 8)}`;

      if (!CONFIG.SERVER_HTTP_URL.includes('YOUR_BACKEND_DOMAIN')) {
        try {
          const session = await platform.httpRequest({
            url: `${CONFIG.SERVER_HTTP_URL}/api/auth/session`,
            method: 'POST',
            data: { code: auth.code, guestId: localPlayerId, name: localPlayerName },
          });
          if (session && session.ok) {
            localPlayerId = session.playerId || localPlayerId;
            localPlayerName = session.name || localPlayerName;
          }
        } catch {
          // Server offline -> continue gracefully in offline prototype mode
        }
      }

      store.state.playerName = localPlayerName;
      openWebSocket();
    } catch {
      // Graceful offline fallback
    }
  }

  function update(dt) {
    // Smoothly interpolate all remote players across island & pier
    for (const peer of remotePlayers.values()) {
      const dx = peer.x - peer.displayX;
      peer.displayX = Math.abs(dx) < 0.8 ? peer.x : lerp(peer.displayX, peer.x, Math.min(1, dt * 11));
      const movingVisually = peer.isWalking || Math.abs(dx) > 2.5;
      if (movingVisually) {
        peer.walkAnim += dt * 8.5;
      } else {
        peer.walkAnim = 0;
      }
      if (peer.happyTimer > 0) peer.happyTimer = Math.max(0, peer.happyTimer - dt);
      if (peer.bubbleDuration > 0) peer.bubbleDuration = Math.max(0, peer.bubbleDuration - dt);
    }
  }

  function sendLocalState(localState) {
    if (!connected || !socket) return;
    const now = Date.now();
    if (now - lastSendTs < 80) return; // max ~12.5 Hz

    const payload = {
      type: 'state',
      x: Math.round(localState.x),
      facing: localState.facing,
      isWalking: Boolean(localState.isWalking),
      characterId: store.state.characterId,
      rodId: store.getEquippedRod().id,
      fishingPhase: localState.fishingPhase,
      bobberX: Math.round(localState.bobberX || 0),
      bobberY: Math.round(localState.bobberY || 0),
    };
    const key = `${payload.x}|${payload.facing}|${payload.isWalking}|${payload.characterId}|${payload.rodId}|${payload.fishingPhase}|${payload.bobberX}|${payload.bobberY}`;
    if (key === lastSentKey && now - lastSendTs < 3000) return;

    lastSentKey = key;
    lastSendTs = now;
    socket.send(JSON.stringify(payload));
  }

  function sendCatch(caught) {
    const rod = store.getEquippedRod();
    if (connected && socket) {
      socket.send(JSON.stringify({
        type: 'catch',
        speciesId: caught.species.id,
        speciesName: caught.species.name,
        rarity: caught.species.rarity,
        kg: caught.kg,
        totalPoints: store.state.points,
        rodName: rod.name,
        totalCaught: store.state.totalCaught,
      }));
    }
    syncScore();
  }

  function syncScore() {
    if (!localPlayerId || CONFIG.SERVER_HTTP_URL.includes('YOUR_BACKEND_DOMAIN')) return;
    const rod = store.getEquippedRod();
    platform.httpRequest({
      url: `${CONFIG.SERVER_HTTP_URL}/api/score`,
      method: 'POST',
      data: {
        playerId: localPlayerId,
        name: localPlayerName,
        points: store.state.points,
        rod: rod.name,
        characterId: store.state.characterId,
        totalCaught: store.state.totalCaught,
      },
    }).catch(() => {});
  }

  function fetchLeaderboard() {
    if (isFetchingLeaderboard || CONFIG.SERVER_HTTP_URL.includes('YOUR_BACKEND_DOMAIN')) return;
    isFetchingLeaderboard = true;
    platform.httpRequest({
      url: `${CONFIG.SERVER_HTTP_URL}/api/leaderboard`,
      method: 'GET',
    }).then((res) => {
      if (res && res.ok && Array.isArray(res.rows)) {
        liveGlobalRows = res.rows.map((r) => ({
          id: r.id,
          name: r.id === localPlayerId ? `${r.name} (Kamu)` : r.name,
          points: r.points,
          rod: r.rod || 'Pancing Bambu',
          avatarColor: r.characterId === 'girl' ? '#f43f5e' : '#38bdf8',
          isMe: r.id === localPlayerId,
        }));
      }
    }).catch(() => {
      // Keep local fallback when offline
    }).finally(() => {
      isFetchingLeaderboard = false;
    });
  }

  return {
    init,
    update,
    sendLocalState,
    sendCatch,
    syncScore,
    fetchLeaderboard,
    getRemotePlayers() { return Array.from(remotePlayers.values()); },
    getStatus() {
      return {
        connected,
        room: currentRoom,
        onlineCount,
        playerId: localPlayerId,
        playerName: localPlayerName,
        hasLiveLeaderboard: Array.isArray(liveGlobalRows) && liveGlobalRows.length > 0,
      };
    },
    getLiveGlobalLeaderboard() {
      return liveGlobalRows;
    },
  };
}
