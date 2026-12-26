# Ringkasan Eksekutif & Visi Produk  
**Push Car** adalah game Android *drag race* kasual (landscape) berbasis tap/hold dengan loop inti sederhana: tap tombol GAS untuk menambah percepatan, tahan tombol BOOST untuk dorongan sedang, dan pakai NOS (jika tersedia) untuk ledakan akselerasi maksimum. Visi produk adalah menghadirkan pengalaman balap kasual yang kompetitif dan mudah diakses, namun memberi kedalaman ritme input (tap/hold), manajemen sumber daya (lock GAS selama BOOST), dan eksploitasi waktu *boost* (NOS). Audiens sasaran adalah pemain mobile kasual/pemula hingga menengah yang menyukai game balap santai dengan kontrol sekali sentuh. *Unique Selling Points*: kontrol tap/hold yang responsif; efek visual *camera shake*, *FOV* zoom, api knalpot untuk NOS; sistem checkpoint yang menantang dalam mode *Cut-Off Endless*.  

Visi jangka panjang termasuk sistem kustomisasi mobil, integrasi leaderboard, dan event mingguan (post-MVP). Design pillars mencakup **Kesederhanaan & Responsivitas** (kontrol tap/hold mudah dipahami, anti-ghost tap), **Kontinuitas & Ketegangan** (BOOST mengunci GAS, memaksa perencanaan), **Kemampuan Skalabilitas** (fisika deterministik fixed 60Hz untuk reprodusibilitas, checkpoint bertingkat), serta **Visual dan Feedback yang Memuaskan** (efek NOS & HUD informatif). Lingkup MVP mencakup mekanik inti dan tiga mode permainannya; fitur seperti monetisasi tingkat lanjut, kustomisasi lanjutan, atau kampanye solo dapat ditambahkan pasca-MVP.  

**Target Audiens:** Pemain *casual* mobile (remaja-dewasa) yang menikmati game balap sederhana dan **gameplay berulang** (tap/hold). Desain UX ditujukan untuk kenyamanan tangan di layar lebar lanskap smartphone, dengan tombol kontrol besar dan zone safe area (hindari area *notch* atau elemen UI sistem).  

# Mekanik Inti dan Aturan Permainan  
**Alur Utama:** Pemain memulai dengan mobil di garis start. Tap tombol **GAS** berulang kali untuk menghasilkan impuls akselerasi sementara (`gasImpulse`) dan menaikkan `tapCount`. Setelah mencapai kelipatan 15 tap, satu *charge* NOS tersimpan (`nosCharges++` sampai maks 2–3). **BOOST** diaktifkan dengan menahan tombol ~0.5 detik, menghasilkan dorongan 50% puncak NOS sambil mengunci GAS. Pemain dapat memilih kapan menggunakan NOS (jika tersedia dan cool-down selesai), memberikan akselerasi maksimum selama 2 detik. Jarak tempuh diakumulasi dalam meter, kecepatan dihitung dengan integrasi fisika deterministik 60Hz.

**State Machine Permainan:** Game bertransisi antar state: *Menu → Countdown* → *Lomba Aktif* → *Hasil* (Finish/Gagal). State gasBoost memungkinkan tidak bisa meng-TAP GAS ketika BOOST aktif. Implementasi input mengikuti *pointer events*: pada `pointerdown`, set pointer capture (untuk memastikan event di-handle meski jari bergerak); `pointerup/cancel/leave` melepaskan capture (implit saat `pointerup`/`pointercancel`) dan mereset status (unlock GAS, isBoostHolding=false).  

**Aturan Kontrol (definitif user requirement):**  
- **GAS (Tap):** pointerdown berulang dengan *anti-ghost* minimum 0.05s antar tap. Setiap tap (jika tidak terkunci oleh BOOST) menambah `gasImpulse` (konstan `gasTapForce`) dan `tapCount++`. GAS non-aktif saat `inputLockedByBoost == true`.  
- **BOOST (Hold):** jika pointerdown >0.5s, `isBoostHolding=true`, `inputLockedByBoost=true`, menghasilkan `F_boost = 0.5 * nosPeakForce` selama tahan. Pada `pointerup/cancel/leave/window blur/visibilitychange`, reset `isBoostHolding=false`, `inputLockedByBoost=false` (fail-safe) sehingga GAS dapat digunakan lagi.  
- **NOS (Burst):** ketika `tapCount` mencapai kelipatan 15, tambah satu `nosCharge` (maks 2–3). Setelah aktivasi (`tapCount >= 15` *dan* `nosTimer<=0` *dan* charges>0), berikan `F_nos = nosPeakForce` selama 2s; tampilkan efek *camera shake*, *FOV zoom*, dan *flame exhaust*. Kurangi satu charge dan set `nosTimer = 2.0s`. NOs tidak bisa ditumpuk jika `tapCount` melewati ambang kelipatan (selain menambah charge).

