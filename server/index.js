/**
 * Chibi Fishing — Multiplayer Hangout + Persistent Global Leaderboard + Dev Static Server
 * Zero external dependencies! Ready for local 2-tab testing AND cloud deployment (HTTPS / WSS).
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachWebSocketServer } from './ws-lite.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || (process.env.PORT || process.env.RENDER ? '0.0.0.0' : '127.0.0.1');
const MAX_ROOM_SIZE = 15;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

// Persistent Global Leaderboard Store
fs.mkdirSync(DATA_DIR, { recursive: true });
let leaderboardMap = {};
try {
  if (fs.existsSync(LEADERBOARD_FILE)) {
    leaderboardMap = JSON.parse(fs.readFileSync(LEADERBOARD_FILE, 'utf8')) || {};
  }
} catch {
  leaderboardMap = {};
}

function saveLeaderboard() {
  try {
    fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboardMap, null, 2), 'utf8');
  } catch (err) {
    console.error('[Leaderboard] Save error:', err.message);
  }
}

function upsertScore({ playerId, name, points, rod, characterId, totalCaught }) {
  if (!playerId) return;
  const cleanName = String(name || 'Pemancing').slice(0, 18);
  const cleanPoints = Math.max(0, Math.floor(Number(points) || 0));
  const prev = leaderboardMap[playerId];
  leaderboardMap[playerId] = {
    id: playerId,
    name: cleanName,
    points: Math.max(prev ? prev.points : 0, cleanPoints),
    rod: String(rod || (prev && prev.rod) || 'Pancing Bambu').slice(0, 24),
    characterId: characterId === 'girl' ? 'girl' : 'boy',
    totalCaught: Math.max(prev ? prev.totalCaught || 0 : 0, Math.floor(Number(totalCaught) || 0)),
    updatedAt: Date.now(),
  };
  saveLeaderboard();
}

function getSortedLeaderboard(limit = 30) {
  return Object.values(leaderboardMap)
    .sort((a, b) => b.points - a.points)
    .slice(0, limit);
}

const VALID_ISLANDS = new Set(['chibi', 'rawa']);
const VALID_SKINS = new Set(['boy', 'girl', 'sakura_girl', 'pirate', 'dino_pink', 'dino', 'queen', 'mermaid_girl', 'sultan']);
const VALID_PETS = new Set(['cat', 'duck', 'crab', 'dragon']);
const VALID_BOBBERS = new Set(['classic', 'duck', 'sakura', 'star', 'rainbow']);

// Multiplayer Hangout Rooms: Map<roomName, Map<playerId, { client, state }>>
const rooms = new Map();
const roomChats = new Map(); // Map<roomName, Array<{ id, playerId, name, text, at }>>
const roomParties = new Map(); // Map<roomName, { host, until }>

function getRoomParty(roomName) {
  const p = roomParties.get(roomName);
  if (p && p.until > Date.now()) {
    return { active: true, host: p.host, until: p.until };
  }
  return { active: false, host: '', until: 0 };
}

function triggerRoomParty(roomName, hostName, durationSec = 180) {
  const now = Date.now();
  const prev = roomParties.get(roomName);
  const base = Math.max(now, prev ? prev.until : 0);
  const until = Math.min(now + 15 * 60 * 1000, base + durationSec * 1000);
  const host = String(hostName || 'Sultan').slice(0, 18);
  roomParties.set(roomName, { host, until });
  const party = { active: true, host, until };
  const msg = appendRoomChat(roomName, {
    id: `party_${now}`,
    playerId: 'system_party',
    name: '★ EVENT',
    text: `${host} traktir PESTA HOKI 2x (${Math.round(durationSec / 60)} mnt)!`,
    at: now,
  });
  if (rooms.has(roomName)) {
    broadcastRoom(rooms.get(roomName), { type: 'room_party', party });
    broadcastRoom(rooms.get(roomName), { type: 'room_chat', message: msg });
  }
  return party;
}

function appendRoomChat(roomName, msgObj) {
  if (!roomChats.has(roomName)) roomChats.set(roomName, []);
  const list = roomChats.get(roomName);
  list.push(msgObj);
  if (list.length > 25) list.splice(0, list.length - 25);
  return msgObj;
}

function getOrCreateRoom(requestedRoom = 'dermaga-1') {
  const safeBase = String(requestedRoom || 'dermaga-1').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'dermaga-1';
  if (!rooms.has(safeBase)) rooms.set(safeBase, new Map());
  const baseRoom = rooms.get(safeBase);
  if (baseRoom.size < MAX_ROOM_SIZE) return { roomName: safeBase, room: baseRoom };

  // Auto-overflow into dermaga-2, dermaga-3, etc.
  for (let i = 2; i <= 20; i++) {
    const alt = `${safeBase}-${i}`;
    if (!rooms.has(alt)) rooms.set(alt, new Map());
    const r = rooms.get(alt);
    if (r.size < MAX_ROOM_SIZE) return { roomName: alt, room: r };
  }
  return { roomName: safeBase, room: baseRoom };
}

function broadcastRoom(room, payloadObj, excludePlayerId = null) {
  const raw = JSON.stringify(payloadObj);
  for (const [pid, entry] of room.entries()) {
    if (pid === excludePlayerId) continue;
    entry.client.send(raw);
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 64 * 1024) {
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Cache-Control': 'no-cache',
  });
  res.end(JSON.stringify(obj));
}

// Optional TikTok OAuth Code Exchange (activates automatically if env vars are configured)
async function exchangeTikTokCode(code) {
  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET;
  if (!clientKey || !clientSecret || !code) return null;
  try {
    const params = new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code',
    });
    const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    const json = await res.json();
    if (json && json.open_id) {
      return { playerId: `tt_${json.open_id}`, openId: json.open_id };
    }
  } catch (err) {
    console.warn('[TikTok Auth] Exchange failed:', err.message);
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = urlObj.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    });
    res.end();
    return;
  }

  // --- REST API Routes ---
  if (pathname === '/api/health' && req.method === 'GET') {
    let totalOnline = 0;
    for (const r of rooms.values()) totalOnline += r.size;
    sendJson(res, 200, { ok: true, rooms: rooms.size, online: totalOnline, leaderboardCount: Object.keys(leaderboardMap).length });
    return;
  }

  if (pathname === '/api/auth/session' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      let playerId = null;
      if (body.code) {
        const ttAuth = await exchangeTikTokCode(body.code);
        if (ttAuth) playerId = ttAuth.playerId;
      }
      if (!playerId) {
        playerId = String(body.guestId || `p_${Math.random().toString(36).slice(2, 8)}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      }
      const name = String(body.name || `Pemancing_${playerId.slice(-4).toUpperCase()}`).slice(0, 18);
      sendJson(res, 200, { ok: true, playerId, name, serverTime: Date.now() });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (pathname === '/api/score' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      if (!body.playerId) {
        sendJson(res, 400, { ok: false, error: 'playerId required' });
        return;
      }
      upsertScore(body);
      sendJson(res, 200, { ok: true, topCount: Object.keys(leaderboardMap).length });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (pathname === '/api/leaderboard' && req.method === 'GET') {
    const rows = getSortedLeaderboard(30);
    sendJson(res, 200, { ok: true, rows, serverTime: Date.now() });
    return;
  }

  if (pathname === '/api/chat' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const safeRoom = String(body.room || 'dermaga-1').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'dermaga-1';
      const text = String(body.text || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      if (!body.playerId || !text) {
        sendJson(res, 400, { ok: false, error: 'playerId and text required' });
        return;
      }
      const message = appendRoomChat(safeRoom, {
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        playerId: String(body.playerId).slice(0, 48),
        name: String(body.name || 'Pemancing').slice(0, 18),
        text,
        at: Date.now(),
      });
      if (rooms.has(safeRoom)) {
        broadcastRoom(rooms.get(safeRoom), { type: 'room_chat', message }, message.playerId);
      }
      sendJson(res, 200, { ok: true, message });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  if (pathname === '/api/party' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const safeRoom = String(body.room || 'dermaga-1').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'dermaga-1';
      const durationSec = Math.max(60, Math.min(300, Math.floor(Number(body.durationSec) || 180)));
      const party = triggerRoomParty(safeRoom, body.name || 'Sultan', durationSec);
      sendJson(res, 200, { ok: true, party });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err.message });
    }
    return;
  }

  // --- Static Frontend Serving (for local browser dev preview) ---
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = path.resolve(PROJECT_ROOT, '.' + safePath);
  if (!fullPath.startsWith(PROJECT_ROOT) || fullPath.includes(`${path.sep}server${path.sep}`)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});

// --- WebSocket Hangout Room Handler (/ws) ---
attachWebSocketServer(server, '/ws', (client, req) => {
  const urlObj = new URL(req.url || '/ws', `http://${req.headers.host || '127.0.0.1'}`);
  const requestedRoom = urlObj.searchParams.get('room') || 'dermaga-1';
  const { roomName, room } = getOrCreateRoom(requestedRoom);

  let playerId = null;

  client.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === 'join') {
      playerId = String(msg.playerId || `p_${Math.random().toString(36).slice(2, 8)}`).slice(0, 32);
      const state = {
        playerId,
        islandId: VALID_ISLANDS.has(msg.islandId) ? msg.islandId : 'chibi',
        name: String(msg.name || 'Pemancing').slice(0, 18),
        characterId: VALID_SKINS.has(msg.characterId) ? msg.characterId : 'boy',
        rodId: String(msg.rodId || 'bamboo').slice(0, 16),
        petId: VALID_PETS.has(msg.petId) ? msg.petId : null,
        bobberId: VALID_BOBBERS.has(msg.bobberId) ? msg.bobberId : 'classic',
        x: Number.isFinite(msg.x) ? Math.round(msg.x) : 895,
        facing: msg.facing === -1 ? -1 : 1,
        isWalking: false,
        fishingPhase: 'idle',
        bobberX: 0,
        bobberY: 0,
        heldFish: msg.heldFish && msg.heldFish.speciesId
          ? { speciesId: String(msg.heldFish.speciesId).slice(0, 24), kg: Number(msg.heldFish.kg) || 1 }
          : null,
      };

      // Replace stale socket if reconnecting with same playerId
      if (room.has(playerId)) {
        try { room.get(playerId).client.close(); } catch {}
      }

      const existingPeers = [];
      for (const [pid, entry] of room.entries()) {
        if (pid !== playerId) existingPeers.push(entry.state);
      }

      room.set(playerId, { client, state });

      client.send(JSON.stringify({
        type: 'welcome',
        room: roomName,
        playerId,
        onlineCount: room.size,
        peers: existingPeers,
        chats: roomChats.get(roomName) || [],
        party: getRoomParty(roomName),
      }));

      broadcastRoom(room, {
        type: 'peer_join',
        onlineCount: room.size,
        peer: state,
      }, playerId);
      return;
    }

    if (!playerId || !room.has(playerId)) return;
    const entry = room.get(playerId);

    if (msg.type === 'state') {
      const s = entry.state;
      if (Number.isFinite(msg.x)) s.x = Math.round(msg.x);
      if (msg.facing === 1 || msg.facing === -1) s.facing = msg.facing;
      s.isWalking = Boolean(msg.isWalking);
      if (VALID_ISLANDS.has(msg.islandId)) s.islandId = msg.islandId;
      if (VALID_SKINS.has(msg.characterId)) s.characterId = msg.characterId;
      if (msg.rodId) s.rodId = String(msg.rodId).slice(0, 16);
      if ('petId' in msg) s.petId = VALID_PETS.has(msg.petId) ? msg.petId : null;
      if (VALID_BOBBERS.has(msg.bobberId)) s.bobberId = msg.bobberId;
      if (msg.fishingPhase) s.fishingPhase = String(msg.fishingPhase).slice(0, 16);
      if (Number.isFinite(msg.bobberX)) s.bobberX = Math.round(msg.bobberX);
      if (Number.isFinite(msg.bobberY)) s.bobberY = Math.round(msg.bobberY);
      if ('heldFish' in msg) {
        s.heldFish = msg.heldFish && msg.heldFish.speciesId
          ? { speciesId: String(msg.heldFish.speciesId).slice(0, 24), kg: Number(msg.heldFish.kg) || 1 }
          : null;
      }

      broadcastRoom(room, {
        type: 'peer_state',
        peer: s,
      }, playerId);
    } else if (msg.type === 'chat') {
      const s = entry.state;
      const text = String(msg.text || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      if (!text) return;
      const message = appendRoomChat(roomName, {
        id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        playerId,
        name: s.name,
        text,
        at: Date.now(),
      });
      broadcastRoom(room, { type: 'room_chat', message }, playerId);
    } else if (msg.type === 'start_party') {
      const s = entry.state;
      const durationSec = Math.max(60, Math.min(300, Math.floor(Number(msg.durationSec) || 180)));
      triggerRoomParty(roomName, s.name, durationSec);
    } else if (msg.type === 'catch') {
      const s = entry.state;
      if (Number.isFinite(msg.totalPoints)) {
        upsertScore({
          playerId,
          name: s.name,
          points: msg.totalPoints,
          rod: msg.rodName || s.rodId,
          characterId: s.characterId,
          totalCaught: msg.totalCaught || 1,
        });
      }
      broadcastRoom(room, {
        type: 'peer_catch',
        playerId,
        name: s.name,
        speciesId: String(msg.speciesId || 'teri'),
        speciesName: String(msg.speciesName || 'Ikan'),
        rarity: String(msg.rarity || 'common'),
        kg: Number(msg.kg) || 0.5,
      }, playerId);
    }
  });

  client.on('close', () => {
    if (playerId && room.has(playerId) && room.get(playerId).client === client) {
      room.delete(playerId);
      broadcastRoom(room, {
        type: 'peer_leave',
        playerId,
        onlineCount: room.size,
      });
      if (room.size === 0 && roomName !== 'dermaga-1') {
        rooms.delete(roomName);
      }
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Chibi Fishing Multiplayer & Dev Server running at http://${HOST}:${PORT}`);
  console.log(`WebSocket endpoint ready at ws://${HOST}:${PORT}/ws`);
});
