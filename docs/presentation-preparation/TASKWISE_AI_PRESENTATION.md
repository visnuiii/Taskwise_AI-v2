# TaskWise AI — Panduan Presentasi & Bank Tanya Jawab Dosen

> **Semua jawaban dan naskah presentasi di bawah ini sepenuhnya sesuai dengan implementasi nyata repositori TaskWise AI.**  
> Tidak ada fitur fiktif, klaim berlebih, maupun metode SPK di luar **SMART + TOPSIS**.

---

## 1. Ringkasan Eksekutif Formal (Untuk Slide Pembuka / Abstrak)

- **Judul / Nama Aplikasi**: **TaskWise AI** — Sistem Manajemen Tugas Akademik & Pendukung Keputusan Berbasis Web dengan SMART, TOPSIS, dan Gemini AI.
- **Latar Belakang**: Mahasiswa sering menghadapi banyak tugas dari berbagai mata kuliah dengan tenggat, bobot nilai, kompleksitas, dan ketergantungan tim yang berbeda. Tanpa metode kuantitatif, penentuan prioritas mudah bersifat subjektif dan memicu keterlambatan.
- **Rumusan Masalah**:
  1. Bagaimana membantu mahasiswa memprioritaskan tugas kuliah secara objektif dan transparan?
  2. Bagaimana memvalidasi hasil pemeringkatan prioritas menggunakan lebih dari satu metode SPK?
  3. Bagaimana membantu mahasiswa memecah tugas kompleks menjadi langkah kerja terukur tanpa mengorbankan akurasi matematis?
  4. Bagaimana menjamin privasi dan isolasi data setiap pengguna pada aplikasi multi-user?
- **Tujuan**: Membangun aplikasi web full-stack terisolasi per akun (`Firebase Auth + Cloud Firestore`) yang menggabungkan metode **SMART** (utama), **TOPSIS** (pembanding), dan **Google Gemini AI** (`gemini-3.5-flash-lite`) melalui backend Express yang aman.
- **Manfaat**: Mengurangi kebingungan memilih tugas prioritas, meningkatkan transparansi bobot evaluasi, mempercepat perencanaan eksekusi tugas, dan menjaga keamanan data pribadi lintas perangkat.
- **Keunggulan & Keterbatasan Jujur**:
  - *Kelebihan*: Isolasi UID nyata + *Firestore Security Rules*, perhitungan deterministik transparan (termasuk Spearman $\rho$ & 5 tahap matematis), AI terproteksi token di server, dukungan multi-`referenceLinks` SIMAK.
  - *Keterbatasan*: Bobot kustom SPK belum disimpan permanen ke Firestore, login otomatis SIMAK UNIKMA belum diverifikasi secara *live* (tersedia JSON Importer *fallback*), serta belum memiliki *automated test runner* dan *rate limiting* API.

---

## 2. Naskah Presentasi 3 Menit (Natural & Padat)

> *(Cocok untuk sidang cepat / pitch singkat di kelas)*

"Assalamualaikum warahmatullahi wabarakatuh / selamat pagi Bapak/Ibu dosen. Saya izin mempresentasikan proyek saya, yaitu **TaskWise AI** — aplikasi web manajemen tugas kuliah yang dilengkapi **Sistem Pendukung Keputusan** dan **Artificial Intelligence**.

Masalah yang sering dialami mahasiswa adalah bukan sekadar lupa mencatat tugas, melainkan **bingung harus mengerjakan tugas yang mana dulu**. Semua mata kuliah punya deadline berdekatan, bobot nilai berbeda, dan sebagian merupakan tugas kelompok.

Untuk menjawab masalah itu, TaskWise AI menggunakan pendekatan **hibrida**:
Pertama, di sisi **matematis yang pasti (deterministik)**, saya menggunakan metode **SMART** sebagai metode utama dengan 5 kriteria: **C1 Deadline/Urgensi (35%)**, **C2 Bobot Nilai (25%)**, **C3 Kompleksitas (15%)**, **C4 Estimasi Waktu (15%)**, dan **C5 Dampak Tim (10%)** pada skala 1 sampai 5. Skor akhirnya stabil di rentang 0 sampai 100 dan langsung dikelompokkan menjadi **Kritis, Tinggi, Sedang, atau Rendah**.
Sebagai **pembanding**, saya menerapkan metode **TOPSIS** secara independen menggunakan normalisasi vektor dan jarak Euclidean ke solusi ideal positif dan negatif. Pengguna bahkan bisa melihat korelasi keselarasan **Spearman ($\rho$)** dan 5 tahap perhitungannya langsung di layar.

Kedua, di sisi **AI**, saya mengintegrasikan **Google Gemini (`gemini-3.5-flash-lite`)** melalui backend Express yang aman. Penting untuk digarisbawahi: **AI tidak menggantikan rumus SMART maupun TOPSIS**, melainkan membaca hasil perhitungan tersebut untuk memberikan peringatan risiko deadline dan memecah satu tugas besar menjadi **4 sampai 5 subtugas checklist** lengkap dengan estimasi menit.

Dari sisi teknologi dan keamanan, aplikasi ini dibangun dengan **React 19, TypeScript, Vite, Tailwind CSS v4, Recharts**, dan backend **Node.js + Express**. Seluruh data pengguna terisolasi penuh menggunakan **Firebase Authentication** dan **Cloud Firestore** dengan aturan keamanan ketat per **UID**, sehingga pengguna baru mendapat dashboard kosong dan tidak bisa mengakses data pengguna lain. API key Gemini juga hanya disimpan di sisi server, bukan di browser.

