# Panduan Deploy Backend (Render.com) & Kirim **Chibi Cast** ke TikTok Mini Games

Panduan langkah demi langkah dari kode lokal hingga live preview di **TikTok DevTool** dan upload paket ke **TikTok for Developers Portal**.

---

## Tahap 1: Deploy Backend Multiplayer & Leaderboard ke Render.com (Gratis)

Karena server Node.js kita (`server/index.js`) **tanpa dependensi npm eksternal** dan sudah punya konfigurasi [render.yaml](render.yaml), deploy-nya sangat cepat:

1. **Upload folder proyek ke GitHub** (buat repo baru, misal `chibi-cast`):
   ```bash
   git init
   git add .
   git commit -m "Initial release of Chibi Cast"
   git branch -M main
   git remote add origin https://github.com/USERNAME_KAMU/chibi-cast.git
   git push -u origin main
   ```
2. Buka [render.com](https://render.com) → login dengan GitHub → klik **New +** → pilih **Blueprint** (atau **Web Service**).
3. Pilih repo `chibi-cast`:
   - Render otomatis membaca `render.yaml` (`region: singapore`, `startCommand: node server/index.js`, `healthCheckPath: /api/health`).
   - *(Opsional untuk TikTok OAuth)*: Isi Environment Variables **`TIKTOK_CLIENT_KEY`** dan **`TIKTOK_CLIENT_SECRET`** di dashboard Render.
4. Klik **Deploy / Apply**. Tunggu ~1 menit sampai status **Live**.
5. Salin URL publik kamu dari Render, misalnya:
   `https://chibi-cast-server.onrender.com`
6. Tes di browser: buka `https://chibi-cast-server.onrender.com/api/health` — pastikan muncul `{"ok":true,...}`!

---

## Tahap 2: Pasang Client Key & URL Render ke Proyek Game

Jalankan **1 perintah** ini di terminal (ganti dengan Client Key TikTok & URL Render kamu):
```bash
npm run configure -- --appid=CLIENT_KEY_KAMU --backend=https://chibi-cast-server.onrender.com
```
Lalu jalankan build & packager `.zip`:
```bash
npm run build:tiktok
```
Perintah ini otomatis menghasilkan:
- Folder **`dist-tiktok/`** (untuk dibuka langsung di **TikTok DevTool**)
- File **`chibi-cast-tiktok.zip`** (siap di-upload di **TikTok Developer Portal**)

---

## Tahap 3: Pengaturan di TikTok for Developers Portal

1. Buka aplikasi Mini Game kamu di [TikTok for Developers](https://developers.tiktok.com).
2. **Basic Information**:
   - **App Name**: `Chibi Cast`
   - **App Icon**: Upload [store-assets/chibi-cast-icon-1024.png](store-assets/chibi-cast-icon-1024.png) (atau versi `512×512` di folder yang sama).
   - **Short Description (EN)**:
     > Relaxing 2D pixel chibi fishing hangout! Cast your line, reel in rare fish, upgrade rods, and climb the leaderboard.
   - **Short Description (ID)**:
     > Game memancing 2D pixel chibi santai! Lempar kail, tangkap ikan langka, upgrade joran, dan bersaing di papan peringkat.
3. **Domain Allowlist / Whitelist (WAJIB untuk Multiplayer & Leaderboard)**:
   - Masuk ke menu pengaturan domain request / server domain di aplikasi Mini Game kamu.
   - Daftarkan domain Render kamu untuk:
     - **Request domain (HTTPS)**: `https://chibi-cast-server.onrender.com`
     - **Socket domain (WSS)**: `wss://chibi-cast-server.onrender.com`
4. **Test Accounts**:
   - Pastikan akun TikTok HP kamu sudah terdaftar sebagai tester.

---

## Tahap 4: Preview di HP (TikTok DevTool) & Kirim untuk Review

1. **Uji di HP dengan TikTok DevTool**:
   - Buka **TikTok DevTool**, pilih folder **`dist-tiktok/`**.
   - Pastikan PC & HP di Wi-Fi yang sama → klik **Preview** → scan QR code pakai scanner di aplikasi TikTok HP kamu.
   - Cek di HP: animasi karakter Putra/Putri, BGM otomatis berhenti saat keluar app & nyala lagi saat kembali, berjalan Pulau ↔ Dermaga, mancing, dan status **`Online`** di pojok kanan atas!
2. **Upload & Submit Review**:
   - Di TikTok Developer Portal → bagian **Versions / Code Package** → upload **`chibi-cast-tiktok.zip`**.
   - Uji versi *Preview* di HP sekali lagi.
   - Pastikan **Organization Business Verification** & **Industry Qualification** sudah selesai, lalu klik **Submit for Review**!
