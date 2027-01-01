/**
 * Lightweight HTTPS Hangout Room Sync Endpoint for Vercel + Supabase
 * Upserts caller's current position/fishing/catch state and returns active peers in the same room.
 */

import { jsonResponse, optionsResponse, isSupabaseConfigured, sbRequest, readBodyJson } from './_supabase.js';

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request) {
  try {
    const body = await readBodyJson(request);
    if (!body.playerId) {
      return jsonResponse({ ok: false, error: 'playerId required' }, 400);
    }

    const room = String(body.room || 'dermaga-1').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'dermaga-1';

    if (!isSupabaseConfigured()) {
      return jsonResponse({ ok: true, room, onlineCount: 1, peers: [], supabaseConfigured: false });
    }

    const playerId = String(body.playerId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const nowIso = new Date().toISOString();

    const peerRow = {
      player_id: playerId,
      room,
      name: String(body.name || 'Pemancing').slice(0, 18),
      character_id: body.characterId === 'girl' ? 'girl' : 'boy',
      rod_id: String(body.rodId || 'bamboo').slice(0, 16),
      x: Number.isFinite(body.x) ? Math.round(body.x) : 895,
      facing: body.facing === -1 ? -1 : 1,
      is_walking: Boolean(body.isWalking),
      fishing_phase: String(body.fishingPhase || 'idle').slice(0, 16),
      bobber_x: Number.isFinite(body.bobberX) ? Math.round(body.bobberX) : 0,
      bobber_y: Number.isFinite(body.bobberY) ? Math.round(body.bobberY) : 0,
      last_seen: nowIso,
    };

    if (body.lastCatch && body.lastCatch.at) {
      peerRow.last_catch_species = String(body.lastCatch.speciesId || 'teri').slice(0, 20);
      peerRow.last_catch_name = String(body.lastCatch.speciesName || 'Ikan').slice(0, 28);
      peerRow.last_catch_rarity = String(body.lastCatch.rarity || 'common').slice(0, 16);
      peerRow.last_catch_kg = Number(body.lastCatch.kg) || 0.5;
      peerRow.last_catch_at = Math.floor(Number(body.lastCatch.at) || 0);
    }

    await sbRequest('room_peers?on_conflict=player_id', {
      method: 'POST',
      body: peerRow,
      prefer: 'resolution=merge-duplicates,return=minimal',
    });

    // Fetch active peers in the same room seen within the last 16 seconds
    const cutoffIso = new Date(Date.now() - 16000).toISOString();
    const activeRows = await sbRequest(
      `room_peers?room=eq.${encodeURIComponent(room)}&last_seen=gte.${encodeURIComponent(cutoffIso)}&select=player_id,name,character_id,rod_id,x,facing,is_walking,fishing_phase,bobber_x,bobber_y,last_catch_species,last_catch_name,last_catch_rarity,last_catch_kg,last_catch_at&limit=15`
    );

    const list = Array.isArray(activeRows) ? activeRows : [];
    const peers = list
      .filter((r) => r.player_id !== playerId)
      .map((r) => ({
        playerId: r.player_id,
        name: r.name,
        characterId: r.character_id,
        rodId: r.rod_id,
        x: r.x,
        facing: r.facing,
        isWalking: r.is_walking,
        fishingPhase: r.fishing_phase,
        bobberX: r.bobber_x,
        bobberY: r.bobber_y,
        lastCatch: r.last_catch_at
          ? {
              speciesId: r.last_catch_species,
              speciesName: r.last_catch_name,
              rarity: r.last_catch_rarity,
              kg: r.last_catch_kg,
              at: Number(r.last_catch_at),
            }
          : null,
      }));

    return jsonResponse({
      ok: true,
      room,
      onlineCount: Math.max(1, list.length),
      peers,
    });
  } catch (err) {
    console.error('[api/sync] Error:', err);
    return jsonResponse({ ok: false, error: 'Room sync failed' }, 500);
  }
}