Untuk integrasi kampus, saya sudah menyiapkan modul **Sinkronisasi SIMAK UNIKMA** bersifat *read-only* yang mendukung **banyak tautan referensi** terpisah dari tautan pengumpulan mahasiswa, dengan **JSON Importer** sebagai *fallback* aman apabila akses otomatis terhalang Cloudflare.

Sekian pengenalan singkat dari TaskWise AI. Terima kasih, saya siap melanjutkan ke demo atau sesi tanya jawab."

---

## 3. Naskah Presentasi 5 Menit (Lengkap & Terstruktur)

1. **Pembukaan & Masalah (45 detik)**: Sambutan, perkenalan TaskWise AI, dan masalah nyata mahasiswa (banyak tugas paralel, prioritas subjektif, tugas besar sulit dimulai, risiko penyimpanan lokal tanpa isolasi akun).
2. **Arsitektur & Tech Stack (60 detik)**: Jelaskan arsitektur *full-stack single-service*: React 19 + TypeScript + Vite + Tailwind v4 + Recharts di frontend; Node.js + Express (`server.ts`) di backend; Firebase Auth + Cloud Firestore (NoSQL) untuk isolasi `/users/{uid}/...`; serta `firebase-admin` untuk memvalidasi token JWT sebelum memanggil Gemini AI.
3. **Metode SPK: SMART + TOPSIS (90 detik)**: Jelaskan 5 kriteria C1–C5 (semuanya bertipe *benefit*), rumus utilitas linier SMART $u(x) = (x-1)/4$, threshold Kritis–Rendah, dan mengapa TOPSIS ditambahkan sebagai pembanding berbasis jarak Euclidean ($C_i = D^-/(D^++D^-)$). Sebutkan bahwa sistem menampilkan korelasi Spearman $\rho$, pergeseran peringkat $\Delta$, dan akordeon perhitungan 5 tahap. Tekankan bahwa **SAW, WP, dan AHP sengaja belum diimplementasikan** agar fokus dan mendalam pada dua metode.
4. **Peran Gemini AI & Keamanan (45 detik)**: Jelaskan pemisahan tegas antara SPK (matematis deterministik) dan AI (analisis strategis & pemecahan subtugas via `@google/genai` Interactions API model `gemini-3.5-flash-lite`, `store: false`, `GEMINI_API_KEY` server-side).
5. **Integrasi SIMAK, Keterbatasan Jujur, & Penutup (60 detik)**: Jelaskan modul SIMAK Opsi C (read-only, tanpa menyimpan password/cookie, multi `referenceLinks` terpisah dari pengumpulan mahasiswa). Sampaikan secara jujur keterbatasan saat ini (bobot kustom SPK belum persisten di Firestore, login otomatis SIMAK belum teruji *live* dengan akun kampus asli, belum ada *rate limiting* & *automated test suite*). Tutup dengan rencana pengembangan ke depan.

---

## 4. Naskah Demo Teknis (Urutan Klik Aman Saat Presentasi)

1. **Layar Login (`LoginPage.tsx`)**: Tunjukkan opsi **Lanjutkan dengan Google**, form **Email/Password**, mode **Daftar**, dan **Lupa kata sandi?**. Tekankan ini autentikasi sungguhan (bukan akun demo).
2. **Dashboard (`DashboardPage.tsx`)**: Jelaskan *CircularProgress*, 6 KPI beranimasi, grafik mingguan/bulanan berbasis waktu aktual **WIB (`Asia/Jakarta`)**, donut status/SMART, tren skor, dan beban kerja per mata kuliah.
3. **Mata Kuliah (`CoursesPage.tsx`)**: Tunjukkan kartu mata kuliah dengan kode warna, jumlah SKS, progres tugas, dan klik **Lihat Tugas →** untuk memfilter otomatis.
4. **Tugas & Penilaian SMART (`TasksSmartPage.tsx` & `TaskModal.tsx`)**:
   - Klik **Tambah Tugas** → isi metadata → klik **Saran Skor Otomatis** → ubah skor `C1–C5` dan tunjukkan skor SMART berubah *real-time*.
   - Tambahkan **2 link referensi** (contoh: `TEMPLATE` & `DATASET`) untuk mendemonstrasikan fitur *multiple `referenceLinks`*.
   - Simpan → klik baris tugas → tunjukkan panel **Detail Tugas** (breakdown C1–C5, badge TOPSIS, **Link Referensi** terpisah dari **Pengumpulan Mahasiswa**).
5. **Perbandingan SPK (`SpkComparisonPage.tsx`)**:
   - Tunjukkan dua kartu metode (**SMART** Utama & **TOPSIS** Pembanding).
   - Geser salah satu slider bobot → tunjukkan grafik Bar, Spearman $\rho$, dan kolom $\Delta$ berubah instan → klik **Normalisasi**.
   - Buka akordeon **5 tahap matematis** untuk membuktikan perhitungan bisa diaudit dosen.
   - Klik **Simpan Snapshot** untuk menunjukkan tersimpan ke riwayat Firestore.
6. **Asisten AI (`AiAssistantPage.tsx`)**:
   - Tunjukkan badge status model `Gemini Flash Lite • Aktif` (dari `/api/ai/status` yang terproteksi token).
   - Klik **Analisis Prioritas Sekarang** (atau tunjukkan hasil tersimpan) → tunjukkan *risk alerts* & urutan eksekusi.
   - Pilih 1 tugas → klik **Buat Breakdown Subtugas** → centang 1 subtugas untuk menunjukkan progres tersimpan ke subkoleksi Firestore.
7. **Sinkronisasi SIMAK (`CampusSyncPage.tsx`)**:
   - Klik **Cek Konektivitas** → jelaskan deteksi Cloudflare.
   - Buka tab **JSON Importer** → jelaskan alur *fallback* aman untuk pengguna Google SSO atau saat Cloudflare memblokir server.
