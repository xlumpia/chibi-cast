/**
 * Environment & Server Endpoint Configuration
 * In local browser dev preview, auto-connects to the local Node.js server.
 * In TikTok Mini Games, runs cleanly offline until a whitelisted HTTPS/WSS backend is set via `npm run configure`.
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
  SERVER_HTTP_URL: browserOrigin || '',
  SERVER_WS_URL: browserWsOrigin ? `${browserWsOrigin}/ws` : '',
  DEFAULT_ROOM: 'dermaga-1',
  ENABLE_MULTIPLAYER: Boolean(browserOrigin),
};
