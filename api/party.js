/**
 * Room Luck Party ("Pesta Hoki 2x") Endpoint for Vercel + Supabase
 * Activates or extends a 2x Luck Party for everyone in the same island room and announces it in Room Chat!
 */

import { jsonResponse, optionsResponse, isSupabaseConfigured, sbRequest, readBodyJson } from './_supabase.js';

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request) {
  try {
    const body = await readBodyJson(request);
    const playerId = String(body.playerId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const room = String(body.room || 'dermaga-1').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'dermaga-1';
    const name = String(body.name || 'Sultan').trim().slice(0, 18) || 'Sultan';
    const durationSec = Math.max(60, Math.min(300, Math.floor(Number(body.durationSec) || 180)));

    if (!playerId) {
      return jsonResponse({ ok: false, error: 'playerId required' }, 400);
    }

    const nowMs = Date.now();
    let partyUntil = nowMs + durationSec * 1000;

    if (!isSupabaseConfigured()) {
      return jsonResponse({ ok: true, party: { active: true, host: name, until: partyUntil }, supabaseConfigured: false });
    }

    const existing = await sbRequest(`room_events?room=eq.${encodeURIComponent(room)}&select=party_until&limit=1`).catch(() => []);
    const currentUntil = Array.isArray(existing) && existing[0] ? Number(existing[0].party_until) || 0 : 0;
    const baseMs = Math.max(nowMs, currentUntil);
    partyUntil = Math.min(nowMs + 15 * 60 * 1000, baseMs + durationSec * 1000);

    await sbRequest('room_events?on_conflict=room', {
      method: 'POST',
      body: {
        room,
        party_host: name,
        party_until: partyUntil,
        updated_at: new Date(nowMs).toISOString(),
      },
      prefer: 'resolution=merge-duplicates,return=minimal',
    });

    const mins = Math.round(durationSec / 60);
    await sbRequest('room_chat', {
      method: 'POST',
      body: {
        room,
        player_id: 'system_party',
        name: '★ EVENT',
        text: `${name} traktir PESTA HOKI 2x (${mins} mnt)!`,
      },
      prefer: 'return=minimal',
    }).catch(() => {});

    return jsonResponse({
      ok: true,
      party: { active: true, host: name, until: partyUntil },
    });
  } catch (err) {
    console.error('[api/party] Error:', err);
    return jsonResponse({ ok: false, error: 'Failed to start room party' }, 500);
  }
}