8. **Pengaturan & Logout (`SettingsModal.tsx` & `AppShell.tsx`)**: Tunjukkan edit profil, zona bahaya data akun, lalu klik **Keluar**.

---

## 5. Bank 42 Pertanyaan & Jawaban Dosen

> Setiap pertanyaan memiliki 3 bagian: **(1) Jawaban Akurat (Berbasis Kode)**, **(2) Jawaban Lisan Sederhana**, dan **(3) Penjelasan Teknis Mendalam**.

### A. Konsep Umum, Latar Belakang, & Tujuan

**Q1. Apa perbedaan utama TaskWise AI dengan aplikasi to-do list biasa seperti Google Tasks atau Notion?**
- **Akurat**: TaskWise AI menggabungkan manajemen tugas akademik dengan mesin perhitungan SPK deterministik (`SMART` + `TOPSIS`), analitik beban kerja berbasis WIB, dan Gemini AI untuk analisis risiko serta pemecahan subtugas terukur.
- **Lisan sederhana**: To-do list biasa hanya mencatat tugas, sedangkan TaskWise AI membantu menghitung **mana yang harus dikerjakan dulu secara matematis** lalu memecah tugas besar menjadi langkah kecil dengan AI.
- **Teknis**: Kode menghitung skor dari 5 atribut terstruktur (`scores.C1`–`C5`) di `src/utils/smart.ts` dan `src/utils/spkEngine.ts`, bukan sekadar tag teks prioritas bebas.

**Q2. Mengapa masalah penentuan prioritas tugas ini penting diselesaikan untuk mahasiswa?**
- **Akurat**: Mahasiswa mengerjakan banyak tugas paralel dengan deadline, bobot nilai, dan ketergantungan kelompok yang berbeda; keputusan subjektif rentan menimbulkan penumpukan deadline kritis.
- **Lisan sederhana**: Tanpa bantuan hitungan yang objektif, mahasiswa sering mengerjakan tugas mudah dulu dan malah kehabisan waktu untuk proyek besar yang nilainya 30%.
- **Teknis**: `smart.ts` memberi bobot terbesar pada urgensi (`C1 = 35%`) dan bobot nilai (`C2 = 25%`) agar tugas paling krusial langsung naik ke peringkat teratas.

**Q3. Siapa target pengguna aplikasi ini dan apakah sudah bisa dipakai banyak mahasiswa sekaligus?**
- **Akurat**: Targetnya mahasiswa aktif (khususnya Indonesia/WIB). Secara arsitektur sudah *multi-user* dengan isolasi penuh `/users/{uid}/...` di Cloud Firestore.
- **Lisan sederhana**: Ya Pak/Bu, setiap mahasiswa yang mendaftar mendapat ruang kerja kosong sendiri dan datanya terpisah total dari mahasiswa lain.
- **Teknis**: Pembatasan dilakukan di dua lapis: filter query `where('ownerId', '==', uid)` di `src/utils/userStore.ts` dan verifikasi sisi server oleh `firestore.rules`.

**Q4. Mengapa kamu membatasi metode SPK hanya SMART dan TOPSIS? Kenapa tidak SAW, WP, atau AHP?**
- **Akurat**: Sesuai ruang lingkup proyek saat ini, hanya **SMART** (utama) dan **TOPSIS** (pembanding) yang diimplementasikan di `src/utils/spkEngine.ts`. Tidak ada SAW, WP, atau AHP di kode sumber.
- **Lisan sederhana**: Supaya kedua metode yang ada benar-benar matang, teruji, bisa diaudit langkah demi langkah, dan tidak sekadar menumpuk banyak rumus dangkal.
- **Teknis**: Arsitektur `spkEngine.ts` sudah modular (`SpkMethod`, `SPK_METHODS`), sehingga penambahan metode lain memungkinkan di pengembangan selanjutnya tanpa merombak engine lama.

---

### B. Technology Stack (Frontend & Backend)

**Q5. Mengapa menggunakan React dan TypeScript di sisi frontend?**
- **Akurat**: Aplikasi memakai `react` `^19.0.1` dengan `typescript` `^7.0.2` (di `package.json`) untuk membangun UI berbasis komponen dengan pengecekan tipe statis.
- **Lisan sederhana**: React membuat tampilan otomatis berubah saat data berubah, dan TypeScript mencegah bug salah ketik nama variabel saat aplikasi makin besar.
- **Teknis**: Kontrak tipe terpusat di `src/types.ts` memastikan data yang keluar dari Firestore, engine SPK, dan REST API selalu cocok dengan komponen UI.

**Q6. Apa fungsi Vite di proyek ini?**
- **Akurat**: `vite` `^8.3.0` menjadi *bundler* produksi (`vite build` → `dist/`) sekaligus *dev middleware* di dalam `server.ts`.
- **Lisan sederhana**: Vite seperti alat pengemas yang merapikan seluruh kode React dan TypeScript supaya cepat dijalankan browser.
- **Teknis**: `vite.config.ts` memasang `@vitejs/plugin-react`, `@tailwindcss/vite`, alias `@ -> ./src`, serta plugin kustom `copy-unbundled-src-assets`.

**Q7. Apakah aplikasi ini menggunakan React Router untuk berpindah halaman?**
- **Akurat**: Tidak. `react-router` tidak terinstal di `package.json`. Navigasi 6 halaman diatur menggunakan state `activePage: AppPage` di `src/App.tsx`.
- **Lisan sederhana**: Belum pakai React Router Pak/Bu, perpindahan menunya diatur langsung oleh variabel state di `App.tsx` karena halamannya ada di dalam satu layout dashboard.
- **Teknis**: Kekurangannya, URL browser tidak berubah per halaman (belum mendukung *deep linking* atau tombol Back browser antar tab), yang menjadi peluang peningkatan ke depan.

