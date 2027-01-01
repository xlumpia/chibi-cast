/**
 * Client Multiplayer Hangout, Room Chat, Held Fish Sync & Live Global Leaderboard Manager
 * Dual-transport:
 *  - WebSocket (`TTMinis.game.connectSocket` / Browser WebSocket) when `CONFIG.SERVER_WS_URL` is set
 *  - Quota-friendly Adaptive HTTPS Room Sync (`POST /api/sync` + `POST /api/chat`) on Vercel + Supabase
 * Auto-pauses background polling when the app/tab is hidden to save server quota and battery.
 */

import { CONFIG } from './config.js';
import { FISH_SPECIES } from './data.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createNetworkManager(platform, store, callbacks = {}) {
  const remotePlayers = new Map(); // playerId -> interpolated peer state
  const chatMessages = []; // { id, playerId, name, text, at, isMe }
  const seenChatIds = new Set();

  let socket = null;
  let connected = false;
  let isAppHidden = false;
  let reconnectTimer = null;
  let httpPollTimer = null;
  let httpPollInFlight = false;
  let lastSendTs = 0;
  let lastSentKey = '';
  let localPlayerId = null;
  let localPlayerName = store.state.playerName || 'Kamu';
  let currentRoom = platform.getQueryParam?.('room') || CONFIG.DEFAULT_ROOM;
  let onlineCount = 1;
  let liveGlobalRows = null;
  let isFetchingLeaderboard = false;
  let lastLocalCatch = null; // { speciesId, speciesName, rarity, kg, at }
  let lastLocalChat = null;  // { text, at }
  let localChatBubble = { text: '', timer: 0 };
  let unreadChatCount = 0;
  let chatOpen = false;
  let initialChatLoaded = false;

  function findSpecies(id) {
    return FISH_SPECIES.find((f) => f.id === id) || FISH_SPECIES[0];
  }

  function pushChatMessage(msg, countAsUnread = true) {
    if (!msg || !msg.text) return;
    const id = String(msg.id || `${msg.playerId || 'x'}_${msg.at || Date.now()}_${msg.text}`);
    if (seenChatIds.has(id)) return;
    seenChatIds.add(id);

    const isMe = Boolean(msg.isMe || (localPlayerId && msg.playerId === localPlayerId));
    // Avoid duplicating optimistic local message when server echoes it back
    if (isMe && chatMessages.length > 0) {
      const recentDup = chatMessages.find(
        (m) => m.isMe && m.text === msg.text && Math.abs((m.at || 0) - (msg.at || Date.now())) < 15000
      );
      if (recentDup) {
        recentDup.id = id;
        return;
      }
    }

    chatMessages.push({
      id,
      playerId: msg.playerId || 'sys',
      name: msg.name || 'Pemancing',
      text: String(msg.text).slice(0, 60),
      at: Number(msg.at) || Date.now(),
      isMe,
    });
    if (chatMessages.length > 30) {
      chatMessages.splice(0, chatMessages.length - 30);
    }

    if (countAsUnread && !isMe && !chatOpen) {
      unreadChatCount = Math.min(99, unreadChatCount + 1);
    }

    // Trigger speech bubble on matching remote peer if message is fresh (< 12s old)
    if (!isMe && msg.playerId && (Date.now() - (Number(msg.at) || Date.now())) < 12000) {
      const peer = remotePlayers.get(msg.playerId);
      if (peer && (Number(msg.at) || 0) > (peer.lastSeenChatAt || 0)) {
        peer.lastSeenChatAt = Number(msg.at) || Date.now();
        peer.chatText = String(msg.text).slice(0, 60);
        peer.chatTimer = 6.5;
      }
    }
  }

  function upsertRemotePeer(peerData) {
    if (!peerData || !peerData.playerId || peerData.playerId === localPlayerId) return;
    const prev = remotePlayers.get(peerData.playerId);
    const heldFish = peerData.heldFish && peerData.heldFish.speciesId
      ? {
          speciesId: peerData.heldFish.speciesId,
          kg: Number(peerData.heldFish.kg) || 1,
          species: findSpecies(peerData.heldFish.speciesId),
        }
      : null;

    if (!prev) {
      const freshChat = peerData.lastChat && peerData.lastChat.text && (Date.now() - (peerData.lastChat.at || 0)) < 9000;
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
        heldFish,
        walkAnim: 0,
        happyTimer: 0,
        bubbleDuration: 0,
        bubbleSpecies: null,
        chatText: freshChat ? peerData.lastChat.text : '',
        chatTimer: freshChat ? 5.5 : 0,
        lastSeenChatAt: peerData.lastChat?.at || 0,
        lastSeenCatchAt: peerData.lastCatch?.at || 0,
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
      if ('heldFish' in peerData) {
        prev.heldFish = heldFish;
      }

      // Detect newly caught fish via HTTPS Sync timestamp
      if (peerData.lastCatch && peerData.lastCatch.at > (prev.lastSeenCatchAt || 0)) {
        prev.lastSeenCatchAt = peerData.lastCatch.at;
        prev.happyTimer = 2.4;
        prev.bubbleSpecies = findSpecies(peerData.lastCatch.speciesId);
        prev.bubbleDuration = 3.8;
        if (peerData.lastCatch.rarity && peerData.lastCatch.rarity !== 'trash' && peerData.lastCatch.rarity !== 'common' && peerData.lastCatch.rarity !== 'uncommon') {
          callbacks.onToast?.(`★ ${prev.name} dapat ${peerData.lastCatch.speciesName} (${peerData.lastCatch.kg}kg)!`, '#fde047');
        }
      }

      // Detect new chat speech bubble on remote peer
      if (peerData.lastChat && peerData.lastChat.text && peerData.lastChat.at > (prev.lastSeenChatAt || 0)) {
        prev.lastSeenChatAt = peerData.lastChat.at;
        if (Date.now() - peerData.lastChat.at < 14000) {
          prev.chatText = String(peerData.lastChat.text).slice(0, 60);
          prev.chatTimer = 6.5;
        }
      }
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
      if (Array.isArray(msg.chats)) {
        for (const c of msg.chats) pushChatMessage(c, false);
        initialChatLoaded = true;
      }
    } else if (msg.type === 'peer_join') {
      onlineCount = msg.onlineCount || (remotePlayers.size + 2);
      if (msg.peer) {
        upsertRemotePeer(msg.peer);
        callbacks.onToast?.(`${msg.peer.name} masuk dermaga!`, '#4ade80');
      }
    } else if (msg.type === 'peer_state') {
      if (msg.peer) upsertRemotePeer(msg.peer);
    } else if (msg.type === 'room_chat') {
      if (msg.message) {
        pushChatMessage(msg.message, true);
      }
    } else if (msg.type === 'peer_catch') {
      const peer = remotePlayers.get(msg.playerId);
      const sp = findSpecies(msg.speciesId);
      if (peer) {
        peer.happyTimer = 2.4;
        peer.bubbleSpecies = sp;
        peer.bubbleDuration = 3.8;
      }
      if (msg.rarity && msg.rarity !== 'trash' && msg.rarity !== 'common' && msg.rarity !== 'uncommon') {
        callbacks.onToast?.(`★ ${msg.name} dapat ${msg.speciesName} (${msg.kg}kg)!`, '#fde047');
      }
    } else if (msg.type === 'peer_leave') {
      remotePlayers.delete(msg.playerId);
      onlineCount = msg.onlineCount || (remotePlayers.size + 1);
    }
  }

  function getSerializedHeldFish() {
    const held = store.getHeldFish ? store.getHeldFish() : null;
    if (!held) return null;
    return { speciesId: held.speciesId, kg: held.kg };
  }

  // --- Mode 1: WebSocket Transport (local dev / WS servers) ---
  function scheduleReconnect() {
    if (reconnectTimer || !CONFIG.ENABLE_MULTIPLAYER || !CONFIG.SERVER_WS_URL) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      openWebSocket();
    }, 4500);
  }

  function openWebSocket() {
    if (!CONFIG.ENABLE_MULTIPLAYER || !localPlayerId || !CONFIG.SERVER_WS_URL) return;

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
        heldFish: getSerializedHeldFish(),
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

  // --- Mode 2: Quota-Friendly Adaptive HTTPS Hangout Sync (Vercel + Supabase) ---
  function scheduleNextHttpSync() {
    if (httpPollTimer) {
      clearTimeout(httpPollTimer);
      httpPollTimer = null;
    }
    if (isAppHidden || !CONFIG.SERVER_HTTP_URL || CONFIG.SERVER_WS_URL) return;
    // Smart adaptive interval: faster when peers are present or chat is open, slower when solo to save quota!
    const delayMs = (onlineCount > 1 || chatOpen) ? 2000 : 4200;
    httpPollTimer = setTimeout(async () => {
      httpPollTimer = null;
      await runHttpSyncOnce();
      scheduleNextHttpSync();
    }, delayMs);
  }

  async function runHttpSyncOnce() {
    if (httpPollInFlight || isAppHidden || !CONFIG.SERVER_HTTP_URL || !localPlayerId) return;
    if (!store.state.characterChosen) return;
    httpPollInFlight = true;
    try {
      const local = callbacks.getLocalState ? callbacks.getLocalState() : { x: 895, facing: 1, isWalking: false, fishingPhase: 'idle' };
      const res = await platform.httpRequest({
        url: `${CONFIG.SERVER_HTTP_URL}/api/sync`,
        method: 'POST',
        data: {
          playerId: localPlayerId,
          room: currentRoom,
          name: localPlayerName,
          characterId: store.state.characterId,
          rodId: store.getEquippedRod().id,
          x: Math.round(local.x || 895),
          facing: local.facing || 1,
          isWalking: Boolean(local.isWalking),
          fishingPhase: local.fishingPhase || 'idle',
          bobberX: Math.round(local.bobberX || 0),
          bobberY: Math.round(local.bobberY || 0),
          heldFish: getSerializedHeldFish(),
          lastCatch: lastLocalCatch,
          lastChat: lastLocalChat,
        },
      });

      if (res && res.ok) {
        connected = true;
        onlineCount = res.onlineCount || 1;
        const activeIds = new Set();
        if (Array.isArray(res.peers)) {
          for (const p of res.peers) {
            activeIds.add(p.playerId);
            const isNew = !remotePlayers.has(p.playerId);
            upsertRemotePeer(p);
            if (isNew && remotePlayers.size > 0) {
              callbacks.onToast?.(`${p.name} di dermaga!`, '#4ade80');
            }
          }
        }
        // Remove peers who left / timed out
        for (const pid of Array.from(remotePlayers.keys())) {
          if (!activeIds.has(pid)) remotePlayers.delete(pid);
        }
        // Merge recent room chat messages
        if (Array.isArray(res.chats)) {
          for (const c of res.chats) {
            pushChatMessage(c, initialChatLoaded);
          }
          initialChatLoaded = true;
        }
      }
    } catch {
      connected = false;
    } finally {
      httpPollInFlight = false;
    }
  }

  function startHttpSyncLoop() {
    if (!CONFIG.SERVER_HTTP_URL) return;
    runHttpSyncOnce().finally(() => scheduleNextHttpSync());
    syncScore();
    fetchLeaderboard();
  }

  // Auto-pause background polling when user leaves tab/minimizes app (saves Vercel quota & phone battery!)
  platform.onHide?.(() => {
    isAppHidden = true;
    if (httpPollTimer) {
      clearTimeout(httpPollTimer);
      httpPollTimer = null;
    }
  });
  platform.onShow?.(() => {
    isAppHidden = false;
    if (!CONFIG.SERVER_WS_URL && CONFIG.SERVER_HTTP_URL && localPlayerId) {
      runHttpSyncOnce().finally(() => scheduleNextHttpSync());
    }
  });

  async function init() {
    if (!CONFIG.ENABLE_MULTIPLAYER) return;
    try {
      const auth = await platform.login();
      if (auth.name) localPlayerName = auth.name;
      localPlayerId = auth.guestId || `p_${Math.random().toString(36).slice(2, 8)}`;

      if (CONFIG.SERVER_HTTP_URL) {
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
          // Server offline -> continue gracefully in local mode
        }
      }

      store.state.playerName = localPlayerName;

      if (CONFIG.SERVER_WS_URL) {
        openWebSocket();
      } else if (CONFIG.SERVER_HTTP_URL) {
        startHttpSyncLoop();
      }
    } catch {
      // Graceful offline fallback
    }
  }

  function update(dt) {
    if (localChatBubble.timer > 0) {
      localChatBubble.timer = Math.max(0, localChatBubble.timer - dt);
    }

    for (const peer of remotePlayers.values()) {
      const dx = peer.x - peer.displayX;
      peer.displayX = Math.abs(dx) < 0.8 ? peer.x : lerp(peer.displayX, peer.x, Math.min(1, dt * 7.5));
      const movingVisually = peer.isWalking || Math.abs(dx) > 3.0;
      if (movingVisually) {
        peer.walkAnim += dt * 8.5;
      } else {
        peer.walkAnim = 0;
      }
      if (peer.happyTimer > 0) peer.happyTimer = Math.max(0, peer.happyTimer - dt);
      if (peer.bubbleDuration > 0) peer.bubbleDuration = Math.max(0, peer.bubbleDuration - dt);
      if (peer.chatTimer > 0) peer.chatTimer = Math.max(0, peer.chatTimer - dt);
    }
  }

  function sendLocalState(localState) {
    if (!connected || !socket) return;
    const now = Date.now();
    if (now - lastSendTs < 80) return;

    const heldFish = getSerializedHeldFish();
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
      heldFish,
    };
    const heldKey = heldFish ? `${heldFish.speciesId}:${heldFish.kg}` : 'none';
    const key = `${payload.x}|${payload.facing}|${payload.isWalking}|${payload.characterId}|${payload.rodId}|${payload.fishingPhase}|${payload.bobberX}|${payload.bobberY}|${heldKey}`;
    if (key === lastSentKey && now - lastSendTs < 3000) return;

    lastSentKey = key;
    lastSendTs = now;
    socket.send(JSON.stringify(payload));
  }

  function notifyHeldFishChanged() {
    lastSentKey = '';
    if (connected && socket) {
      const local = callbacks.getLocalState ? callbacks.getLocalState() : { x: 895, facing: 1, isWalking: false, fishingPhase: 'idle' };
      sendLocalState(local);
    } else if (!CONFIG.SERVER_WS_URL && CONFIG.SERVER_HTTP_URL) {
      runHttpSyncOnce();
    }
  }

  function sendChat(rawText) {
    const clean = String(rawText || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!clean) return false;
    const nowMs = Date.now();
    lastLocalChat = { text: clean, at: nowMs };
    localChatBubble = { text: clean, timer: 6.5 };

    pushChatMessage({
      id: `local_${nowMs}_${Math.random().toString(36).slice(2, 5)}`,
      playerId: localPlayerId || 'me',
      name: localPlayerName || store.state.playerName || 'Kamu',
      text: clean,
      at: nowMs,
      isMe: true,
    }, false);

    if (connected && socket) {
      socket.send(JSON.stringify({ type: 'chat', text: clean }));
    } else if (CONFIG.SERVER_HTTP_URL && localPlayerId) {
      platform.httpRequest({
        url: `${CONFIG.SERVER_HTTP_URL}/api/chat`,
        method: 'POST',
        data: {
          room: currentRoom,
          playerId: localPlayerId,
          name: localPlayerName,
          text: clean,
        },
      }).catch(() => {});
    }
    return true;
  }

  function setChatOpen(isOpen) {
    chatOpen = Boolean(isOpen);
    if (chatOpen) {
      unreadChatCount = 0;
      if (!CONFIG.SERVER_WS_URL && CONFIG.SERVER_HTTP_URL) {
        runHttpSyncOnce().finally(() => scheduleNextHttpSync());
      }
    }
  }

  function sendCatch(caught) {
    const rod = store.getEquippedRod();
    lastLocalCatch = {
      speciesId: caught.species.id,
      speciesName: caught.species.name,
      rarity: caught.species.rarity,
      kg: caught.kg,
      at: Date.now(),
    };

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
    } else if (!CONFIG.SERVER_WS_URL && CONFIG.SERVER_HTTP_URL) {
      runHttpSyncOnce();
    }
    syncScore();
  }

  function syncScore() {
    if (!localPlayerId || !CONFIG.SERVER_HTTP_URL) return;
    if (!store.state.characterChosen || store.state.points <= 0) return;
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
    if (isFetchingLeaderboard || !CONFIG.SERVER_HTTP_URL) return;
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

  function setPlayerName(newName) {
    const clean = String(newName || '').trim().slice(0, 16);
    if (clean) {
      localPlayerName = clean;
      store.state.playerName = clean;
      store.save();
    }
    syncScore();
    if (connected && socket) {
      const rod = store.getEquippedRod();
      const local = callbacks.getLocalState ? callbacks.getLocalState() : { x: 895, facing: 1 };
      socket.send(JSON.stringify({
        type: 'join',
        playerId: localPlayerId,
        name: localPlayerName,
        characterId: store.state.characterId,
        rodId: rod.id,
        x: Math.round(local.x || 895),
        facing: local.facing || 1,
        heldFish: getSerializedHeldFish(),
      }));
    } else if (!CONFIG.SERVER_WS_URL && CONFIG.SERVER_HTTP_URL) {
      runHttpSyncOnce();
    }
  }

  return {
    init,
    update,
    sendLocalState,
    notifyHeldFishChanged,
    sendChat,
    setChatOpen,
    sendCatch,
    syncScore,
    fetchLeaderboard,
    setPlayerName,
    getRemotePlayers() { return Array.from(remotePlayers.values()); },
    getChatMessages() { return chatMessages; },
    getUnreadChatCount() { return unreadChatCount; },
    getLocalChatBubble() { return localChatBubble; },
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
