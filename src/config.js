/**
 * Environment & Server Endpoint Configuration
 * Configured for Chibi Cast (Vercel HTTPS Sync + Supabase).
 */

function detectBrowserOrigin() {
  if (typeof globalThis !== 'undefined' && globalThis.location && globalThis.location.origin && globalThis.location.origin.startsWith('http')) {
    return globalThis.location.origin;
  }
  return null;
}

const browserOrigin = detectBrowserOrigin();
const isLocalDev = Boolean(browserOrigin && (browserOrigin.includes('127.0.0.1') || browserOrigin.includes('localhost')));
const browserWsOrigin = isLocalDev ? browserOrigin.replace(/^http/, 'ws') : null;

export const CONFIG = {
  SERVER_HTTP_URL: browserOrigin || 'https://chibi-cast-api.vercel.app',
  SERVER_WS_URL: browserWsOrigin ? `${browserWsOrigin}/ws` : '',
  DEFAULT_ROOM: 'dermaga-1',
  ENABLE_MULTIPLAYER: true,
};