**Q8. Library apa yang dipakai untuk grafik dan ikon?**
- **Akurat**: Grafik memakai **Recharts** (`^3.11.3`). Ikon yang tampil di seluruh UI memakai **Google Material Symbols Outlined** (`index.html`). `lucide-react` (`^0.546.0`) terinstal di `package.json` tetapi tidak diimpor di file `src/` mana pun.
- **Lisan sederhana**: Grafiknya pakai Recharts, dan ikonnya pakai Material Symbols dari Google Fonts.
- **Teknis**: Recharts merender SVG interaktif (`BarChart`, `PieChart`, `AreaChart`, `LineChart`) dengan tooltip kustom (`StitchTooltip`, `SpkChartTooltip`).

**Q9. Apakah ada library animasi seperti Framer Motion?**
- **Akurat**: Tidak. Animasi memakai CSS `@keyframes` dan class `.tw-*` di `src/index.css` serta komponen ringan berbasis `requestAnimationFrame` di `src/components/MotionPrimitives.tsx`.
- **Lisan sederhana**: Tidak pakai library animasi berat, cukup CSS kustom supaya aplikasi ringan dan tetap menghormati pengaturan kurangi animasi di perangkat pengguna.
- **Teknis**: `src/index.css` menerapkan blok `@media (prefers-reduced-motion: reduce)` dan `MotionPrimitives.tsx` memeriksa `window.matchMedia('(prefers-reduced-motion: reduce)')`.

**Q10. Apa fungsi Express.js (`server.ts`) jika frontend sudah terhubung langsung ke Firebase?**
- **Akurat**: Express bertugas melindungi `GEMINI_API_KEY` di sisi server (`/api/ai/*`), memverifikasi Firebase ID Token dengan `firebase-admin`, dan menjadi *proxy* HTTPS *read-only* sementara ke SIMAK UNIKMA (`/api/sync/simak*`).
- **Lisan sederhana**: Firebase mengurus login dan simpan data, sedangkan Express jadi "penjaga keamanan" khusus untuk memanggil Gemini AI dan mengambil data dari SIMAK supaya kunci rahasia tidak bocor ke browser.
- **Teknis**: Express juga menyajikan `vite.middlewares` saat development dan `dist/` statis saat `NODE_ENV === 'production'`.

**Q11. Apakah proyek ini menggunakan backend Laravel?**
- **Akurat**: Tidak. Repositori ini sepenuhnya memakai **Node.js + Express (`server.ts`)**. Komentar di `src/utils/smart.ts` hanya menyebut referensi asal formula kriteria dari repositori PHP/Laravel lama (`visnuiii/Taskwise-AI_`).
- **Lisan sederhana**: Tidak Pak/Bu, backend aktif yang berjalan di sini adalah Express.js dengan TypeScript, bukan Laravel.
- **Teknis**: Perhitungan `calculateSmartBreakdown()` dan `runSmartEngine()` diporting penuh ke TypeScript dengan pembulatan dan threshold identik.

**Q12. Bagaimana frontend dan backend berkomunikasi?**
- **Akurat**: Menggunakan `fetch()` HTTP JSON ke endpoint *same-origin* `/api/*` dengan header `Authorization: Bearer <Firebase ID Token>`.
- **Lisan sederhana**: Frontend mengirim permintaan berisi data tugas sekaligus "kartu identitas" (token login), lalu Express mengecek token itu sebelum menjawab.
- **Teknis**: Token diperoleh via `auth.currentUser.getIdToken()` di `src/pages/AiAssistantPage.tsx`, `src/pages/CampusSyncPage.tsx`, dan `src/App.tsx`.

---

### C. Database & Manajemen Data

**Q13. Database apa yang digunakan: SQL atau NoSQL? Mengapa?**
- **Akurat**: **Cloud Firestore**, yaitu database **NoSQL** berbasis dokumen dan koleksi (*document-oriented*) milik Google Firebase.
- **Lisan sederhana**: Menggunakan NoSQL yaitu Cloud Firestore, karena strukturnya fleksibel untuk data bertingkat seperti tugas yang punya banyak subtugas dan banyak tautan referensi.
- **Teknis**: Data diisolasi langsung pada path `/users/{userId}/...`, cocok dengan model kepemilikan tunggal mahasiswa dan terintegrasi langsung dengan `firestore.rules`.

**Q14. Apa saja koleksi yang ada di Cloud Firestore?**
- **Akurat**: Terdapat 10 subkoleksi/dokumen di bawah `/users/{userId}`: dokumen profil `users/{userId}`, `settings`, `courses`, `tasks`, `tasks/{taskId}/subtasks`, `aiAnalyses`, `aiBreakdowns`, `aiHistory`, `smartEvaluations`, `topsisComparisons`, dan `syncLogs`.
- **Lisan sederhana**: Selain profil pengguna, ada tempat terpisah untuk pengaturan, mata kuliah, tugas, subtugas, hasil & riwayat AI, riwayat skor SMART, perbandingan TOPSIS, dan log sinkronisasi SIMAK.
- **Teknis**: Daftar lengkapnya didefinisikan di `firestore.rules` dan diakses lewat `src/utils/userStore.ts`.

