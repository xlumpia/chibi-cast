import { jsonResponse, optionsResponse, isSupabaseConfigured, sbRequest } from './_supabase.js';

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(request) {
  try {
    if (!isSupabaseConfigured()) {
      return jsonResponse({ ok: true, rows: [], supabaseConfigured: false, serverTime: Date.now() });
    }

    const url = new URL(request.url);
    const idsParam = (url.searchParams.get('ids') || '').trim();
    const cutoffIso = new Date(Date.now() - 25000).toISOString();

    if (idsParam) {
      const cleanIds = idsParam
        .split(',')
        .map((s) => s.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48))
        .filter(Boolean)
        .slice(0, 40);

      if (cleanIds.length === 0) {
        return jsonResponse({ ok: true, rows: [], supabaseConfigured: true, serverTime: Date.now() });
      }

      const inFilter = `(${cleanIds.join(',')})`;
      const [lbRows, peerRows] = await Promise.all([
        sbRequest(
          `leaderboard?player_id=in.${encodeURIComponent(inFilter)}&select=player_id,name,points,rod,character_id,total_caught&order=points.desc&limit=40`
        ).catch(() => []),
        sbRequest(
          `room_peers?player_id=in.${encodeURIComponent(inFilter)}&select=player_id,name,character_id,rod_id,rod_skin_id,pet_id,bobber_id,island_id,last_seen&limit=40`
        ).catch(() => []),
      ]);

      const peerMap = new Map();
      for (const p of (Array.isArray(peerRows) ? peerRows : [])) {
        peerMap.set(p.player_id, p);
      }

      const merged = new Map();
      for (const r of (Array.isArray(lbRows) ? lbRows : [])) {
        const p = peerMap.get(r.player_id);
        const online = Boolean(p && p.last_seen && p.last_seen >= cutoffIso);
        merged.set(r.player_id, {
          id: r.player_id,
          name: (p && p.name) || r.name || 'Pemancing',
          points: Number(r.points) || 0,
          rod: r.rod || 'Pancing Bambu',
          characterId: (p && p.character_id) || r.character_id || 'boy',
          totalCaught: Number(r.total_caught) || 0,
          online,
          islandId: (p && p.island_id) || 'chibi',
          rodId: (p && p.rod_id) || null,
          rodSkinId: (p && p.rod_skin_id) || 'none',
          petId: (p && p.pet_id) || null,
          bobberId: (p && p.bobber_id) || 'classic',
        });
      }
      // Also include friends who are in room_peers even if they have 0 points yet!
      for (const p of (Array.isArray(peerRows) ? peerRows : [])) {
        if (merged.has(p.player_id)) continue;
        const online = Boolean(p.last_seen && p.last_seen >= cutoffIso);
        merged.set(p.player_id, {
          id: p.player_id,
          name: p.name || 'Pemancing',
          points: 0,
          rod: 'Pancing Bambu',
          characterId: p.character_id || 'boy',
          totalCaught: 0,
          online,
          islandId: p.island_id || 'chibi',
          rodId: p.rod_id || null,
          rodSkinId: p.rod_skin_id || 'none',
          petId: p.pet_id || null,
          bobberId: p.bobber_id || 'classic',
        });
      }

      const rows = Array.from(merged.values()).sort((a, b) => b.points - a.points);
      return jsonResponse({ ok: true, rows, supabaseConfigured: true, serverTime: Date.now() });
    }

    const [data, onlinePeers] = await Promise.all([
      sbRequest('leaderboard?select=player_id,name,points,rod,character_id,total_caught&order=points.desc&limit=30'),
      sbRequest(`room_peers?last_seen=gte.${encodeURIComponent(cutoffIso)}&select=player_id,island_id,rod_id,rod_skin_id,pet_id,bobber_id,character_id&limit=30`).catch(() => []),
    ]);

    const onlineMap = new Map();
    for (const p of (Array.isArray(onlinePeers) ? onlinePeers : [])) {
      onlineMap.set(p.player_id, p);
    }

    const rows = (Array.isArray(data) ? data : []).map((r) => {
      const op = onlineMap.get(r.player_id);
      return {
        id: r.player_id,
        name: r.name,
        points: r.points,
        rod: r.rod,
        characterId: (op && op.character_id) || r.character_id || 'boy',
        totalCaught: r.total_caught || 0,
        online: Boolean(op),
        islandId: (op && op.island_id) || null,
        rodId: (op && op.rod_id) || null,
        rodSkinId: (op && op.rod_skin_id) || 'none',
        petId: (op && op.pet_id) || null,
        bobberId: (op && op.bobber_id) || 'classic',
      };
    });

    return jsonResponse({ ok: true, rows, supabaseConfigured: true, serverTime: Date.now() });
  } catch (err) {
    console.error('[api/leaderboard] Error:', err);
    return jsonResponse({ ok: false, error: 'Failed to load leaderboard' }, 500);
  }
}
