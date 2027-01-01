import { jsonResponse, optionsResponse, readBodyJson } from '../_supabase.js';

async function exchangeTikTokCode(code) {
  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET;
  if (!clientKey || !clientSecret || !code) return null;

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
    return { playerId: `tt_${json.open_id}` };
  }
  return null;
}

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(request) {
  try {
    const body = await readBodyJson(request);
    let playerId = null;

    if (body.code) {
      try {
        const ttAuth = await exchangeTikTokCode(body.code);
        if (ttAuth) playerId = ttAuth.playerId;
      } catch (err) {
        console.error('[api/auth/session] TikTok OAuth error:', err);
      }
    }

    if (!playerId) {
      const rawId = String(body.guestId || `p_${Math.random().toString(36).slice(2, 8)}`);
      playerId = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'p_guest';
    }

    const name = String(body.name || `Pemancing_${playerId.slice(-4).toUpperCase()}`).slice(0, 18);
    return jsonResponse({ ok: true, playerId, name, serverTime: Date.now() });
  } catch (err) {
    console.error('[api/auth/session] Error:', err);
    return jsonResponse({ ok: false, error: 'Session creation failed' }, 400);
  }
}