**Q15. Apakah `localStorage` masih digunakan?**
- **Akurat**: Tidak untuk data aktif. `localStorage` hanya digunakan di `src/utils/userStore.ts` untuk membaca/menghapus arsip lama (`taskwise_ai_state_v2`) pada proses migrasi *opt-in*, dan menyimpan flag `taskwise_legacy_handled_${uid}`.
- **Lisan sederhana**: Data utama sudah pindah 100% ke Cloud Firestore. `localStorage` cuma dicek kalau di browser itu masih ada arsip versi lama yang mau dipindahkan.
- **Teknis**: Menghapus atau mengabaikan arsip lokal tidak memengaruhi data yang sudah tersimpan di cloud.

**Q16. Apa yang terjadi ketika pengguna baru mendaftar pertama kali?**
- **Akurat**: `ensureUserProfile()` hanya membuat dokumen profil dan `settings/preferences`. Data dummy di `src/data/seed.ts` **tidak dimasukkan otomatis**.
- **Lisan sederhana**: Pengguna baru selalu melihat dashboard yang bersih/kosong, tidak tercampur tugas contoh atau tugas milik akun lain.
- **Teknis**: Jika ada arsip browser lama dan flag migrasi belum aktif, barulah `MigrationModal` menawarkan pilihan *Impor* atau *Mulai Kosong*.

**Q17. Bagaimana jika pengguna menghapus sebuah mata kuliah, apakah tugas di dalamnya ikut terhapus?**
- **Akurat**: Tidak. `deleteCourseDoc()` hanya menghapus dokumen mata kuliah; tugas yang memiliki `courseCode` tersebut tetap ada di koleksi `tasks`.
- **Lisan sederhana**: Tugasnya belum otomatis ikut terhapus karena pada NoSQL tidak ada hapus berantai (*cascade*) otomatis seperti di SQL.
- **Teknis**: Ini salah satu keterbatasan konsistensi yang dapat ditingkatkan dengan transaksi/batch cleanup atau peringatan konfirmasi di UI.

**Q18. Bagaimana data disimpan jika pengguna logout lalu login kembali dari HP/laptop lain?**
- **Akurat**: Saat logout, state memori dibersihkan (`clearInMemoryWorkspace()`). Saat login dari perangkat lain, `loadUserWorkspace()` memuat seluruh koleksi milik `UID` dari Cloud Firestore.
- **Lisan sederhana**: Karena datanya disimpan di cloud berdasarkan akun, semua tugas langsung muncul kembali walau ganti perangkat.
- **Teknis**: Query dibatasi `limit(100)` untuk MK, `limit(200)` untuk tugas, `limit(50)` untuk subtugas/riwayat AI, dan `limit(30)` untuk snapshot/log.

**Q19. Apa maksud timestamp `Asia/Jakarta` (WIB) dan kenapa tidak mengarang tanggal `completedAt`?**
- **Akurat**: `src/utils/smart.ts` memformat seluruh tampilan dan `nowWibIso()` dengan offset `+07:00` (`Asia/Jakarta`). Pada `analytics.ts`, `countCompletedWithoutTimestamp()` menghitung tugas selesai tanpa `completedAt` dan **tidak memasukkannya** ke grafik mingguan/bulanan dengan tanggal palsu.
- **Lisan sederhana**: Supaya grafik produktivitas jujur sesuai waktu asli di Indonesia (WIB). Kalau data lama tidak punya tanggal selesai, sistem tidak mengarang tanggal supaya grafik tidak menipu.
- **Teknis**: Tugas SIMAK yang sudah berstatus `"Sudah Dikumpulkan"` tanpa timestamp pengumpulan juga sengaja diberi `completedAt: null` (`src/utils/simakSync.ts`).

**Q20. Apakah ada perbedaan antara `firebase-blueprint.json` dan `firestore.rules`?**
- **Akurat**: Ya, temuan audit menunjukkan `firebase-blueprint.json` belum diperbarui untuk menyertakan `syncLogs`, `referenceLinks`, `externalMeta`, dan enum `'topsis'` pada `defaultMethod`. Yang benar-benar ditegakkan di database adalah `firestore.rules`.
- **Lisan sederhana**: File dokumentasi skema awal sedikit tertinggal dibanding aturan keamanan terbaru yang sudah aktif dipakai.
- **Teknis**: Sinkronisasi ulang `firebase-blueprint.json` menjadi bagian dari rencana perapihan dokumentasi skema.

---

### D. Autentikasi, API, & Keamanan

**Q21. Bagaimana alur keamanan mencegah User B membaca atau mengubah tugas User A?**
- **Akurat**: Di `firestore.rules`, setiap rule di bawah `/users/{userId}` memanggil `isOwner(userId)` (`request.auth.uid == userId`) dan `isVerifiedOwner(userId)` untuk *write*, serta memeriksa `ownerId` pada dokumen.
- **Lisan sederhana**: Sebelum database memberi atau menyimpan data, satpam di server Firebase mengecek apakah kartu identitas (`UID`) pemilik loker sama persis dengan yang login.
- **Teknis**: `firestore.rules` juga menerapkan *global default-deny* di root, melarang `list` pada `/users`, dan mencegah perubahan `ownerId`/`createdAt` saat `update`.

**Q22. Apakah autentikasi di aplikasi ini asli atau simulasi?**
- **Akurat**: Asli menggunakan **Firebase Authentication** (Google OAuth popup, Email/Password, `sendEmailVerification`, dan `sendPasswordResetEmail`). Tidak ada login demo hardcoded.
- **Lisan sederhana**: Benar-benar asli Pak/Bu, pengguna bisa daftar dengan email sungguhan, dapat email verifikasi, reset password, dan login pakai akun Google.
- **Teknis**: `LoginPage.tsx` memetakan kode error Firebase (`auth/invalid-credential`, `auth/email-already-in-use`, `auth/too-many-requests`, dll.) ke pesan Bahasa Indonesia.

