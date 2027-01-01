/**
 * Room Chat Endpoint for Vercel + Supabase
 * Saves message to `public.room_chat` and updates caller's speech bubble in `public.room_peers`.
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
    const name = String(body.name || 'Pemancing').trim().slice(0, 18) || 'Pemancing';
    const text = String(body.text || '').trim().replace(/\s+/g, ' ').slice(0, 60);

    if (!playerId || !text) {
      return jsonResponse({ ok: false, error: 'playerId and text required' }, 400);
    }

    const nowMs = Date.now();
    if (!isSupabaseConfigured()) {
      return jsonResponse({
        ok: true,
        message: { id: `local_${nowMs}`, playerId, name, text, at: nowMs },
        supabaseConfigured: false,
      });
    }

    const inserted = await sbRequest('room_chat', {
      method: 'POST',
      body: { room, player_id: playerId, name, text },
      prefer: 'return=representation',
    });

    // Also stamp chat bubble directly on room_peers for instant over-head sync
    await sbRequest(`room_peers?player_id=eq.${encodeURIComponent(playerId)}`, {
      method: 'PATCH',
      body: {
        chat_text: text,
        chat_at: nowMs,
        last_seen: new Date(nowMs).toISOString(),
      },
      prefer: 'return=minimal',
    }).catch(() => {});

    const row = Array.isArray(inserted) && inserted[0] ? inserted[0] : null;
    return jsonResponse({
      ok: true,
      message: {
        id: row ? String(row.id) : `srv_${nowMs}`,
        playerId,
        name,
        text,
        at: row && row.created_at ? new Date(row.created_at).getTime() : nowMs,
      },
    });
  } catch (err) {
    console.error('[api/chat] Error:', err);
    return jsonResponse({ ok: false, error: 'Chat send failed' }, 500);
  }
}
