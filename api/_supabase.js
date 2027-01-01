/**
 * Shared Supabase REST Client & CORS Helpers for Vercel Functions
 * Zero external dependencies — uses Node.js built-in fetch().
 * Environment variables required on Vercel:
 *   SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export function optionsResponse() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function isSupabaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function sbRequest(restPath, { method = 'GET', body = null, prefer = null } = {}) {
  const baseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!baseUrl || !serviceKey) {
    throw new Error('Supabase env vars (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are not configured');
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers.Prefer = prefer;

  const res = await fetch(`${baseUrl}/rest/v1/${restPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase ${method} ${restPath} failed (${res.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

export async function readBodyJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}
