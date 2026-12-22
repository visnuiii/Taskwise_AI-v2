# TaskWise AI — Dokumentasi Technology Stack Lengkap

> **Seluruh versi dan status teknologi di bawah ini diambil langsung dari `package.json`, file konfigurasi, dan hasil pemeriksaan impor aktual di kode sumber.**

---

## 1. Ringkasan Cepat (Status Teknologi)

| Teknologi | Versi (`package.json`) | Kategori | Status Aktual |
| --- | --- | --- | --- |
| **React & React DOM** | `^19.0.1` | Frontend | **Implemented & Actively Used** |
| **TypeScript** | `^7.0.2` (dev) | Bahasa / Type Check | **Implemented & Actively Used** |
| **Vite** | `^8.3.0` | Build Tool / Dev Server | **Implemented & Actively Used** |
| **Tailwind CSS** (`@tailwindcss/vite`) | `^4.3.3` | Styling & Design Tokens | **Implemented & Actively Used** |
| **Recharts** | `^3.11.3` | Visualisasi Data | **Implemented & Actively Used** |
| **Google Material Symbols Outlined** | CDN (`index.html`) | Ikon UI | **Implemented & Actively Used** |
| **CSS Animations (`@keyframes`)** | Native CSS (`src/index.css`) | Animasi & Micro-interaction | **Implemented & Actively Used** |
| **Node.js** | Runtime lingkungan | Runtime Backend | **Implemented & Actively Used** |
| **Express.js** | `^4.21.2` | Backend Framework | **Implemented & Actively Used** |
| **tsx** | `^4.21.0` (dev) | Eksekusi TS di Dev | **Implemented & Actively Used** |
| **dotenv** | `^17.2.3` | Environment Loader | **Implemented & Actively Used** |
| **Firebase Client SDK** | `^13.5.1` | Auth & Firestore Client | **Implemented & Actively Used** |
| **Firebase Admin SDK** | `^14.7.0` | Verifikasi Token Server | **Implemented & Actively Used** |
| **Cloud Firestore** | Managed Google Cloud | Database NoSQL | **Implemented & Actively Used** |
| **Firebase Authentication** | Managed Google Cloud | Autentikasi Pengguna | **Implemented & Actively Used** |
| **@google/genai** | `^2.4.0` | SDK Gemini AI | **Implemented & Actively Used** |
| **Gemini (`gemini-3.5-flash-lite`)** | Model API | Generative AI | **Implemented & Actively Used** |
| **localStorage** | Web Browser API | Penyimpanan Lokal | **Legacy Only** (baca/hapus arsip migrasi & flag UID) |
| **ESLint + `@firebase/eslint-plugin-security-rules`** | `^10.17.0` / `^0.0.2` | Linting Security Rules | **Implemented (Konfigurasi Ada)** |
| **lucide-react** | `^0.546.0` | Ikon React | **Installed, NOT Actively Used** (hanya di `optimizeDeps` Vite) |
| **autoprefixer** | `^10.4.21` (dev) | PostCSS Plugin | **Installed, NOT Actively Used** (Tailwind v4 via `@tailwindcss/vite`) |
| **esbuild** | `^0.25.0` (dev) | Bundler JS/TS | **Installed (dependency transitif/tooling)** |
| **React Router** | — | Routing SPA | **NOT Installed** (navigasi memakai state React) |
| **Framer Motion** | — | Library Animasi | **NOT Installed** (memakai CSS `@keyframes` & Web API) |
| **CORS / Express Rate Limit** | — | Keamanan HTTP | **NOT Installed** |
| **Vitest / Jest / Playwright / Rules Unit Testing** | — | Automated Testing | **NOT Installed** |
| **SAW / WP / AHP** | — | Metode SPK Lain | **Planned / Out of Scope (NOT Implemented)** |
| **Git / GitHub / CI-CD** | — | Version Control / Hosting | **Tidak Dapat Diverifikasi** (tidak ada `.git`/workflow di root) |

---

## 2. Pembahasan Detail Setiap Teknologi (Ramah Pemula)

### A. Lapisan Frontend

