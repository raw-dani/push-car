# Rencana & Log Pekerjaan — Fitur Mabar Wi-Fi (LAN) 5 Pemain

Dokumen ini menjadi panduan teknis dan log pekerjaan sebelum implementasi fitur bermain bersama (maksimal **5 teman** dalam **1 Wi-Fi lokal**) untuk semua mode di **Push Car** (`TIME_RUSH_60`, `TARGET_TRACK`, `CUTOFF_ENDLESS`).

---

## 1. Arsitektur Singkat
- **Transport**: WebSocket lokal (`ws://<IP_LAN>:8080`) di jaringan Wi-Fi yang sama.
- **Server Ringan**: Node.js + `ws` (`server/lanServer.ts`) berjalan di 1 laptop/PC pada Wi-Fi yang sama.
- **Kapasitas Room**: Maksimal **5 pemain** per room dengan kode room singkat (mis. `ABCD`).
- **Sinkronisasi**:
  - Fisika tetap berjalan lokal fixed 60Hz di tiap HP (responsif & zero input lag).
  - Tiap HP mengirim progres (`distanceM`, `speedMs`, `carId`, `finished`) setiap `100ms` (10 Hz).
  - Server menyebarkan `ROOM_SNAPSHOT` dan memulai `START_COUNTDOWN` serentak ke semua HP.

---

## 2. Daftar File / Script yang Akan Ditambahkan & Diubah

### File Baru
- `server/lanServer.ts` — server WebSocket room (create/join, max 5 pemain, ready state, sync countdown, broadcast progres & ranking).
- `src/net/protocol.ts` — definisi tipe pesan TypeScript (`ClientMessage`, `ServerMessage`, `PlayerNetState`).
- `src/net/lanClient.ts` — wrapper WebSocket di client (connect, disconnect, reconnect handling, send/onMessage).
- `src/net/roomState.ts` — penyimpanan state lokal room (list 5 pemain, hostId, status koneksi, helper ranking).
- `src/ui/lobby.ts` — UI overlay Lobby Mabar Wi-Fi (nama pemain, IP server, kode room, 5 slot pemain, pilih mode/arena oleh host, tombol Ready & Mulai).

### File yang Dimodifikasi
- `src/render/renderer.ts` — menambahkan `drawOpponents(...)` untuk menggambar hingga 4 mobil/karakter lawan beserta label nama di atasnya.
- `src/ui/hud.ts` — menambahkan tombol **Mabar Wi-Fi** di menu utama, indikator posisi sementara (`P1 / 5`), dan tabel peringkat akhir 1–5.
- `src/main.ts` — integrasi `lanClient` + `roomState`, kirim progres tiap `100ms`, sinkronisasi `START_COUNTDOWN`.
- `android/app/src/main/AndroidManifest.xml` — menambahkan `android:usesCleartextTraffic="true"` agar Android WebView mengizinkan koneksi `ws://192.168.x.x:8080`.

---

## 3. Checklist Pengujian
- [ ] Server LAN berjalan di laptop dan bisa diakses HP di Wi-Fi yang sama.
- [ ] 5 pemain dapat masuk ke 1 room (pemain ke-6 ditolak dengan pesan room penuh).
- [ ] Mode & arena yang dipilih Host otomatis tersinkron ke semua HP.
- [ ] Countdown `3-2-1-GO!` dimulai serentak di semua pemain.
- [ ] Posisi mobil lawan bergerak mulus dan peringkat `P1–P5` akurat di semua 3 mode.
- [ ] Tidak ada error saat salah satu pemain disconnect di tengah balapan.

---

## 4. Log Pekerjaan

| Tanggal | Tahap | File | Status | Catatan |
|---|---|---|---|---|
| 2026-12-26 | Perencanaan | `multiplayer-lan-plan.md` | Selesai | Dokumen rencana & log dibuat sebelum eksekusi |
| 2026-12-26 | Profil Lokal / Guest | `types.ts`, `storage.ts`, `hud.ts`, `main.ts` | Selesai | Nama panggilan tersimpan di `localStorage` (`playerName`, maks 16 huruf) |
| - | Tahap 1 — Protokol & Server | `server/lanServer.ts`, `src/net/protocol.ts` | Menunggu | Belum dieksekusi |
| - | Tahap 2 — Client & State | `src/net/lanClient.ts`, `src/net/roomState.ts` | Menunggu | Belum dieksekusi |
| - | Tahap 3 — UI Lobby & HUD | `src/ui/lobby.ts`, `src/ui/hud.ts` | Menunggu | Belum dieksekusi |
| - | Tahap 4 — Render Lawan & Integrasi | `src/render/renderer.ts`, `src/main.ts` | Menunggu | Belum dieksekusi |
| - | Tahap 5 — Android Manifest & Build | `AndroidManifest.xml`, `app-debug.apk` | Menunggu | Belum dieksekusi |