**Q23. Mengapa `GEMINI_API_KEY` tidak ditaruh langsung di React (`VITE_GEMINI_API_KEY`)?**
- **Akurat**: Variabel berawalan `VITE_` akan di-bundle ke JavaScript publik di browser sehingga bisa dicuri siapa saja. Karena itu `GEMINI_API_KEY` hanya dibaca di `server.ts`.
- **Lisan sederhana**: Kalau ditaruh di frontend, siapa pun bisa melihat kunci API lewat Inspect Element dan menghabiskan kuota kita. Jadi harus disimpan di server backend.
- **Teknis**: Frontend hanya memanggil endpoint proxy `/api/ai/*` yang wajib membawa Firebase ID Token.

**Q24. Bagaimana backend memverifikasi permintaan ke `/api/ai/*`?**
- **Akurat**: Middleware `requireFirebaseAuth` di `server.ts` memotong header `Authorization: Bearer <token>` lalu memanggil `getAuth(adminApp).verifyIdToken(token)`. Tanpa token valid, dikembalikan HTTP `401`.
- **Lisan sederhana**: Setiap kali frontend minta bantuan AI, server memindai token loginnya dulu. Kalau palsu atau tidak ada, langsung ditolak.
- **Teknis**: Catatan audit jujur: middleware ini memverifikasi validitas JWT, tetapi belum secara eksplisit memeriksa klaim `decoded.email_verified === true` seperti yang sudah dilakukan `firestore.rules`.

**Q25. Apakah sudah ada proteksi terhadap *shadow field injection* dan *ID poisoning*?**
- **Akurat**: Ya. `firestore.rules` memakai `keys().hasOnly(...)` saat `create`, `affectedKeys().hasOnly(...)` saat `update`, dan regex `isValidId()` (`^[a-zA-Z0-9_\-]+$`, panjang 1–128).
- **Lisan sederhana**: Database menolak kalau ada penyusup yang mencoba menyelipkan kolom rahasia seperti `isAdmin: true` atau ID dokumen aneh yang terlalu panjang.
- **Teknis**: Semua 12 skenario serangan dirinci pada `security_spec.md` dan `firestore.rules.test.ts` (*Dirty Dozen*).

**Q26. Apakah server Express sudah dilengkapi CORS dan *rate limiting*?**
- **Akurat**: Belum. Tidak ada package `cors` maupun `express-rate-limit` di `package.json` dan `server.ts`.
- **Lisan sederhana**: Saat ini belum pakai *rate limiting* khusus karena masih berjalan satu domain (*same-origin*) dan mengandalkan batas kuota dari Gemini API serta Firebase Auth.
- **Teknis**: Untuk produksi skala publik, disarankan menambahkan *rate limiter* per-UID pada `/api/ai/*` dan `/api/sync/simak` serta *security headers* (misalnya `helmet`).

**Q27. Apakah tautan referensi dari SIMAK aman dari serangan XSS (`javascript:`)?**
- **Akurat**: Ya. `sanitizeHttpUrl()` di `src/utils/simakSync.ts` hanya menerima URL dengan protokol `http:` atau `https:`, lalu memotong panjang maksimal 2000 karakter.
- **Lisan sederhana**: Setiap tautan diperiksa dulu harus berawalan `http://` atau `https://`, jadi kode berbahaya seperti `javascript:` otomatis ditolak.
- **Teknis**: Pemeriksaan dilakukan saat normalisasi payload SIMAK, saat membaca `getTaskReferenceLinks()`, saat menyimpan di `userStore.ts`, dan saat submit `TaskModal.tsx`.

---

### E. Matematika SPK: SMART, TOPSIS, & Perbandingan

**Q28. Apa itu metode SMART dan mengapa dipilih sebagai metode utama?**
- **Akurat**: *Simple Multi-Attribute Rating Technique* — menjumlahkan hasil kali bobot kriteria dengan utilitas linier $(x - 1) / 4$. Dipilih sebagai metode utama karena skornya absolut, stabil terhadap penambahan/penghapusan tugas lain, dan mudah ditelusuri per kriteria.
- **Lisan sederhana**: SMART itu cara memberi nilai 0–100 dari 5 faktor penting tugas. Kelebihannya, nilai satu tugas tidak berubah tiba-tiba cuma gara-gara kita menambah tugas lain.
- **Teknis**: Rumus dan threshold di `src/utils/smart.ts`: Kritis ($\ge 75$), Tinggi ($\ge 50$), Sedang ($\ge 25$), Rendah ($< 25$).

**Q29. Mengapa nilai utilitas SMART memakai rumus $(x - 1) / 4$?**
- **Akurat**: Karena skala penilaian `C1`–`C5` berada di rentang `[1, 5]`. Maka $(x - x_{\min}) / (x_{\max} - x_{\min}) = (x - 1) / (5 - 1) = (x - 1) / 4$, memetakan skor `1 → 0.00`, `2 → 0.25`, `3 → 0.50`, `4 → 0.75`, `5 → 1.00`.
- **Lisan sederhana**: Supaya nilai terendah (1) jadi 0% dan nilai tertinggi (5) jadi 100%, lalu baru dikalikan bobot masing-masing kriteria.
- **Teknis**: Jika nantinya ada kriteria bertipe `cost`, kode sudah mendukung cabang `(5 - raw) / 4`.

