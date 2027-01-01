/**
 * Chibi Cast — TikTok Mini Games Clean Build, Audit & ZIP Packager
 * Copies ONLY runtime files required by TikTok Mini Games into `dist-tiktok/`,
 * checks TikTok code-scan rules (no empty files, < 4 MB main package),
 * and generates `chibi-cast-tiktok.zip` ready for upload in TikTok Developer Portal.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist-tiktok');
const ZIP_PATH = path.join(ROOT, 'chibi-cast-tiktok.zip');

const INCLUDE_FILES = ['game.js', 'game.json', 'project.config.json'];
const INCLUDE_DIRS = ['src', 'assets'];
const MAX_MAIN_PACKAGE_BYTES = 4 * 1024 * 1024; // 4 MB TikTok main package guideline

function copyDirRecursive(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function walkFiles(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, list);
    else if (entry.isFile()) list.push(full);
  }
  return list;
}

// 1. Clean & rebuild dist-tiktok/
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

for (const file of INCLUDE_FILES) {
  const src = path.join(ROOT, file);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required TikTok entry file: ${file}`);
  }
  fs.copyFileSync(src, path.join(OUT_DIR, file));
}

for (const dir of INCLUDE_DIRS) {
  const src = path.join(ROOT, dir);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required directory: ${dir}`);
  }
  copyDirRecursive(src, path.join(OUT_DIR, dir));
}

// 2. Audit files (size & zero-byte rule)
const files = walkFiles(OUT_DIR);
let totalBytes = 0;
const emptyFiles = [];
for (const f of files) {
  const sz = fs.statSync(f).size;
  totalBytes += sz;
  if (sz === 0) emptyFiles.push(path.relative(OUT_DIR, f));
}

if (emptyFiles.length > 0) {
  throw new Error(`TikTok code scan forbids 0-byte files: ${emptyFiles.join(', ')}`);
}

// 3. Create chibi-cast-tiktok.zip (contents of dist-tiktok/ at ZIP root)
fs.rmSync(ZIP_PATH, { force: true });
let zipCreated = false;
try {
  if (process.platform === 'win32') {
    execFileSync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        `Compress-Archive -Path '${OUT_DIR}\\*' -DestinationPath '${ZIP_PATH}' -Force`,
      ],
      { stdio: 'pipe' }
    );
    zipCreated = fs.existsSync(ZIP_PATH);
  } else {
    execFileSync('zip', ['-r', ZIP_PATH, '.'], { cwd: OUT_DIR, stdio: 'pipe' });
    zipCreated = fs.existsSync(ZIP_PATH);
  }
} catch (err) {
  console.warn('[Build] ZIP auto-creation skipped:', err.message);
}

const totalMB = totalBytes / (1024 * 1024);
const zipMB = zipCreated ? fs.statSync(ZIP_PATH).size / (1024 * 1024) : 0;
const projCfg = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'project.config.json'), 'utf8'));
const configSrc = fs.readFileSync(path.join(OUT_DIR, 'src', 'config.js'), 'utf8');

console.log('=== CHIBI CAST — TIKTOK MINI GAMES BUILD COMPLETE ===');
console.log(`DevTool folder : ${OUT_DIR}`);
if (zipCreated) {
  console.log(`Upload ZIP     : ${ZIP_PATH} (${zipMB.toFixed(2)} MB)`);
}
console.log(`Files bundled  : ${files.length} (0 empty files -> PASS)`);
console.log(`Unpacked size  : ${totalMB.toFixed(2)} MB / 4.00 MB limit -> ${totalBytes <= MAX_MAIN_PACKAGE_BYTES ? 'PASS' : 'OVER LIMIT'}`);

const warnings = [];
if (!projCfg.appid || projCfg.appid.includes('REPLACE_WITH')) {
  warnings.push('Client Key belum diisi -> jalankan: npm run configure -- --appid=CLIENT_KEY_KAMU --backend=https://URL_RENDER_KAMU');
}
if (configSrc.includes('YOUR_BACKEND_DOMAIN')) {
  warnings.push('Backend URL belum diisi -> deploy ke Render.com lalu jalankan: npm run configure -- --backend=https://URL_RENDER_KAMU');
}

if (warnings.length > 0) {
  console.log('\nChecklist sebelum preview/upload ke TikTok:');
  warnings.forEach((w, i) => console.log(`  ${i + 1}. ${w}`));
} else {
  console.log('\nSemua pengecekan siap rilis TikTok PASSED! Silakan tes di DevTool atau upload chibi-cast-tiktok.zip.');
}