**Mode Permainan:**  
- **TIME_RUSH_60:** lomba satu menit (timer 60s). Skor dihitung berdasarkan *jarak terjauh* yang dicapai dalam 60s. Lomba berakhir otomatis pada 60.0s.  
- **TARGET_TRACK:** tantangan mencapai jarak >=1000m secepat mungkin. Selesai saat `distanceM >= 1000.0m`; skor adalah waktu (`elapsedSec`) yang dibutuhkan (misi *best time*).  
- **CUTOFF_ENDLESS:** mode *endless* dengan *checkpoint*. Stage 1 harus menempuh ≥400m dalam ≤20s; Stage 2: ≥900m dalam ≤40s; Stage N (N>2): setiap +20s tambahan dengan target jarak meningkat (misalnya +550m setiap stage setelahnya). Jika gagal memenuhi target, permainan berakhir. Skor tercatat dalam jarak total dan stage terakhir tercapai. Batas waktu dan jarak checkpoint bersifat deterministik (tidak acak).  

# Fisika 1D & Parameter Awal  
Model fisika deterministik fixed 60 Hz (Δt=1/60s) menerapkan hukum II Newton pada lintasan 1D:  
```
F_gas   = gasImpulseDecay + (isTapFrame ? gasTapForce : 0)   // nol jika inputLockedByBoost
F_boost = isBoostActive ? 0.5 * nosPeakForce : 0
F_nos   = isNosActive   ? nosPeakForce         : 0
F_drag  = airDragCoeff * speed * abs(speed)               // arah melawan gerak
F_roll  = rollingCoeff * mass * 9.81                      // gaya hambat bergulir
accel   = (F_gas + F_boost + F_nos - F_drag - F_roll) / mass
speed   = max(0, speed + accel * dt)
distance += speed * dt
```
Parameter fisika diharapkan pada orde realistis namun disesuaikan gameplay. Sebagai titik awal (tuning): `mass ≈ 1000kg`, `rollingCoeff ≈ 0.01` (karena 1000kg×9.81×0.01 ≈ 98N saat diam), `airDragCoeff ≈ 0.4` (meniru drag Coef ~0.3 pada kecepatan tinggi). `gasTapForce` dan `nosPeakForce` dipilih untuk mencapai kecepatan ~20–30 m/s secara progresif; misal `gasTapForce≈200N`, `nosPeakForce≈1000N`. **Tap decay:** setiap tap menghasilkan *gaya sesaat* yang segera decay dengan waktu (bisa dimodelkan `gasImpulseDecay` misalnya memudar tiap tick). Jika memungkinkan, tambahkan **cap kecepatan** (speed cap) sekitar 40–50 m/s untuk menjaga kontrol.

**Determinisme & Akumulator:** Pastikan loop fisika menggunakan fixed timestep agar hasil sama tiap run (penting untuk QA dan ketelitian kondisi finish). Saat game dijeda (background/blur), jangan proses fisika (pause). Pada `visibilitychange` atau `blur`, reset input tangkap (`pointercancel`) untuk menghindari status terjebak.

# Manajemen NOS & BOOST  
Definisi **NOS Charge:** satu `nosCharge` diakumulasikan setiap kali `tapCount` melewati kelipatan 15 *dan* belum habis *charge*, dengan batas maksimal (misal 3). *Tap* ekstra di atas kelipatan tidak disimpan (tidak ada penampungan tambahan setelah cap). Misal: tap ke-15 → +1 charge; ke-30 → +1 lagi; taps ke-45 akan diabaikan jika sudah 2. Jika pemain berhasil menggunakan NOS (charge dikurangi), `tapCount` tetap berlanjut (khususnya `tapCount` tidak di-reset kecuali spesifikasi berubah). `nosTimer` memastikan delay 2.0s antar aktivasi.