**Q30. Dari mana angka bobot default 35%, 25%, 15%, 15%, 10% berasal?**
- **Akurat**: Didefinisikan di `SMART_CRITERIA` (`src/utils/smart.ts`), `DEFAULT_SPK_WEIGHTS` (`src/utils/spkEngine.ts`), dan `SMART_CRITERIA_DATA` (`server.ts`) mengacu pada rancangan tugas akademik (`Deadline/Urgensi` paling besar 35%, `Bobot Nilai` 25%, `Kompleksitas` 15%, `Estimasi Waktu` 15%, `Dampak Tim` 10%).
- **Lisan sederhana**: Urgensi deadline dan bobot nilai diberi porsi terbesar (total 60%) karena dua hal itulah yang paling menentukan risiko telat dan nilai akhir kuliah.
- **Teknis**: Total bobot tepat `1.00` (100%). Di halaman `Perbandingan SPK`, bobot bisa digeser secara interaktif dan otomatis dinormalisasi jika totalnya tidak sama dengan 100%.

**Q31. Apakah perubahan bobot di halaman `Perbandingan SPK` tersimpan permanen ke database?**
- **Akurat**: Belum. Bobot `weights` di `SpkComparisonPage.tsx` masih berupa `useState` lokal; jika halaman di-refresh, kembali ke default `35/25/15/15/10`, dan halaman lain tetap memakai default.
- **Lisan sederhana**: Untuk simulasi langsung di halaman perbandingan sudah jalan, tapi penyimpanan bobot kustom ke Cloud Firestore belum diimplementasikan.
- **Teknis**: Menyimpan `weights` di dokumen `/users/{uid}/settings/preferences` dan memperbarui `firestore.rules` adalah peningkatan berikutnya yang paling mudah.

**Q32. Jelaskan langkah-langkah metode TOPSIS yang kamu implementasikan!**
- **Akurat**: Sesuai `runTopsisEngine()` di `src/utils/spkEngine.ts`: (1) Matriks keputusan $X$, (2) Normalisasi vektor $r_{ij} = x_{ij}/\sqrt{\sum x_{ij}^2}$, (3) Matriks terbobot $v_{ij} = w_j r_{ij}$, (4) Solusi ideal $A^+$ dan $A^-$, (5) Jarak Euclidean $D^+$ dan $D^-$, (6) Koefisien kedekatan $C_i = D^-/(D^+ + D^-)$ dan skor $C_i \times 100$.
- **Lisan sederhana**: TOPSIS mengukur seberapa dekat setiap tugas dengan "tugas paling mendesak ideal" ($A^+$) dan seberapa jauh dari "tugas paling santai" ($A^-$).
- **Teknis**: Semua 5 tahapan dapat diperluas langsung pada akordeon di `SpkComparisonPage.tsx` untuk audit perhitungan.

**Q33. Mengapa peringkat SMART dan TOPSIS bisa berbeda padahal bobot dan skornya sama?**
- **Akurat**: Karena SMART memakai normalisasi linier tetap terhadap skala `1–5`, sedangkan TOPSIS memakai normalisasi vektor relatif terhadap seluruh tugas aktif serta jarak Euclidean (kuadrat selisih) yang lebih peka terhadap nilai ekstrem.
- **Lisan sederhana**: SMART menilai setiap tugas terhadap standar tetap, sedangkan TOPSIS membandingkan antar tugas yang sedang ada — jadi jika ada satu nilai yang ekstrem jomplang, peringkatnya bisa sedikit bergeser.
- **Teknis**: Selisih posisi ditampilkan pada kolom `rankDelta = smartRank - topsisRank`.

**Q34. Apa fungsi korelasi Spearman ($\rho$) pada perbandingan SPK?**
- **Akurat**: `computeSpearmanCorrelation()` mengukur kekuatan keselarasan urutan peringkat antara SMART dan TOPSIS (dari `-1` sampai `+1`), lengkap dengan penanganan skor seri (*fractional average ranks*).
- **Lisan sederhana**: Angka Spearman itu seperti nilai "seberapa kompak" hasil urutan SMART dan TOPSIS. Kalau mendekati `1`, berarti kedua metode sangat sepakat.
- **Teknis**: Jika jumlah tugas $< 2$ atau varians salah satu metode `0` (semua skor sama), fungsi mengembalikan `null`.

**Q35. Apa yang terjadi jika hanya ada 1 tugas atau semua tugas punya skor identik pada TOPSIS?**
- **Akurat**: `runTopsisEngine()` menandai `degenerate: true` dan menampilkan pesan peringatan. Saat 1 tugas: $D^+=0, D^-=0, C_i=0$. Saat $\ge 2$ tugas dengan skor identik: $C_i=0.5000$ (`50.00`).
- **Lisan sederhana**: TOPSIS butuh minimal 2 tugas berbeda supaya bisa membandingkan mana yang paling ideal dan mana yang tidak; sistem sudah menangani kondisi itu tanpa crash atau error `NaN`.
- **Teknis**: Ini mencegah pembagian dengan nol (`0 / 0`) pada rumus $C_i = D^- / (D^+ + D^-)$.

---

### F. Gemini AI, Integrasi SIMAK, Pengujian, & Deployment

**Q36. Model Gemini apa dan SDK apa yang digunakan?**
- **Akurat**: Model **`gemini-3.5-flash-lite`** melalui SDK **`@google/genai` (`^2.4.0`)** memakai **Interactions API (`ai.interactions.create`)** di `server.ts`.
- **Lisan sederhana**: Pakai Gemini Flash Lite resmi dari Google lewat SDK terbaru `@google/genai`, karena responsnya cepat dan cocok untuk aplikasi akademik.
- **Teknis**: Menggunakan `store: false` dan `response_format` JSON schema agar hasil pasti terstruktur dan tidak disimpan oleh layanan interaksi.

