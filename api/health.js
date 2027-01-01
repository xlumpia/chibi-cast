import { jsonResponse, optionsResponse, isSupabaseConfigured } from './_supabase.js';

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET() {
  try {
    return jsonResponse({
      ok: true,
      service: 'chibi-cast-vercel-api',
      supabaseConfigured: isSupabaseConfigured(),
      transport: 'https-sync',
      serverTime: Date.now(),
    });
  } catch (err) {
    console.error('[api/health] Error:', err);
    return jsonResponse({ ok: false, error: 'Health check failed' }, 500);
  }
}