**Prioritas Input:** Jika jari menekan GAS saat BOOST aktif, GAS diabaikan (dianggap *locked*). Jika jari memulai pada area BOOST lalu geser ke area GAS, tidak boleh diterima (pastikan pointer capture dan `inputLockedByBoost` memblok). Hanya satu pointer (jari) diperbolehkan mengontrol GAS/BOOST/NOS pada satu waktu (policy *single-touch* per aksi; multi-touch bisa diabaikan atau hanya gunakan pointer pertama).

**Edge Cases & Anti-Exploit:** Pastikan tidak ada *state leakage*: contohnya jika BOOST diaktifkan lalu jari lepas di luar tombol (pointerleave), BOOST harus tetap aktif sampai 0.5s berlalu atau dibatalkan saat pointerup. Juga, tangani `pointercancel` (misal OS-level gesture) dengan menganggap itu seperti pointerup (mereset state). Jika user berganti aplikasi (`visibilitychange`, `blur`), anggap input dibatalkan.

# UI/UX & Alur Layar  
Tampilan utama mencakup **Menu Utama** (Start, Pilih Mode, Shop/Leaderboard), **HUD Balap** saat lomba, **Hasil**, dan **Tutorial/Onboarding**. HUD balap (landscape) meletakkan: di kiri bawah tombol GAS (besar, ikon pedal), di kanan bawah tombol BOOST, tombol NOS (menyala jika ada charge) di atas BOOST. Angka *timer*, *jarak*, *stage* (untuk Cut-Off) di pojok atas. Gunakan zona aman sesuai *safe area*: hindari sudut atas untuk elemen penting jika ada notch (misalnya teks timer/jarak di sudut atas menyamping lebar, aman).

Desain control: area sentuh minimal 48–64dp untuk tombol, spasi cukup agar jari tidak sering keliru tekan. Gunakan *visual feedback* aktif saat tombol ditekan (efek tekanan, highlight). Tampilkan ikon gembok di tombol GAS ketika terkunci oleh BOOST. Tambahkan animasi *flame exhaust*, *FOV zoom*, dan *kamera goyang* saat NOS, untuk kepuasan visual dan pendorong sensasi kecepatan.

**Tutorial/Onboarding:** pada peluncuran pertama, tampilkan overlay singkat: "Tap berulang tombol GAS untuk akselerasi. Tahan BOOST untuk dorongan. Dapatkan NOS tiap 15 tap." Sertakan tutorial interaktif (mis. latihan satu race singkat tanpa persaingan). Pastikan tombol tutorial dapat di-skip.

**Feedback UI/Aksesibilitas:** efek suara responsif (suara mesin saat gas, ledakan kecil saat NOS); getaran haptic ringan saat memenangkan checkpoint. Font dan ikon harus jelas, kontras tinggi untuk visibilitas cepat (sesuai smartphone). Pertimbangkan mode *colorblind-friendly* atau skema warna alternatif untuk elemen HUD.

# Arsitektur & Implementasi Teknis (TypeScript + HTML5)  
Buat struktur proyek terpisah modular, misalnya folder `src/` dengan subfolder: `core/` (loop game, fisika), `input/`, `ui/`, `modes/`, `utils/`. Gunakan *TypeScript interfaces/types* untuk model state: misalnya `interface GameState { speed: number; distance: number; tapCount: number; nosCharges: number; ... }`. Alur event bisa di-handle lewat kelas atau modul terpisah (mis. `InputHandler` yang memancarkan event GAS/BOOST/NOS), dan `GameEngine` yang memproses state setiap fixed tick.

Contoh **pseudocode Game Loop** di TypeScript:

