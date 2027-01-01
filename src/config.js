/**
 * Environment & Server Endpoint Configuration
 * For TikTok Mini Games production/DevTool testing, replace the fallback URLs below
 * with your whitelisted HTTPS / WSS domain registered in TikTok Developer Portal.
 */

function detectBrowserOrigin() {
  if (typeof globalThis !== 'undefined' && globalThis.location && globalThis.location.origin && globalThis.location.origin.startsWith('http')) {
    return globalThis.location.origin;
  }
  return null;
}

const browserOrigin = detectBrowserOrigin();
const browserWsOrigin = browserOrigin ? browserOrigin.replace(/^http/, 'ws') : null;

export const CONFIG = {
  // In local browser preview, auto-connects to the local dev server.
  // In TikTok Mini Games, uses the production HTTPS / WSS URLs below (must be whitelisted in TikTok Portal).
  SERVER_HTTP_URL: browserOrigin || 'https://YOUR_BACKEND_DOMAIN.example.com',
  SERVER_WS_URL: (browserWsOrigin ? `${browserWsOrigin}/ws` : 'wss://YOUR_BACKEND_DOMAIN.example.com/ws'),
  DEFAULT_ROOM: 'dermaga-1',
  ENABLE_MULTIPLAYER: true,
};
