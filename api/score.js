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

    if (!isSupabaseConfigured()) {
      return jsonResponse({ ok: true, stored: false, reason: 'supabase_not_configured' });
    }

    const playerId = String(body.playerId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const incomingPoints = Math.max(0, Math.floor(Number(body.points) || 0));
    const incomingCaught = Math.max(0, Math.floor(Number(body.totalCaught) || 0));

    // Fetch existing score so high score never accidentally decreases
    const existing = await sbRequest(`leaderboard?player_id=eq.${encodeURIComponent(playerId)}&select=points,total_caught`);
    const prev = Array.isArray(existing) && existing[0] ? existing[0] : null;

    const validSkins = new Set(['boy', 'girl', 'sakura_girl', 'pirate', 'dino_pink', 'dino', 'queen', 'mermaid_girl', 'sultan', 'miko_girl', 'samurai']);
    const row = {
      player_id: playerId,
      name: String(body.name || 'Pemancing').slice(0, 18),
      points: Math.max(prev ? prev.points : 0, incomingPoints),
      rod: String(body.rod || 'Pancing Bambu').slice(0, 24),
      character_id: validSkins.has(body.characterId) ? body.characterId : 'boy',
      total_caught: Math.max(prev ? prev.total_caught : 0, incomingCaught),
      updated_at: new Date().toISOString(),
    };

    await sbRequest('leaderboard?on_conflict=player_id', {
      method: 'POST',
      body: row,
      prefer: 'resolution=merge-duplicates,return=minimal',
    });

    return jsonResponse({ ok: true, stored: true, points: row.points });
  } catch (err) {
    console.error('[api/score] Error:', err);
    return jsonResponse({ ok: false, error: 'Failed to save score' }, 500);
  }
}