```typescript
const FIXED_DT = 1/60;
let state: GameState = { speed:0, distance:0, ... };
let lastTime = performance.now();
let accumulator = 0;

function gameLoop(time: number) {
  const frameTime = (time - lastTime) / 1000;
  lastTime = time;
  accumulator += frameTime;
  // proses input (pointer events) tercatat ke state seperti isBoostHolding
  while (accumulator >= FIXED_DT) {
    updatePhysics(state, FIXED_DT);
    accumulator -= FIXED_DT;
  }
  renderFrame(state);
  requestAnimationFrame(gameLoop);
}

function updatePhysics(s: GameState, dt: number) {
  const F_gas = s.inputLockedByBoost ? 0 
                : (s.isTapFrame ? s.gasTapForce : 0) + s.gasImpulseDecay;
  const F_boost = s.isBoostActive ? 0.5 * s.nosPeakForce : 0;
  const F_nos   = s.isNosActive   ? s.nosPeakForce : 0;
  const F_drag  = s.airDragCoeff * s.speed * Math.abs(s.speed);
  const F_roll  = s.rollingCoeff * s.mass * 9.81;
  const accel = (F_gas + F_boost + F_nos - F_drag - F_roll) / s.mass;
  s.speed = Math.max(0, s.speed + accel * dt);
  s.distance += s.speed * dt;
  // update timers: nosTimer, etc.
  // handle checkpoint logic per mode
}
```

Tiap *module* (mis. `Modes.ts`, `Physics.ts`, `Input.ts`, `UI.ts`) saling berinteraksi lewat pengiriman event (misalnya menggunakan pola pub/sub sederhana atau langsung callback). Pastikan ada mekanisme *lifecycle cleanup* saat keluar screen (remove event listener, clear timers).

# Vite + Capacitor: Setup & Rilis Android  
Proyek dikembangkan sebagai aplikasi web (TypeScript + Canvas) dengan **Vite** sebagai build tool. Integrasi Vite+Capacitor memungkinkan pembuatan APK/AAB. Langkah utama: `npm init vite@latest pushcar --template vanilla-ts`, lalu `npm install @capacitor/core @capacitor/cli`, `npx cap init` (masukkan *appId* dan *appName* sesuai reverse domain, mis. `com.nama.pushcar`). Atur `capacitor.config.ts`: `webDir: "dist"`. Setelah coding selesai, `npm run build` menghasilkan folder `dist`, lalu jalankan `npx cap add android`. Gunakan Android Studio: `npx cap open android` untuk membangun (Build → Build APK/AAB).  

Konfigurasi Android: Aktifkan *orientasi landscape* (AndroidManifest: `android:screenOrientation="landscape"`), dan minimal SDK level (misal 21+). Tambahkan izin minimal (tidak perlu internet kecuali leaderboard, tapi tulis `INTERNET` jika pakai API). Untuk performa: optimalkan *re-draw* Canvas (mengurangi draw calls yang tidak perlu), gunakan `requestAnimationFrame` di luar game loop fisika, dan profiling di *Android Device Monitor*.

# Data Persistence & Monetisasi  
Simpan skor terbaik, progres mode, dan pengaturan pada local storage (atau menggunakan plugin Capacitor Storage). Model data sederhana: `highestDistance_TIME_RUSH: number`, `bestTime_TARGET_TRACK: number`, `furthestStage_CUTOFF: number`, dll. Siapkan struktur untuk leaderboard: kirim skor anonim ke server/game service (atau Google Play Games Leaderboards jika terintegrasi). Jaga privasi dengan tidak mengumpulkan PII (sesuai kebijakan GDPR/Google). 

**Monetisasi (tidak mengganggu core loop):**  
- Iklan *rewarded video* untuk nyawa ekstra/NOS gratis antara race (opsional).  
- *In-app purchase* (IAP) untuk menghapus iklan atau membeli NOS tambahan sebagai DLC.  
- Hindari iklan full-screen berulang di tengah lomba. Monetisasi lebih baik lewat fitur kosmetik (skins mobil/kota) atau consumable (NOS) daripada mekanik inti.

# Rencana QA & Pengujian  
**Unit Tests:** TDD untuk komponen logika: simulasi fisika (`updatePhysics`), akumulasi tapCount/NOS, checkpoint logic. Misalnya: memastikan pada kecepatan 0 dan gasTapForce=100N, kecepatan naik dalam tick pertama.  
**Integration Tests:** Setelah bundling, ujicoba di emulator Android: mode 60s, mode target, mode endless. Verifikasi state transitions dan kriteria finish (jarak, waktu, gagal).  
**Acceptance Criteria:** (1) Mobil berhenti di 0 saat tidak ada input. (2) Gas terkunci saat boost aktif (tes manual: tekan GAS saat BOOST → tidak menambah speed). (3) NOS hanya aktif tiap 15 tap (tes hitung tap). (4) Fisika deterministik (run identik jika diulang). (5) UI correct in safe areas (tidak overlap notch). (6) Performa: stabil 60fps fisika di perangkat mid-range.  
**Regression Matrix:** Setiap penambahan fitur diuji ulang semua mekanik input/fisika. Kontrol kualitas dengan Code Review checklist (typo, memory leak, cleanup pointer capture di release).