#### 1. React (`^19.0.1` + `react-dom`)
- **Definisi**: Library JavaScript untuk membangun antarmuka pengguna berbasis komponen yang dapat digunakan ulang.
- **Tujuan**: Membentuk seluruh tampilan interaktif (dashboard, tabel tugas, modal, grafik, dan asisten AI).
- **Mengapa digunakan**: Ekosistem besar, mendukung pembaruan tampilan otomatis (*reactive*) saat data berubah (misal: skor SMART berubah langsung saat tombol skor 1–5 diklik).
- **Lokasi di TaskWise AI**: `src/main.tsx`, `src/App.tsx`, `src/pages/*`, `src/components/*`.
- **Koneksi**: Menerima data dari `userStore.ts` (Firestore) dan `server.ts` (REST API), lalu menggambar tampilan memakai Tailwind CSS dan Recharts.
- **Analogi sederhana**: Seperti **balok LEGO** — satu halaman besar tersusun dari balok-balok kecil seperti tombol, kartu, modal, dan tabel.

#### 2. TypeScript (`^7.0.2`)
- **Definisi**: Pengembangan dari JavaScript yang menambahkan sistem tipe data statis.
- **Tujuan**: Menangkap kesalahan penulisan properti/data sebelum aplikasi dijalankan.
- **Mengapa digunakan**: Struktur data tugas, kriteria SMART, hasil TOPSIS, dan metadata SIMAK cukup kompleks sehingga butuh kontrak data yang jelas.
- **Lokasi di TaskWise AI**: `src/types.ts`, seluruh file `.ts` / `.tsx`, `server.ts`, dan `tsconfig.json`.
- **Koneksi**: Dijalankan saat pengecekan `npm run lint` (`tsc --noEmit`) dan ditranspilasi oleh Vite (`frontend`) / `tsx` (`backend dev`).
- **Analogi sederhana**: Seperti **cetakan label pada kotak barang** — kalau kotak bertuliskan "hanya angka", kamu langsung diperingatkan bila salah memasukkan teks.

#### 3. Vite (`^8.3.0` + `@vitejs/plugin-react`)
- **Definisi**: *Build tool* dan *development server* modern yang sangat cepat untuk aplikasi web.
- **Tujuan**: Mengemas seluruh kode TypeScript/React/CSS menjadi file statis optimal di folder `dist/` untuk produksi, sekaligus menyajikan frontend saat *development*.
- **Mengapa digunakan**: Startup cepat dan integrasi mulus dengan Express melalui `vite.middlewares`.
- **Lokasi di TaskWise AI**: `vite.config.ts`, `server.ts` (mode development).
- **Koneksi**: Bekerja bersama Tailwind CSS v4 plugin (`@tailwindcss/vite`) dan plugin salin aset (`copy-unbundled-src-assets`).
- **Analogi sederhana**: Seperti **dapur katering modern** yang menyiapkan bahan mentah (kode) menjadi paket siap saji (HTML/CSS/JS) untuk browser.

#### 4. Tailwind CSS v4 (`^4.3.3` + `@tailwindcss/vite`)
- **Definisi**: Framework CSS berbasis *utility classes* dan design token modern (`@theme`).
- **Tujuan**: Mengatur warna tema *Obsidian Precision*, tipografi, spasi, grid responsif, dan border gelap secara konsisten.
- **Mengapa digunakan**: Cepat dikembangkan, tanpa perlu menulis banyak file CSS terpisah, dan mendukung token warna kustom langsung di `src/index.css`.
- **Lokasi di TaskWise AI**: `src/index.css` (deklarasi `@import "tailwindcss";` dan blok `@theme`) serta atribut `className` di seluruh komponen.
- **Koneksi**: Diproses otomatis oleh plugin Vite `@tailwindcss/vite` saat build.
- **Analogi sederhana**: Seperti **lemari baju seragam yang sudah terlabel** — tinggal panggil `bg-surface` atau `text-crimson` tanpa menjahit ulang gaya tiap kali.

#### 5. Recharts (`^3.11.3`)
- **Definisi**: Library grafik berbasis komponen React yang dibangun di atas SVG/D3.
- **Tujuan**: Menampilkan visualisasi data interaktif di Dashboard dan Perbandingan SPK.
- **Mengapa digunakan**: Mudah diintegrasikan dengan React state dan mendukung *tooltip* kustom (`StitchTooltip`, `SpkChartTooltip`) serta animasi pertumbuhan grafik.
- **Lokasi di TaskWise AI**: `src/pages/DashboardPage.tsx` (`BarChart`, `PieChart`, `AreaChart`, `LineChart`) dan `src/pages/SpkComparisonPage.tsx` (`BarChart` perbandingan SMART vs TOPSIS).
- **Koneksi**: Menerima array data hasil agregasi dari `src/utils/analytics.ts` dan `src/utils/spkEngine.ts`.
- **Analogi sederhana**: Seperti **penerjemah tabel angka menjadi grafik warna-warni** agar mata kita langsung paham tren tanpa membaca puluhan baris angka.

