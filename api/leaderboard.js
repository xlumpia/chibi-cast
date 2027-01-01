import { jsonResponse, optionsResponse, isSupabaseConfigured, sbRequest } from './_supabase.js';

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      return jsonResponse({ ok: true, rows: [], supabaseConfigured: false, serverTime: Date.now() });
    }

    const data = await sbRequest(
      'leaderboard?select=player_id,name,points,rod,character_id,total_caught&order=points.desc&limit=30'
    );

    const rows = (Array.isArray(data) ? data : []).map((r) => ({
      id: r.player_id,
      name: r.name,
      points: r.points,
      rod: r.rod,
      characterId: r.character_id,
      totalCaught: r.total_caught,
    }));

    return jsonResponse({ ok: true, rows, supabaseConfigured: true, serverTime: Date.now() });
  } catch (err) {
    console.error('[api/leaderboard] Error:', err);
    return jsonResponse({ ok: false, error: 'Failed to load leaderboard' }, 500);
  }
}