# Panduan Pelaksanaan & Backlog (Antigravity)  
Antigravity adalah IDE AI Google berbasis Gemini (AI-first). Ia **bukan** platform pengemasan Android; APK/AAB tetap dibuat dengan Capacitor/Android Studio. Oleh karena itu, rancangan ini bisa dieksekusi di Antigravity (menulis dan men-debug kode TS), namun **rilis ke Android** melalui Capacitor/Android Studio konvensional.

**Milestones:** 
1. Set up proyek Vite-TS dan integrasi Capacitor.  
2. Implementasi loop fisika & input (GAS/BOOST/NOS) dasar (tahap alpha).  
3. Mode permainannya (TimeRush, Target, Cutoff) dengan checkpoint logic.  
4. UI/UX dan grafik mobil/track awal (placeholder art).  
5. Efek visual (camera shake, flame) dan tutorial.  
6. Backend (scores) & leaderboard stub.  
7. QA internal & optimasi.  
8. Build APK/AAB dan publikasi beta.

**Task Agent (Antigravity):** Tulis prompt spesifik seperti *“Implementasikan mekanik Boost seperti di desain, sertakan pointercapture”* agar agen AI dapat menghasilkan kode spesifik. Review hasil kode dengan checklist: akurasi fisika, handling event pointer.

**Definition of Done:** Setiap modul memuat unit test lulus; build run di Android emulator tanpa crash; dokumentasi API (TS types) jelas.

**Checklist Review Kode:**  
- Kesesuaian tipe (TypeScript).  
- Penanganan semua pointer events (tidak ada memori leak, releasePointerCapture di `pointerup`).  
- Konsistensi 60Hz (tidak menggunakan `setTimeout` variabel).  
- UI mobile-responsive (test pada berbagai rasio layar).

# Risiko, Asumsi, dan Prioritas Backlog  
**Risiko:** Overengineer AI IDE (Antigravity) sehingga kehilangan kontrol (waspadai *vibe coding*). Fisika terlalu kompleks → potensi bug dan debugging sulit (gunakan fixed dt untuk determinisme). Monitasi berlebihan dapat merusak UX (prioskan iklan non-intrusif).  

**Asumsi:** Perangkat target dapat menjalankan 60Hz physics tanpa lag. Pemain tahan terus tekan layar (tidak ada mode auto-tap). Batasan tamplkan *safe area* di Android sama dengan iOS (idealnya, gunakan CSS env(safe-area-inset)).  

**Keputusan Belum Tetap:** Nilai default `gasTapForce`, `nosPeakForce`, massa mobil – butuh *playtesting* lebih lanjut. Batas NOs (`max nosCharges`) bisa 2 atau 3 tergantung pacing. Formulasi peningkatan target (550m per stage) dapat disesuaikan berdasarkan difficulty testing.  

**Backlog Prioritas:** 1) Mekanik input & fisika (mendasar). 2) UI/UX prototipe sederhana. 3) Mode permianan checkpoint logika. 4) Efek visual & audio. 5) Persistensi & analytics. 6) Monetisasi minimal. 7) QA & polishing.

Dengan rancangan ini, tim pengembangan (atau Antigravity agents) memiliki blueprint konkret untuk coding dan pengujian sistematis, lengkap dengan spesifikasi teknis dan desain yang konsisten. Dokumentasi ini memisahkan kebutuhan pasti (seperti tap perintah GAS, aturan NOS) dari parameter tuning (gaya, nilai konstanta), sehingga implementasi dapat dimulai langsung dari MVP, dan disempurnakan lewat iterasi pasca-MVP.  

**Sumber:** Dokumen ini merujuk prinsip industri pengembangan game (game design document), panduan pengembangan *fixed-step* game physics, dan dokumentasi teknis Capacitor/Vite, serta spesifikasi pointer events web untuk input smartphone. Selain itu, faktor fisika diilhami literatur (gaya hambat rolling) untuk parameter awal.  

