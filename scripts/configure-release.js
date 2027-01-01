/**
 * One-command Release Configurator for Chibi Cast
 * Usage:
 *   npm run configure -- --appid=YOUR_TIKTOK_CLIENT_KEY --backend=https://chibi-cast-server.onrender.com
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = {};
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq === -1) continue;
    const k = arg.slice(2, eq).trim();
    const v = arg.slice(eq + 1).trim();
    out[k] = v;
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
if (!args.appid && !args.backend) {
  console.log('Cara pakai:');
  console.log('  npm run configure -- --appid=CLIENT_KEY_KAMU --backend=https://chibi-cast-server.onrender.com');
  process.exit(1);
}

if (args.appid) {
  const projPath = path.join(ROOT, 'project.config.json');
  const proj = JSON.parse(fs.readFileSync(projPath, 'utf8'));
  proj.appid = args.appid;
  fs.writeFileSync(projPath, JSON.stringify(proj, null, 2) + '\n', 'utf8');
  console.log(`[OK] project.config.json -> appid = "${args.appid}"`);
}

if (args.backend) {
  const cleanHttp = args.backend.replace(/\/+$/, '');
  if (!cleanHttp.startsWith('https://')) {
    console.error('[ERROR] URL backend untuk TikTok WAJIB dimulai dengan https:// (contoh: https://chibi-cast.vercel.app)');
    process.exit(1);
  }
  const isVercel = args.mode === 'vercel' || cleanHttp.includes('.vercel.app');
  const cleanWs = isVercel ? '' : cleanHttp.replace(/^https:\/\//, 'wss://') + '/ws';
  const cfgPath = path.join(ROOT, 'src', 'config.js');
  const content = `/**
 * Environment & Server Endpoint Configuration
 * Configured for Chibi Cast (${isVercel ? 'Vercel HTTPS Sync + Supabase' : 'WebSocket Backend'}).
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
  SERVER_HTTP_URL: browserOrigin || '${cleanHttp}',
  SERVER_WS_URL: browserWsOrigin ? \`\${browserWsOrigin}/ws\` : '${cleanWs}',
  DEFAULT_ROOM: 'dermaga-1',
  ENABLE_MULTIPLAYER: true,
};
`;
  fs.writeFileSync(cfgPath, content, 'utf8');
  console.log(`[OK] src/config.js -> HTTP = "${cleanHttp}" | Transport = ${isVercel ? 'HTTPS Sync (Vercel)' : 'WSS (' + cleanWs + ')'}`);
}

console.log('\nLangkah berikutnya: jalankan "npm run build:tiktok" untuk menghasilkan dist-tiktok/ & chibi-cast-tiktok.zip!');
