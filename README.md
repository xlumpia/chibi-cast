# Chibi Fishing — TikTok Mini Game (2D Pixel Chibi + Multiplayer)

Game memancing 2D bergaya **16-bit pixel chibi** yang dibangun murni di atas **Canvas 2D** (tanpa HTML/CSS UI) lengkap dengan **pulau tropis, Toko Joran, Pasar Ikan, 2 karakter beranimasi (Putra & Putri), BGM tropis, server Multiplayer Hangout WebSocket, Global Leaderboard nyata, dan skrip build bersih untuk TikTok DevTool**.

---

## 1. Jalankan Lokal & Tes Multiplayer (2 Tab Browser)
```bash
npm run dev
```
Server berjalan di `http://127.0.0.1:8080` sekaligus membuka WebSocket di `ws://127.0.0.1:8080/ws`.

Untuk langsung mencoba **Multiplayer Hangout secara real-time di PC**:
1. Buka tab 1: `http://127.0.0.1:8080/?name=Bimo`
2. Buka tab 2: `http://127.0.0.1:8080/?name=Lina`

Kamu akan langsung melihat kedua karakter saling berjalan di pulau & dermaga, memancing bersama, memunculkan gelembung ikan saat dapat tangkapan, dan bersaing langsung di tab **RANK → GLOBAL (LIVE SERVER)**!

---

## 2. Build Bersih & Uji Coba di TikTok DevTool
1. Masukkan **Client Key** dari [TikTok for Developers](https://developers.tiktok.com) ke field `"appid"` pada [project.config.json](project.config.json).
2. Jika ingin multiplayer online aktif di HP, deploy folder `server/` (ke Railway / Fly.io / Render / VPS dengan SSL `https://` & `wss://`), daftarkan domain tersebut di whitelist TikTok Developer Portal, lalu isi URL-nya di [src/config.js](src/config.js).
   - *(Opsional untuk TikTok Login OAuth)*: set environment variable `TIKTOK_CLIENT_KEY` & `TIKTOK_CLIENT_SECRET` di server backend.
3. Jalankan perintah build bersih:
   ```bash
   npm run build:tiktok
   ```
   Ini akan membuat folder **`dist-tiktok/`** yang hanya berisi file runtime TikTok (`game.js`, `game.json`, `project.config.json`, `src/`, `assets/`) dan otomatis memeriksa batas ukuran paket (< 4 MB).
4. Buka folder **`dist-tiktok/`** di **TikTok DevTool**, lalu scan QR Preview lewat aplikasi TikTok di HP (akun tester di jaringan Wi-Fi yang sama).