**Q37. Mengapa AI tidak boleh menggantikan ranking SMART dan TOPSIS?**
- **Akurat**: AI bersifat probabilistik (non-deterministik) sehingga output dapat berubah-ubah antar pemanggilan, sedangkan SPK membutuhkan konsistensi matematis yang dapat diaudit.
- **Lisan sederhana**: AI bagus untuk menjelaskan dan memberi ide langkah kerja, tapi untuk angka dan ranking harus tetap pakai rumus matematika yang pasti.
- **Teknis**: `server.ts` mengirim nilai `smartScore` hasil hitungan aplikasi ke prompt Gemini agar AI menganalisis berdasarkan fakta matematis, bukan mengarang skor sendiri.

**Q38. Apakah integrasi SIMAK UNIKMA sudah 100% berjalan otomatis di produksi?**
- **Akurat**: **Belum dapat dipastikan/belum terverifikasi secara live dengan akun SIMAK aktif.** Endpoint proxy Express (`/api/sync/simak/check`, `/api/sync/simak`) dan **JSON Importer** sudah selesai diimplementasikan, tetapi akses otomatis berpotensi diblokir oleh proteksi Cloudflare pada server hosting.
- **Lisan sederhana**: Kode sinkronisasi otomatis dan proteksi keamanannya sudah jadi, tapi login langsung pakai akun kampus asli belum kami uji tuntas karena ada proteksi Cloudflare. Karena itu saya siapkan **JSON Importer** sebagai jalur cadangan yang aman.
- **Teknis**: Server tidak pernah menyimpan password maupun cookie sesi (`Map` lokal di RAM dikosongkan di blok `finally` + *best-effort* `auth/logout`).

**Q39. Bagaimana sistem menangani satu tugas SIMAK yang punya banyak link referensi (misal `TEMPLATE` & `DATASET`)?**
- **Akurat**: Disimpan sebagai array tak terbatas `referenceLinks: [{ label, url }]` di Firestore (dan `externalMeta.links`). Label asli dipertahankan, ikon otomatis dikenali dari tipe URL/label (`getReferenceLinkVisualMeta()`), dan dipisahkan dari data pengumpulan mahasiswa (`submissionUrl`, `submissionStatus`, `grade`).
- **Lisan sederhana**: Semua tautan referensi dari dosen bisa masuk tanpa batas dengan label aslinya, dan ditaruh di kotak terpisah dari tautan jawaban kita supaya tidak tertukar.
- **Teknis**: Saat sinkronisasi ulang, `mergeReferenceLinks()` mendeteksi tautan baru, perubahan label, dan perubahan URL, serta mempertahankan tautan lama yang tidak muncul di payload baru.

**Q40. Bagaimana cara kamu menguji aplikasi ini?**
- **Akurat**: Repo memiliki pemeriksaan tipe TypeScript (`npm run lint` → `tsc --noEmit`), build bundle (`npm run build` → `vite build`), ESLint security rules (`eslint.config.js`), serta spesifikasi tertulis 13 kasus uji keamanan di `firestore.rules.test.ts`. **Belum ada *automated test runner* (`vitest`/`jest`/`@firebase/rules-unit-testing`) di `package.json`.**
- **Lisan sederhana**: Saat ini pengujian dilakukan melalui build, pengecekan tipe TypeScript, pemeriksaan aturan keamanan Firestore, dan uji skenario fitur secara manual — belum memakai skrip unit test otomatis seperti Jest atau Vitest.
- **Teknis**: Mengintegrasikan Vitest untuk `smart.ts`/`spkEngine.ts`/`simakSync.ts` dan Firebase Emulator untuk menjalankan `DIRTY_DOZEN_RULE_TESTS` adalah langkah peningkatan kualitas berikutnya.

**Q41. Apa keterbatasan teknis utama dari aplikasi saat ini?**
- **Akurat**: (1) Bobot kustom SPK belum tersimpan di Firestore, (2) Login otomatis SIMAK belum teruji *live*, (3) Belum ada *rate limiting* & pengecekan `email_verified` di middleware Express, (4) Label `"Total SKS Semester 5"` di `CoursesPage.tsx` masih hardcoded, (5) `loadUserWorkspace()` memuat subtugas secara berurutan (pola N+1 read), dan (6) Belum ada *automated test runner*.
- **Lisan sederhana**: Aplikasi utamanya sudah berjalan baik, tapi masih ada beberapa PR teknis seperti menyimpan bobot kustom ke database, menguji langsung koneksi SIMAK, menambah *rate limiting*, dan membuat teks semester jadi dinamis.
- **Teknis**: Seluruh keterbatasan dicatat secara transparan pada Bagian 12 `TASKWISE_AI_COMPLETE_DOCUMENTATION.md`.

**Q42. Apa rencana pengembangan TaskWise AI ke depannya?**
- **Akurat**: Berdasarkan temuan audit kode sumber:
  1. Menyimpan bobot kriteria SPK kustom ke Firestore agar konsisten di semua halaman.
  2. Menambahkan `email_verified` check & *rate limiting* per-UID di `server.ts`.
  3. Memperbaiki label dinamis `user.semester` di `CoursesPage.tsx` dan menambahkan peringatan hapus mata kuliah yang masih memiliki tugas.
  4. Menyinkronkan `firebase-blueprint.json` dengan `firestore.rules` dan membangun skrip test otomatis (Vitest + Firebase Emulator).
  5. Menambahkan pengaturan target produktivitas mingguan opsional di halaman Pengaturan.
- **Lisan sederhana**: Fokus berikutnya adalah menyempurnakan kestabilan produksi: menyimpan bobot kustom, memperkuat keamanan API, menambah tes otomatis, dan memperbaiki beberapa detail kecil di tampilan.
- **Teknis**: Semua peningkatan tersebut dapat dilakukan secara bertahap tanpa mengganti arsitektur React + Express + Firebase yang sudah berjalan.