#### 6. Google Material Symbols Outlined & Google Fonts (`index.html`)
- **Definisi**: Font ikon dan tipografi dari Google Fonts (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`).
- **Tujuan**: Menyajikan ikon konsisten serta membedakan hierarki judul, teks biasa, dan angka skor tabular.
- **Mengapa digunakan**: Ringan, tajam di segala resolusi, dan sesuai rancangan desain Stitch.
- **Lokasi di TaskWise AI**: Dimuat di `index.html`, dipakai di hampir semua komponen React melalui kelas `.material-symbols-outlined`.
- **Koneksi**: Bekerja berdampingan dengan kelas warna dan ukuran Tailwind CSS.
- **Analogi sederhana**: Seperti **set stempel simbol dan pilihan pulpen** (tebal untuk judul, rapi untuk isi, kotak rata untuk angka).

#### 7. Animasi CSS Kustom & `MotionPrimitives.tsx`
- **Definisi**: Animasi berbasis CSS `@keyframes` dan `requestAnimationFrame` tanpa library animasi berat.
- **Tujuan**: Memberi umpan balik visual halus saat pindah halaman, membuka modal, memunculkan toast, menampilkan teks AI progresif, dan menghitung naik angka KPI.
- **Mengapa digunakan**: Performa ringan dan mendukung aksesibilitas `prefers-reduced-motion`.
- **Lokasi di TaskWise AI**: `src/index.css` (kelas `.tw-*`) dan `src/components/MotionPrimitives.tsx` (`AnimatedCounter`, `CircularProgress`, `ProgressiveText`, `useAnimatedMount`).
- **Koneksi**: Dipicu oleh perubahan state React.
- **Analogi sederhana**: Seperti **engsel pintu peredam halus** — pintu tidak membanting saat dibuka atau ditutup.

#### 8. `lucide-react` (`^0.546.0`) — *Terinstal Tapi Tidak Digunakan*
- **Status jujur**: Tercantum di `package.json` dan `vite.config.ts` (`optimizeDeps`), namun hasil pemeriksaan seluruh file di `src/` menunjukkan **tidak ada satu pun impor dari `lucide-react`**. Semua ikon aplikasi menggunakan `Material Symbols Outlined`.

---

### B. Lapisan Backend

#### 9. Node.js & Express.js (`^4.21.2`)
- **Definisi**: Node.js adalah lingkungan eksekusi JavaScript/TypeScript di server; Express.js adalah framework web ringan untuk membuat REST API dan middleware.
- **Tujuan**: Menyediakan endpoint API aman untuk Gemini AI, proxy sementara SIMAK UNIKMA, serta menyajikan aplikasi React.
- **Mengapa digunakan**: Sederhana, cepat, dan memungkinkan frontend dan backend hidup dalam satu layanan (*single-service*).
- **Lokasi di TaskWise AI**: `server.ts`.
- **Koneksi**: Memakai `dotenv` untuk memuat variabel lingkungan, `firebase-admin` untuk memverifikasi token JWT, `@google/genai` untuk menghubungi Gemini, dan `fetch` bawaan Node untuk menghubungi SIMAK UNIKMA.
- **Analogi sederhana**: Seperti **resepsionis kantor yang aman** — sebelum tamu (browser) boleh mengakses brankas (API key Gemini / data luar), resepsionis mengecek kartu identitas (ID Token) terlebih dahulu.

#### 10. `dotenv` (`^17.2.3`) & `tsx` (`^4.21.0`)
- **Definisi**: `dotenv` memuat variabel lingkungan dari file `.env` ke `process.env`; `tsx` menjalankan file TypeScript langsung di Node.js saat development.
- **Tujuan**: Mempermudah pengembangan lokal dan menjaga rahasia di luar kode sumber.
- **Lokasi di TaskWise AI**: `import "dotenv/config"` di baris 1 `server.ts`; skrip `"dev": "tsx server.ts"` di `package.json`.
- **Analogi sederhana**: `dotenv` seperti **loker rahasia karyawan** yang dibuka saat server mulai kerja; `tsx` seperti **penerjemah instan** agar Node.js langsung paham bahasa TypeScript saat ngoding.

---

### C. Database, Autentikasi, & Penyimpanan

#### 11. Firebase Authentication (`firebase` `^13.5.1`)
- **Definisi**: Layanan manajemen identitas terkelola dari Google.
- **Tujuan**: Registrasi, login Email/Password, login Google OAuth popup, verifikasi email, dan reset kata sandi.
- **Mengapa digunakan**: Mengurangi risiko keamanan karena pengacakan password (*hashing*), pengelolaan sesi, dan OAuth ditangani layanan standar industri.
- **Lokasi di TaskWise AI**: `src/firebase.ts`, `src/pages/LoginPage.tsx`, `src/App.tsx`.
- **Koneksi**: Mengirim ID Token JWT ke Firestore Security Rules dan ke `firebase-admin` di `server.ts`.
- **Analogi sederhana**: Seperti **pos satpam kampus dengan kartu KTM digital** — setiap mahasiswa punya ID unik (`UID`) yang tidak bisa dipalsukan.

#### 12. Cloud Firestore (`firebase` `^13.5.1`)
- **Definisi**: Database awan NoSQL berbasis dokumen & koleksi.
- **Tujuan**: Menyimpan seluruh data permanen setiap pengguna secara terpisah per `UID` dan tersinkronisasi lintas perangkat.
- **Mengapa digunakan**: Mendukung data bersarang (tugas → subtugas), memiliki `firestore.rules` berbasis `UID`, dan tidak perlu setup server SQL manual.
- **Lokasi di TaskWise AI**: `src/firebase.ts`, `src/utils/userStore.ts`, `firestore.rules`.
- **Koneksi**: Diinisialisasi memakai `firebase-applet-config.json` dan dilindungi `firestore.rules`.
- **Analogi sederhana**: Seperti **lemari arsip digital ber-loker pribadi** — setiap mahasiswa punya loker sendiri (`/users/{uid}`) yang kuncinya hanya cocok dengan kartu KTM miliknya.

#### 13. Firebase Admin SDK (`firebase-admin` `^14.7.0`)
- **Definisi**: SDK khusus sisi server dengan hak istimewa untuk layanan Firebase.
- **Tujuan**: Memverifikasi keaslian **Firebase ID Token** yang dikirim frontend pada header `Authorization: Bearer <token>`.
- **Lokasi di TaskWise AI**: `server.ts` (`getAuth(adminApp).verifyIdToken(token)` di middleware `requireFirebaseAuth`).
- **Koneksi**: Menghubungkan keamanan Firebase Auth dengan endpoint Express `/api/ai/*` dan `/api/sync/simak*`.
- **Analogi sederhana**: Seperti **alat pemindai keaslian KTM** di meja resepsionis server.

#### 14. `localStorage` (Web Browser API) — *Hanya Legacy & Flag*
- **Definisi**: Penyimpanan *key-value* kecil di dalam browser pengguna.
- **Tujuan aktual saat ini**: **Tidak menyimpan data aktif.** Hanya membaca atau menghapus arsip versi lama (`taskwise_ai_state_v2`) untuk migrasi *opt-in*, serta menyimpan penanda apakah popup migrasi sudah ditangani per UID (`taskwise_legacy_handled_${uid}`).
- **Lokasi di TaskWise AI**: `src/utils/userStore.ts`.
- **Analogi sederhana**: Seperti **kardus barang pindahan lama** di sudut rumah — hanya dicek sekali apakah mau dipindahkan ke lemari cloud baru atau dibuang.

---

### D. Artificial Intelligence

#### 15. Google Gemini API (`@google/genai` `^2.4.0`) — Model `gemini-3.5-flash-lite`
- **Definisi**: Model *Generative AI* (LLM) dari Google yang diakses melalui SDK resmi `@google/genai` menggunakan **Interactions API (`ai.interactions.create`)**.
- **Tujuan**: Memberikan analisis prioritas strategis berbasis hasil SMART dan memecah tugas kompleks menjadi checklist subtugas terukur.
- **Mengapa digunakan**: Cepat, ekonomis (*Flash Lite*), mendukung Bahasa Indonesia natural, dan mendukung *structured JSON output* sesuai skema.
- **Lokasi di TaskWise AI**: `server.ts` (`/api/ai/priority-analysis`, `/api/ai/breakdown`), dipanggil dari `src/pages/AiAssistantPage.tsx`.
- **Koneksi**: Membutuhkan `GEMINI_API_KEY` di environment server; dilindungi token Firebase.
- **Analogi sederhana**: Seperti **tutor senior yang cerdas** — dia membaca daftar nilai SMART buatanmu, lalu memberi saran urutan belajar dan rencana langkah kerja yang masuk akal.

---

### E. Linting, Konfigurasi, & Deployment

#### 16. ESLint + `@firebase/eslint-plugin-security-rules`
- **Definisi**: Alat pemeriksa kode statis dan aturan keamanan Firestore.
- **Tujuan**: Memastikan file `firestore.rules` tidak melanggar pola keamanan dasar.
- **Lokasi di TaskWise AI**: `eslint.config.js`.
- **Catatan**: Skrip `npm run lint` di `package.json` saat ini menjalankan `tsc --noEmit` (bukan `eslint`).

#### 17. Environment Variables & Hosting
- **Variabel terdokumentasi (`.env.example`)**: `GEMINI_API_KEY` dan `APP_URL`. (Variabel opsional yang dibaca di `server.ts`: `PORT`, `NODE_ENV`, `FIREBASE_PROJECT_ID`, `GOOGLE_CLOUD_PROJECT`).
- **Platform Hosting**: Dikonfigurasi untuk berjalan pada platform **Google AI Studio Build / Cloud Run** (port `3000`, `0.0.0.0`). Status *remote repository* Git/GitHub dan CI/CD **tidak dapat diverifikasi** dari isi workspace.

---

## 3. Diagram Integrasi Antar Teknologi

```mermaid
flowchart LR
    subgraph Client ["Browser (Frontend)"]
        UI["React 19 + TS<br/>Tailwind v4 + CSS Motion"]
        Charts["Recharts 3"]
        Engines["SMART & TOPSIS Engine<br/>(smart.ts / spkEngine.ts)"]
        Legacy["localStorage<br/>(Arsip Lama Saja)"]
    end

    subgraph Server ["Node.js + Express (server.ts)"]
        AuthMW["requireFirebaseAuth<br/>(firebase-admin)"]
        AIRoutes["/api/ai/*"]
        SyncRoutes["/api/sync/simak*"]
        Static["Vite Dev Middleware /<br/>Static dist/"]
    end

    subgraph Cloud ["Google Cloud / Firebase"]
        FBAuth["Firebase Auth"]
        DB["Cloud Firestore<br/>(+ firestore.rules)"]
        Gemini["Gemini 3.5 Flash Lite<br/>(@google/genai)"]
    end

    subgraph Campus ["Eksternal"]
        Simak["SIMAK UNIKMA<br/>(Read-Only HTTPS)"]
    end

    UI --> Charts
    UI --> Engines
    UI <--> Legacy
    UI <-->|"Firebase Client SDK"| FBAuth
    UI <-->|"CRUD per UID"| DB
    UI -->|"Bearer ID Token"| AuthMW
    UI --> Static
    AuthMW --> AIRoutes
    AuthMW --> SyncRoutes
    AuthMW -.->|"verifyIdToken()"| FBAuth
    AIRoutes <-->|"GEMINI_API_KEY"| Gemini
    SyncRoutes <-->|"Cookie RAM sementara"| Simak
```

---

## 4. Ringkasan Tanya Cepat: "Mengapa Tidak Memakai Teknologi X?"
- **Mengapa tidak pakai React Router?** Karena TaskWise AI hanya memiliki 6 tampilan utama dalam satu shell dashboard (`activePage` state di `src/App.tsx`). State routing cukup sederhana dan menghindari kompleksitas *nested routing*, meski kekurangan utamanya adalah URL browser tidak berubah per halaman (belum mendukung *deep link* `/spk` atau tombol *Back* browser per tab).
- **Mengapa tidak pakai Laravel / MySQL (SQL)?** Repositori aktual ini dibangun menggunakan ekosistem **TypeScript + React + Express + Firebase (NoSQL)**. (Catatan: komentar di `src/utils/smart.ts` dan `src/data/seed.ts` menyebut referensi formula dari proyek sebelumnya `visnuiii/Taskwise-AI_` PHP/Laravel, namun **tidak ada backend Laravel yang berjalan di workspace ini**.)
- **Mengapa tidak pakai Framer Motion?** Aplikasi memakai CSS motion tokens (`@keyframes` di `src/index.css`) dan helper kecil di `MotionPrimitives.tsx` sehingga *bundle size* jauh lebih ringan dan patuh pada `prefers-reduced-motion`.
