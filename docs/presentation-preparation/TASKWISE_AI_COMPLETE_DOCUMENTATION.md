# TaskWise AI — Dokumentasi Teknis Lengkap

> **Dokumen ini disusun berdasarkan audit langsung terhadap repositori dan kode sumber TaskWise AI yang ada saat ini.**  
> Tidak ada fitur, endpoint, tabel, maupun teknologi yang diasumsikan atau dikarang. Semua informasi rahasia (API key, password, token, dan nilai kredensial) **tidak dicantumkan** di dalam dokumen ini.

---

## Daftar Isi

1. [Gambaran Umum Proyek (Project Overview)](#1-gambaran-umum-proyek)
2. [Arsitektur Sistem & Aliran Data](#2-arsitektur-sistem--aliran-data)
3. [Database & Manajemen Data](#3-database--manajemen-data)
4. [Autentikasi & Keamanan](#4-autentikasi--keamanan)
5. [Integrasi Gemini AI](#5-integrasi-gemini-ai)
6. [Fitur Aplikasi Lengkap](#6-fitur-aplikasi-lengkap)
7. [Struktur Kode Sumber](#7-struktur-kode-sumber)
8. [Perjalanan Pengguna (Complete User Journey)](#8-perjalanan-pengguna-complete-user-journey)
9. [UI/UX & Sistem Desain (Obsidian Precision)](#9-uiux--sistem-desain-obsidian-precision)
10. [Detail Endpoint API & Aliran Data](#10-detail-endpoint-api--aliran-data)
11. [Pengujian, Build, & Deployment](#11-pengujian-build--deployment)
12. [Evaluasi Teknis Jujur (Status & Keterbatasan)](#12-evaluasi-teknis-jujur-status--keterbatasan)

---

## 1. Gambaran Umum Proyek

### 1.1 Deskripsi Akademik Formal
**TaskWise AI** adalah aplikasi web berbasis *Single Page Application* (SPA) dengan dukungan *backend* Node.js/Express yang dirancang untuk membantu mahasiswa mengelola tugas akademik secara terstruktur sekaligus menentukan prioritas pengerjaan secara objektif. Sistem ini mengintegrasikan **Sistem Pendukung Keputusan (SPK)** multi-kriteria dengan metode **SMART** (*Simple Multi-Attribute Rating Technique*) sebagai metode utama dan **TOPSIS** (*Technique for Order Preference by Similarity to Ideal Solution*) sebagai metode pembanding, penyimpanan awan terisolasi per pengguna menggunakan **Firebase Authentication** dan **Cloud Firestore**, serta asisten berbasis *Generative AI* (**Google Gemini API**) untuk analisis strategis dan pemecahan tugas (*task breakdown*) menjadi subtugas terukur.

### 1.2 Penjelasan Sederhana (Mudah Dipahami)
Bayangkan kamu seorang mahasiswa dengan banyak tugas dari berbagai mata kuliah, semua punya deadline dan bobot nilai berbeda. Aplikasi catatan biasa hanya mencatat daftar tugas—tidak memberi tahu **tugas mana yang paling mendesak untuk dikerjakan dulu**. TaskWise AI bekerja seperti **asisten akademik pribadi**: kamu memasukkan tugas (atau mengimpor dari SIMAK), lalu sistem menghitung skor prioritas secara matematis yang adil, membandingkannya dengan metode kedua agar lebih yakin, dan menggunakan AI untuk memecah tugas besar menjadi langkah-langkah kecil yang mudah diikuti.

### 1.3 Latar Belakang & Permasalahan yang Diselesaikan
1. **Kesulitan menentukan prioritas objektif**: Mahasiswa sering mengerjakan tugas yang "terlihat mudah" atau "paling diingat", bukan yang paling mendesak dan berbobot tinggi.
2. **Beban tugas tersebar**: Informasi deadline, bobot nilai, link referensi dosen, dan status pengumpulan sering tercecer di portal kampus, chat grup, atau catatan lokal.
3. **Prokrastinasi akibat tugas besar**: Tugas proyek atau laporan akhir terasa berat karena belum dipecah menjadi langkah kerja kecil (*actionable subtasks*).
4. **Keterbatasan privasi penyimpanan browser lokal**: Aplikasi prototipe awal berbasis `localStorage` menyimpan data di satu browser tanpa isolasi akun yang aman; pembaruan ke Firebase Auth + Cloud Firestore menyelesaikan masalah isolasi multi-pengguna.

### 1.4 Target Pengguna
- **Mahasiswa aktif perguruan tinggi** (khususnya konteks akademik Indonesia dengan zona waktu `Asia/Jakarta` / WIB).
- Mahasiswa yang mengambil banyak mata kuliah secara paralel, memiliki tugas individu maupun kelompok, serta membutuhkan alat bantu keputusan yang transparan.

### 1.5 Tujuan Proyek
1. Menyediakan manajemen mata kuliah dan tugas berbasis akun pribadi yang aman dan terisolasi per `UID`.
2. Menyediakan perhitungan prioritas tugas yang deterministik, transparan, dan dapat diaudit menggunakan **SMART** (utama) dan **TOPSIS** (pembanding).
3. Memanfaatkan **Gemini AI** melalui *backend* yang aman untuk menghasilkan analisis risiko deadline dan pemecahan subtugas terstruktur.
4. Menyediakan fondasi sinkronisasi *read-only* portal akademik **SIMAK UNIKMA** (dengan *fallback* JSON Importer) tanpa menyimpan kredensial mahasiswa.

### 1.6 Fitur Utama
- Autentikasi multi-pengguna (Google Sign-In, Email/Password, Verifikasi Email, Reset Password).
- Isolasi data per akun (`UID`) menggunakan Cloud Firestore dan *Firestore Security Rules*.
- Dashboard analitik interaktif (Recharts) berbasis data aktual & timestamp `Asia/Jakarta` (WIB).
- Manajemen Tugas & Penilaian SMART (CRUD, filter, pencarian, pengurutan, *inspector detail*, tautan referensi tak terbatas terpisah dari tautan pengumpulan).
- Manajemen Mata Kuliah (CRUD, kode warna aksen, ringkasan SKS & progres tugas).
- Perbandingan SPK Modular (**SMART** vs **TOPSIS**) dengan korelasi Spearman $\rho$, pergeseran peringkat $\Delta$, bobot kriteria interaktif sementara, dan akordeon langkah perhitungan 5 tahap.
- Asisten AI Gemini (Analisis Prioritas SMART & Breakdown Subtugas + checklist interaktif + riwayat konsultasi).
- Integrasi SIMAK UNIKMA (probe konektivitas, *automatic sync* HTTPS *ephemeral* *read-only*, JSON Importer *fallback*, deteksi perubahan non-destruktif, multi `referenceLinks`).
- Migrasi opsional (*opt-in*) dari arsip `localStorage` lama (`taskwise_ai_state_v2`).

### 1.7 Keunggulan Dibanding Aplikasi To-Do List Biasa
| Aspek | To-Do List Biasa | TaskWise AI |
| --- | --- | --- |
| Penentuan Prioritas | Manual (Low/Med/High subjektif) | Matematis (**SMART** + pembanding **TOPSIS**) berbasis 5 kriteria |
| Transparansi Nilai | Tidak ada rumus | Skor 0–100 + rincian utilitas, ideal solution $A^+/A^-$, dan korelasi Spearman $\rho$ |
| Pemecahan Tugas | Pengguna menulis sendiri | **Gemini AI** membuat 4–6 subtugas terukur lengkap dengan estimasi menit |
| Konteks Akademik | Generik | Mata kuliah, SKS, bobot nilai %, tugas tim, waktu WIB, multi-link referensi vs pengumpulan |
| Privasi Multi-Akun | Bervariasi | Isolasi ketat `/users/{uid}/...` + verifikasi token di *backend* |

### 1.8 Peran SPK vs Peran AI (Penting Saat Presentasi!)
- **SPK (SMART & TOPSIS)** bertugas sebagai **mesin perhitungan matematis yang deterministik**: input angka yang sama selalu menghasilkan skor dan peringkat yang sama persis. Ini adalah **sumber otoritatif** (*single source of truth*) urutan prioritas.
- **Artificial Intelligence (Gemini)** bertugas sebagai **analis & pemberi saran kontekstual**: membaca hasil SMART beserta deadline/deskripsi tugas untuk memberi peringatan risiko, fokus mingguan, dan memecah tugas menjadi subtugas praktis. **Gemini tidak menggantikan rumus SMART maupun TOPSIS.**

---

## 2. Arsitektur Sistem & Aliran Data

TaskWise AI menggunakan arsitektur **Full-Stack Hybrid Single-Service** yang dijalankan oleh satu *entry point* Express (`server.ts`):
- Pada mode **development** (`NODE_ENV !== 'production'`), Express memasang middleware Vite (`vite.middlewares`) sehingga *frontend* React dan *backend* API berjalan di satu port (`3000`).
- Pada mode **production** (`NODE_ENV === 'production'`), Express melayani file statis hasil build Vite dari folder `dist/` sekaligus menangani rute `/api/*` dan *fallback* SPA ke `dist/index.html`.

### 2.1 Diagram Arsitektur (Mermaid)

```mermaid
flowchart TB
    User["Pengguna (Mahasiswa)"]
    Browser["Browser / Frontend<br/>React 19 + Vite + TypeScript<br/>Tailwind CSS v4 + Recharts"]
    LocalStore["localStorage (Hanya Legacy/Flag)<br/>taskwise_ai_state_v2<br/>taskwise_legacy_handled_{uid}"]
    Express["Backend Server (server.ts)<br/>Node.js + Express 4<br/>Middleware: requireFirebaseAuth"]
    FBAuth["Firebase Authentication<br/>Google Sign-In & Email/Password"]
    FBAdmin["Firebase Admin SDK<br/>verifyIdToken()"]
    Firestore["Cloud Firestore (NoSQL)<br/>/users/{uid}/... + firestore.rules"]
    Gemini["Google Gemini API<br/>@google/genai (Interactions API)<br/>Model: gemini-3.5-flash-lite"]
    Simak["Portal SIMAK UNIKMA<br/>simak.unikma.ac.id/api.php<br/>(HTTPS read-only, ephemeral)"]

    User --> Browser
    Browser <-->|"Read/Delete Legacy Archive"| LocalStore
    Browser <-->|"Sign-in / Register / Reset / ID Token"| FBAuth
    Browser <-->|"CRUD Terisolasi per UID (Client SDK)"| Firestore
    Browser -->|"HTTP JSON + Bearer ID Token<br/>/api/ai/* & /api/sync/simak*"| Express
    Express -->|"Verifikasi Token"| FBAdmin
    FBAdmin -.->|"Validasi JWT dari"| FBAuth
    Express -->|"Prompt + JSON Schema<br/>(GEMINI_API_KEY server-side)"| Gemini
    Express -->|"Ephemeral HTTPS GET/POST<br/>(Cookie di RAM lokal)"| Simak
    Gemini -->|"Structured JSON Response"| Express
    Simak -->|"Raw JSON Kelas & Tugas"| Express
    Express -->|"JSON Response"| Browser
```

### 2.2 Penjelasan Tanggung Jawab Tiap Lapisan
1. **Frontend (`src/`)**:
   - Menampilkan UI Obsidian Precision, mengelola state React terisolasi per `UID` di `src/App.tsx`.
   - Menjalankan perhitungan **SMART** (`src/utils/smart.ts`), **TOPSIS** (`src/utils/spkEngine.ts`), analitik dashboard WIB (`src/utils/analytics.ts`), dan normalisasi/diff sinkronisasi SIMAK (`src/utils/simakSync.ts`) langsung di sisi klien (*instant & zero latency*).
   - Berkomunikasi langsung dengan **Firebase Authentication** dan **Cloud Firestore** melalui Firebase Client SDK (`src/firebase.ts`, `src/utils/userStore.ts`).
   - Mengirim `Authorization: Bearer <Firebase ID Token>` ke *backend* Express untuk semua endpoint AI dan SIMAK.
2. **Backend (`server.ts`)**:
   - Melindungi seluruh endpoint `/api/ai/*` dan `/api/sync/simak*` menggunakan middleware `requireFirebaseAuth` yang memvalidasi token JWT lewat **Firebase Admin SDK**.
   - Menyimpan dan menggunakan `GEMINI_API_KEY` secara eksklusif di server (tidak pernah dikirim ke browser).
   - Berfungsi sebagai *proxy* sementara (*ephemeral*) untuk permintaan *read-only* ke SIMAK UNIKMA agar bebas masalah CORS browser dan agar kredensial tidak pernah disimpan.
3. **Database & Auth (Firebase)**:
   - **Firebase Auth** menangani kredensial pengguna (Google Sign-In, Email/Password, verifikasi email, reset kata sandi).
   - **Cloud Firestore** menyimpan seluruh data permanen dengan pembatasan akses ketat oleh `firestore.rules`.
4. **State Management**:
   - Aplikasi tidak memakai Redux/Zustand; seluruh state utama dikelola oleh *React Hooks* (`useState`, `useEffect`, `useCallback`, `useMemo`, `useRef`) di `src/App.tsx` dan diteruskan melalui *props* ke halaman dan komponen anak.
   - Saat pengguna *logout*, fungsi `clearInMemoryWorkspace()` langsung mengosongkan seluruh state memori agar tidak ada kebocoran data antar akun di perangkat yang sama.

---

## 3. Database & Manajemen Data

### 3.1 Jenis Database & Alasan Pemilihan
- **Database utama**: **Cloud Firestore** (Google Firebase).
- **Tipe**: **NoSQL (Document-Oriented Database)** — data disimpan dalam koleksi (*collections*) dan dokumen JSON (*documents*), serta mendukung *subcollections*.
- **Alasan penggunaan**:
  1. Terintegrasi langsung dengan **Firebase Authentication** sehingga aturan keamanan (`firestore.rules`) dapat memverifikasi pemilik dokumen (`request.auth.uid`) di sisi server Firebase.
  2. Cocok untuk data bersarang milik satu pengguna (profil → tugas → subtugas, tautan referensi dinamis berbentuk array objek).
  3. Mendukung akses lintas perangkat secara otomatis tanpa mengelola server SQL terpisah.
  4. Skema fleksibel memudahkan penyimpanan metadata eksternal opsional dari SIMAK (`externalMeta`, `referenceLinks`).

> **Catatan Konfigurasi**: Aplikasi menginisialisasi Firestore menggunakan `firebase-applet-config.json` dengan `firestoreDatabaseId` khusus yang telah diprovisioning. Nilai konfigurasi sensitif tidak disalin ke dokumentasi ini.

### 3.2 Struktur Koleksi Firestore (Berdasarkan `firestore.rules` & `src/utils/userStore.ts`)
Semua data berada di bawah akar `/users/{userId}` dengan prinsip *global default-deny* (`allow read, write: if false;` di luar path yang diizinkan).

| Path Firestore | Fungsi | Batas Query di `userStore.ts` | Status Aturan Update/Delete |
| --- | --- | --- | --- |
| `/users/{userId}` | Profil pengguna (`uid`, `name`, `email`, `initials`, `semester`, timestamps) | `getDoc` | Update terbatas; **delete dilarang** |
| `/users/{userId}/settings/{settingId}` | Preferensi akun (dokumen `preferences`: `defaultMethod`, `hasSeenMigrationPrompt`, `migratedLocalAt`) | `getDoc` | Update terbatas; **delete dilarang** |
| `/users/{userId}/courses/{courseId}` | Mata kuliah (`code`, `name`, `lecturer`, `sks`, warna, opsional `source`/`externalId`/`externalMeta`) | `limit(100)` | CRUD penuh (`isVerifiedOwner`) |
| `/users/{userId}/tasks/{taskId}` | Tugas + skor `C1`–`C5` + `referenceLinks` + opsional `externalMeta` SIMAK | `limit(200)` | CRUD penuh (`isVerifiedOwner`) |
| `/users/{userId}/tasks/{taskId}/subtasks/{subtaskId}` | Checklist subtugas AI per tugas (wajib parent task ada via `exists(...)`) | `limit(50)` | CRUD penuh (`isVerifiedOwner`) |
| `/users/{userId}/aiAnalyses/{analysisId}` | Hasil analisis prioritas Gemini AI | `limit(20)` | Create & delete; **update dilarang** (*immutable*) |
| `/users/{userId}/aiBreakdowns/{taskId}` | Ringkasan, estimasi jam, & tips breakdown AI per tugas | `limit(50)` | CRUD penuh (`isVerifiedOwner`) |
| `/users/{userId}/aiHistory/{entryId}` | Arsip riwayat konsultasi AI | `limit(50)` | Create & delete; **update dilarang** (*immutable*) |
| `/users/{userId}/smartEvaluations/{evaluationId}` | Snapshot rata-rata skor SMART saat mutasi tugas | `limit(30)` | Create & delete; **update dilarang** (*immutable*) |
| `/users/{userId}/topsisComparisons/{comparisonId}` | Snapshot perbandingan ranking SMART vs TOPSIS | `limit(30)` | Create & delete; **update dilarang** (*immutable*) |
| `/users/{userId}/syncLogs/{logId}` | Log riwayat sinkronisasi SIMAK (`auto_express` / `json_import`) | `limit(30)` | Create & delete; **update dilarang** (*immutable*) |

### 3.3 Contoh Struktur Dokumen (Disederhanakan)

**Profil Pengguna (`/users/{uid}`)**
```json
{
  "uid": "<firebase-uid>",
  "name": "Budi Santoso",
  "email": "budi@contoh.ac.id",
  "initials": "BS",
  "semester": "Semester 5",
  "createdAt": "ServerTimestamp",
  "updatedAt": "ServerTimestamp"
}
```

**Tugas (`/users/{uid}/tasks/{taskId}`)**
```json
{
  "ownerId": "<firebase-uid>",
  "title": "PROYEK AKHIR",
  "shortTitle": "PROYEK AKHIR",
  "description": "DRAFT PAPER SINTA",
  "courseCode": "IF501",
  "dueDate": "2027-01-23T08:56:00+07:00",
  "status": "Belum Mulai",
  "progress": 0,
  "estimatedHours": 8,
  "isTeamTask": true,
  "gradeWeightPercent": 30,
  "scores": { "C1": 1, "C2": 5, "C3": 5, "C4": 4, "C5": 5 },
  "createdAtIso": "2026-12-21T10:00:00+07:00",
  "completedAt": null,
  "source": "simak",
  "externalId": "simak_tugas_12345",
  "referenceLinks": [
    { "label": "TEMPLATE", "url": "https://contoh.ac.id/template.docx" },
    { "label": "DATASET", "url": "https://contoh.ac.id/dataset.csv" }
  ],
  "externalMeta": {
    "pertemuan": 16,
    "links": [
      { "label": "TEMPLATE", "url": "https://contoh.ac.id/template.docx" },
      { "label": "DATASET", "url": "https://contoh.ac.id/dataset.csv" }
    ],
    "submissionStatus": "Belum Dikerjakan",
    "submissionUrl": null,
    "submissionNote": null,
    "grade": null,
    "remoteHash": "a1b2c3d4",
    "syncedAt": "2026-12-21T10:00:00+07:00"
  }
}
```

### 3.4 Perbedaan `Cloud Firestore` vs `localStorage` di Proyek Ini
| Aspek | Cloud Firestore (Aktif) | `localStorage` (Legacy & Penanda) |
| --- | --- | --- |
| Status | **Penyimpanan utama seluruh data akun** | **Tidak dipakai untuk data aktif** |
| Key / Path | `/users/{uid}/...` | `taskwise_ai_state_v2` (arsip lama) & `taskwise_legacy_handled_{uid}` |
| Lintas Perangkat | **Ya** (tersinkronisasi ke cloud) | Tidak (hanya di satu browser) |
| Isolasi Akun | **Ya** (dijaga Security Rules & `UID`) | Tidak (semua akun di browser yang sama bisa membaca) |
| Peran Saat Ini | Menyimpan profil, mata kuliah, tugas, AI, SPK, log SIMAK | Hanya dibaca saat menawarkan migrasi *opt-in* (`MigrationModal`) & opsi hapus arsip lama di Pengaturan |

### 3.5 Perilaku Isolasi, Registrasi, Logout, & Lintas Perangkat
- **Isolasi Data**: Setiap query di `src/utils/userStore.ts` menambahkan `where('ownerId', '==', uid)` dan `firestore.rules` menolak akses apabila `request.auth.uid != userId` atau `ownerId != request.auth.uid`.
- **Pengguna Baru**: Saat pertama login (setelah verifikasi email bila memakai Email/Password), `ensureUserProfile()` hanya membuat dokumen profil dan dokumen `settings/preferences` (`defaultMethod: 'smart'`). **`INITIAL_TASKS` dan `INITIAL_COURSES` dari `src/data/seed.ts` TIDAK dimasukkan otomatis** — dashboard pengguna baru dimulai dalam keadaan kosong.
- **Logout**: `signOut(auth)` mengakhiri sesi Firebase dan `clearInMemoryWorkspace()` langsung mengosongkan seluruh state React.
- **Login Ulang & Lintas Perangkat**: Karena data berasal dari Cloud Firestore, login dengan akun yang sama dari perangkat lain akan memuat seluruh data milik `UID` tersebut.

### 3.6 Temuan Konsistensi & Duplikasi Data (Audit Jujur)
1. **Drift dokumentasi `firebase-blueprint.json` vs `firestore.rules`**:
   - `firebase-blueprint.json` masih mendefinisikan `defaultMethod` hanya `["smart"]`, serta belum memuat entitas `syncLogs`, field `referenceLinks`, `source`, `externalId`, dan `externalMeta`.
   - `firestore.rules` (yang benar-benar ditegakkan di server) sudah mendukung `['smart', 'topsis']`, `syncLogs`, `referenceLinks`, dan `externalMeta`.
2. **Duplikasi tautan referensi SIMAK pada tugas**:
   - Pada tugas hasil sinkronisasi SIMAK, array tautan disimpan di `task.referenceLinks` **dan** disalin ke `task.externalMeta.links` demi kompatibilitas. `handleSaveTask()` di `src/App.tsx` menjaga keduanya tetap sinkron saat tugas diedit.
3. **Relasi `courseCode` bersifat string (bukan *foreign key* ketat)**:
   - Jika mata kuliah dihapus melalui `deleteCourseDoc()`, tugas yang masih menggunakan `courseCode` tersebut **tidak otomatis terhapus** (NoSQL tidak melakukan *cascade delete* otomatis).
4. **Bobot kriteria kustom belum tersimpan di database**:
   - Perubahan bobot C1–C5 pada halaman `Perbandingan SPK` hanya hidup di state memori komponen (`SpkComparisonPage.tsx`). Jika halaman di-*refresh*, bobot kembali ke default (`35/25/15/15/10`).
5. **Batas penghapusan `clearAllUserDataDocs()`**:
   - Penghapusan seluruh data akun mengambil maksimal `limit(200)` tugas dan `limit(200)` dokumen per subkoleksi (cukup untuk penggunaan mahasiswa normal, namun tidak memaginasi ulang bila >200 dokumen).

---

## 4. Autentikasi & Keamanan

### 4.1 Mekanisme Autentikasi Aktual (Bukan Simulasi)
TaskWise AI menggunakan **Firebase Authentication** sungguhan (bukan akun demo *hardcoded*):
- **Registrasi Email/Password**: `createUserWithEmailAndPassword()` → `updateProfile()` (simpan nama) → `sendEmailVerification()`.
- **Login Email/Password**: `signInWithEmailAndPassword()`.
- **Login Google**: `signInWithPopup(auth, googleProvider)` dengan `prompt: 'select_account'`. Akun Google otomatis dianggap terverifikasi (`isUserEmailVerified()`).
- **Verifikasi Email Gate**: Pengguna Email/Password yang belum mengklik tautan verifikasi akan tertahan di layar **Verifikasi Email Diperlukan** (`src/App.tsx`) dan tidak dapat memuat maupun menulis data Firestore. Setelah verifikasi, tombol **Saya Sudah Verifikasi** memanggil `reload()` dan `getIdToken(true)` untuk menyegarkan klaim `email_verified`.
- **Reset Kata Sandi**: `sendPasswordResetEmail(auth, cleanEmail)` melalui mode `'forgot'` di `src/pages/LoginPage.tsx`.
- **Persistensi Sesi**: Diatur otomatis oleh Firebase Auth SDK melalui listener `onAuthStateChanged()`.
- **Logout**: `signOut(auth)` + pembersihan state memori.

### 4.2 Alur Login Langkah demi Langkah
1. Aplikasi memuat dan menampilkan layar `Memeriksa sesi akun...` sampai `onAuthStateChanged()` merespons (`authReady = true`).
2. Jika tidak ada pengguna → tampilkan `LoginPage`.
3. Pengguna memilih **Lanjutkan dengan Google** atau memasukkan **Email & Password**.
4. Firebase Auth memvalidasi kredensial dan menerbitkan **Firebase ID Token (JWT)**.
5. Aplikasi memeriksa `isUserEmailVerified(user)`. Jika belum terverifikasi → tahan di *Email Verification Gate*.
6. Jika terverifikasi → `hydrateWorkspace(user)` membaca profil, preferensi, mata kuliah, tugas, analisis AI, breakdown, subtugas, riwayat, snapshot SMART, perbandingan TOPSIS, dan log SIMAK dari Firestore.
7. Secara paralel, frontend mengambil `getIdToken()` lalu memanggil `GET /api/ai/status` dengan header `Authorization: Bearer <token>`.
8. Jika ditemukan arsip browser lama (`taskwise_ai_state_v2`) dan belum ditangani → tampilkan `MigrationModal` (*opt-in* impor atau mulai kosong).

### 4.3 Proteksi Route & Otorisasi API
- **Frontend (*Auth Gate*)**: Tidak memakai `react-router`, melainkan *conditional rendering* bertingkat di `src/App.tsx`: loading → `LoginPage` → *Email Verification Gate* → loading workspace → error screen → `AppShell`.
- **Backend (`requireFirebaseAuth` di `server.ts`)**: Memeriksa header `Authorization: Bearer <token>`, lalu memverifikasi tanda tangan JWT menggunakan `getAuth(adminApp).verifyIdToken(token)`. Tanpa token valid, endpoint mengembalikan HTTP `401 Unauthorized`.
  - **Dilindungi token**: `/api/ai/status`, `/api/ai/priority-analysis`, `/api/ai/breakdown`, `/api/sync/simak/check`, `/api/sync/simak`.
  - **Publik (tanpa token)**: `/api/health`, `/api/criteria` (hanya mengembalikan status server/model dan daftar kriteria statis).

### 4.4 Ringkasan Keamanan `firestore.rules`
Mengacu pada `security_spec.md` dan `firestore.rules` (461 baris):
- **Global Default Deny**: Seluruh path di luar `/users/{userId}/...` ditolak.
- **Kepemilikan Ketat**: `isOwner(userId)` memeriksa `request.auth != null && request.auth.uid == userId`; seluruh operasi *write* subkoleksi data menggunakan `isVerifiedOwner(userId)` (wajib `request.auth.token.email_verified == true`).
- **Anti *Owner Spoofing* & *Immutable Fields***: `ownerId` / `uid` dan `createdAt` tidak dapat diubah pada operasi `update`.
- **Anti *Shadow Field Injection***: `hasOnly(...)` pada `create` dan `affectedKeys().hasOnly(...)` pada `update`.
- **Validasi Timestamp Server**: `createdAt == request.time` / `updatedAt == request.time` (mencegah pemalsuan waktu klien).
- **Validasi Domain & ID**: `isValidId()` membatasi panjang `1–128` karakter alfanumerik/`_`/`-`; `isValidScoreMap()` memaksa `C1`–`C5` integer `1–5`; `status` terbatas pada `['Belum Mulai', 'Dikerjakan', 'Selesai']`.
- **Master Gate Subtugas**: Membuat atau mengubah subtugas wajib memastikan dokumen induk `/users/{userId}/tasks/{taskId}` benar-benar ada via `exists(...)`.

### 4.5 Perlindungan Kredensial, CORS, & Rate Limiting
- **Proteksi API Key**: `GEMINI_API_KEY` hanya dibaca di `server.ts` dari environment variable server. Tidak ada UI input API key dan tidak ada prefix `VITE_` pada kunci rahasia.
- **Environment Variables** (`.env.example`): `GEMINI_API_KEY` dan `APP_URL` (plus fallback opsional `FIREBASE_PROJECT_ID` / `GOOGLE_CLOUD_PROJECT` / `PORT` / `NODE_ENV` di `server.ts`).
- **Sanitasi URL**: `sanitizeHttpUrl()` di `src/utils/simakSync.ts` hanya menerima protokol `http:` dan `https:` (mencegah `javascript:` XSS pada tautan referensi atau link jawaban).
- **Kredensial SIMAK**: Hanya disimpan sementara di memori request Express (`Map` lokal) dan variabel state React yang dibersihkan saat unmount (`CampusSyncPage.tsx`). Tidak pernah disimpan di Firestore, `localStorage`, maupun dicatat di `console.log`.
- **CORS**: **Tidak ada middleware `cors` terpasang** di `server.ts` karena aplikasi dirancang berjalan *same-origin* (frontend dan API di domain/port yang sama).
- **Rate Limiting**: **Tidak ada middleware rate limiting** (seperti `express-rate-limit`) di Express saat ini. Aplikasi hanya mengandalkan kuota Gemini API (429), proteksi *too-many-requests* bawaan Firebase Auth, dan pembatasan ukuran payload JSON (`1mb` di `express.json`).

### 4.6 Kelemahan Keamanan & Catatan Audit Jujur
1. **Middleware `requireFirebaseAuth` belum memeriksa `decoded.email_verified`**: Pengguna Email/Password yang belum verifikasi email sudah diblokir oleh UI frontend dan `firestore.rules`, tetapi secara teoritis token JWT yang belum terverifikasi masih lolos `verifyIdToken()` di endpoint Express jika dipanggil langsung melalui curl/Postman.
2. **Validasi elemen array di `firestore.rules`**: Karena keterbatasan bahasa Firestore Rules tanpa *loop*, validator `isValidStringList`, `isValidMapList`, dan `isValidUnboundedMapList` hanya memeriksa tipe elemen pertama (`arr[0]`). `referenceLinks` juga tidak diberi batas atas jumlah elemen (`isValidUnboundedMapList`) sesuai kebutuhan tautan referensi tak terbatas.
3. **Belum ada *rate limiting* per-UID** di endpoint `/api/ai/*` dan `/api/sync/simak`.
4. **Koneksi uji awal `src/firebase.ts`**: Fungsi `testConnection()` membaca dokumen `test/connection` saat startup, yang di bawah aturan *default-deny* memang akan ditolak (`permission-denied`) kecuali sedang offline — ini tidak membocorkan data, namun menghasilkan satu request ditolak di latar belakang.

---

## 5. Integrasi Gemini AI

> Ringkasan teknis utama juga dijelaskan dalam perbandingan metode di File 3.

- **SDK**: `@google/genai` (`^2.4.0`) menggunakan **Interactions API (`ai.interactions.create`)**.
- **Model aktual di `server.ts`**: **`gemini-3.5-flash-lite`** (label UI: `Gemini Flash Lite`).
- **Parameter keamanan/privasi**: `store: false` agar percakapan tidak disimpan oleh layanan Interactions API di sisi penyedia, serta *structured JSON schema* (`response_format: { type: "text", mime_type: "application/json", schema: ... }`) agar output terjamin berbentuk JSON valid.
- **Ketahanan error**: Fungsi `runWithRetry()` mencoba ulang 1 kali setelah jeda `500ms` untuk kegagalan jaringan sementara (tidak mengulang pada error `400`, `403`, `404`, `429`, atau `API_KEY_INVALID`).
- **Dua Fitur AI Aktual**:
  1. **Analisis Prioritas SMART (`POST /api/ai/priority-analysis`)**: Menerima maksimal `10` tugas aktif (`tasks.slice(0, 10)`) beserta skor SMART & bobotnya; menghasilkan `overview`, `risk_alerts` (1–3 item), `recommended_order` (3–5 tugas), `weekly_focus` (2–3 poin), dan ringkasan riwayat.
  2. **Breakdown Subtugas (`POST /api/ai/breakdown`)**: Menerima 1 tugas terpilih; menghasilkan `summary`, `estimated_total_hours`, `subtasks` (4–5 langkah terurut dengan `estimatedMinutes` minimal `15` dan prioritas `high`/`medium`/`low`), `tips`, dan ringkasan riwayat.
- **Keterbatasan AI**: Output AI bersifat probabilistik (bisa berbeda antar pemanggilan), hanya memproses maksimal 10 tugas aktif sekaligus pada analisis prioritas, tidak memiliki akses internet langsung ke portal kampus/dokumen di URL referensi, dan **tidak boleh menimpa perhitungan skor matematis SMART/TOPSIS**.

---

## 6. Fitur Aplikasi Lengkap

| Fitur / Halaman | File Utama | Tujuan & Interaksi | Data & Teknologi | Status Implementasi |
| --- | --- | --- | --- | --- |
| **Login, Register, Forgot Password, & Verification Gate** | `src/pages/LoginPage.tsx`, `src/App.tsx` | Masuk Google / Email, daftar akun baru, reset kata sandi, tahan akses sampai email terverifikasi | Firebase Auth | **Implemented** |
| **Dashboard Produktivitas** | `src/pages/DashboardPage.tsx`, `src/utils/analytics.ts` | Hero ring progres, 6 KPI, grafik Bar mingguan/bulanan (WIB), Donut status/SMART, Area/Line tren kumulatif & riwayat skor, beban kerja MK, 3 insight deterministik, Top 5 tugas | Tasks, Courses, `smartEvaluations`, Recharts | **Implemented** |
| **Tugas & Penilaian SMART** | `src/pages/TasksSmartPage.tsx`, `src/components/TaskModal.tsx` | Tabel tugas (paginasi 6 baris), cari/filter/sort (SMART/TOPSIS/tenggat/terbaru), klik status siklus, panel inspektor detail (breakdown C1–C5, badge TOPSIS, **Link Referensi tak terbatas**, **Pengumpulan Mahasiswa terpisah**), modal tambah/edit dengan *live score* & *auto-suggest* | Tasks, Courses, SMART, TOPSIS, `simakSync` utils | **Implemented** |
| **Mata Kuliah** | `src/pages/CoursesPage.tsx`, `src/components/CourseModal.tsx` | Ringkasan jumlah MK, total SKS (**catatan: teks label masih hardcoded `"Total SKS Semester 5"`**), rata-rata selesai, pencarian, kartu MK dengan progres bar & tombol *Lihat Tugas →* | Courses, Tasks, Firestore | **Implemented** (bug minor teks semester) |
| **Perbandingan SPK (SMART + TOPSIS)** | `src/pages/SpkComparisonPage.tsx`, `src/utils/spkEngine.ts` | Kartu metode SMART (utama) vs TOPSIS (pembanding), toggle scope Aktif/Semua, slider bobot C1–C5 + Normalisasi/Reset, 4 metrik ringkasan (Spearman $\rho$, kesepakatan #1, rata-rata $\Delta$), grafik Bar Recharts, tabel pergeseran ranking, akordeon 5 tahap matematis, simpan/hapus riwayat evaluasi | Tasks, `topsisComparisons`, Recharts | **Implemented** (bobot kustom *belum* tersimpan di Firestore) |
| **Pengaturan Profil & Data** | `src/components/SettingsModal.tsx` | Ubah nama & semester, lihat email (read-only), ringkasan bobot SMART default, hapus semua data akun, hapus arsip `localStorage` lama | `users/{uid}`, `localStorage` | **Implemented** (berbentuk modal ringkas) |
| **Migrasi Data Lokal (*Opt-in*)** | `src/components/MigrationModal.tsx` | Menawarkan impor data `taskwise_ai_state_v2` atau mulai kosong saat pertama login jika arsip terdeteksi | `localStorage` → Firestore batch | **Implemented** |
| **Asisten AI & Breakdown Subtugas** | `src/pages/AiAssistantPage.tsx` | Analisis prioritas tugas aktif, pemecahan tugas menjadi checklist subtugas interaktif, simpan progres centang ke Firestore, akordeon riwayat AI | `/api/ai/*`, Gemini Flash Lite, `aiAnalyses`, `aiBreakdowns`, `subtasks`, `aiHistory` | **Implemented** (butuh `GEMINI_API_KEY` aktif di server) |
| **Sinkronisasi SIMAK UNIKMA (Opsi C)** | `src/pages/CampusSyncPage.tsx`, `src/utils/simakSync.ts`, `server.ts` | Tab **Auto Sync** (`GET /api/sync/simak/check`, `POST /api/sync/simak` dengan NIM/password atau cookie `SIMAKSPA` sementara) & Tab **JSON Importer** (upload `.json`/paste + snippet ekspor console *read-only*), preview diff (Baru/Diperbarui/Tetap/Manual Aman), dukungan **unlimited `referenceLinks`**, deteksi perubahan label/URL non-destruktif, log sinkronisasi | Express proxy, Firestore batch, `syncLogs` | **Partially Verified** — Kode & JSON Importer selesai; login otomatis dengan kredensial mahasiswa asli **belum diverifikasi secara *live*** (berpotensi diblokir Cloudflare) |

### 6.1 Dukungan Multiple `referenceLinks` (SIMAK & Manual)
- Satu tugas dapat menyimpan **sebanyak mungkin** tautan referensi dalam array `referenceLinks: [{ label, url }]` (tanpa batas jumlah di UI maupun `firestore.rules`).
- Label asli dari SIMAK (misal: `TEMPLATE`, `DATASET`) dipertahankan apa adanya.
- Fungsi `getReferenceLinkVisualMeta()` mengenali jenis tautan berdasarkan ekstensi/hostname/label dan memilih ikon Material Symbols otomatis (`picture_as_pdf`, `table_chart`, `description`, `slideshow`, `cloud`, `code`, `play_circle`, `folder_zip`, `link`).
- Saat sinkronisasi ulang, `mergeReferenceLinks()` mendeteksi tautan baru, perubahan label (URL sama), serta perubahan URL (label sama), dan **tidak menghapus tautan lama** yang tidak muncul di payload terbaru (`retainedOld`).
- Di halaman detail tugas (`TasksSmartPage.tsx`) dan preview sinkronisasi (`CampusSyncPage.tsx`), **Link Referensi** selalu dipisahkan secara visual dari bagian **Pengumpulan Mahasiswa** (`submissionStatus`, `submissionUrl`, `submissionNote`, `grade`).

---

## 7. Struktur Kode Sumber

| File / Folder | Tanggung Jawab | Cara Kerja | Tingkat Kepentingan |
| --- | --- | --- | --- |
| `index.html` | HTML entry point | Memuat metadata SEO, dark class, font Google (Plus Jakarta Sans, Inter, JetBrains Mono), dan Material Symbols Outlined | Tinggi |
| `src/main.tsx` | Bootstrap React | Merender `<App />` di dalam `<ErrorBoundary />` dan mengimpor `src/index.css` | Tinggi |
| `src/index.css` | Design system & motion | Konfigurasi Tailwind v4 `@theme` (warna, radius, spasi, tipografi) dan seluruh animasi `.tw-*` serta `prefers-reduced-motion` | Tinggi |
| `src/App.tsx` | Root orkestrator | Auth gate, verifikasi email gate, state global per-UID, handler CRUD Firestore, modal, toast, dan navigasi 6 halaman | **Kritis** |
| `src/types.ts` | Definisi tipe TypeScript | Kontrak data `Course`, `Task`, `ReferenceLink`, `SmartCriterion`, `TopsisComparisonRecord`, `SyncLogEntry`, dll. | Tinggi |
| `src/firebase.ts` | Inisialisasi Firebase Client | Setup `app`, `db`, `auth`, `googleProvider`, `handleFirestoreError`, dan `isQuotaExceededError` | **Kritis** |
| `server.ts` | Backend Express & Proxy | Verifikasi token Firebase Admin, endpoint `/api/health`, `/api/criteria`, `/api/ai/*` (Gemini), `/api/sync/simak*` (SIMAK *ephemeral*), plus integrasi Vite/static `dist/` | **Kritis** |
| `firestore.rules` | Aturan keamanan DB | Isolasi `/users/{uid}/...`, validasi tipe/enum/timestamp/ownerId, Master Gate subtugas, global default-deny | **Kritis** |
| `firestore.rules.test.ts` | Spesifikasi uji aturan | Daftar 13 kasus uji *Dirty Dozen* (spesifikasi statis, belum dieksekusi dengan emulator) | Sedang |
| `firebase-blueprint.json` | Dokumentasi skema DB awal | Blueprint entitas Firestore awal (sedikit tertinggal dari `firestore.rules` terbaru) | Sedang |
| `security_spec.md` | Spesifikasi invarian keamanan | Ringkasan 8 invarian dan 12 payload berbahaya | Sedang |
| `src/utils/smart.ts` | Engine SMART & utilitas WIB | Kriteria `C1`–`C5`, bobot default, kalkulasi utilitas/skor, threshold, *auto-suggest*, formatter waktu `Asia/Jakarta` | **Kritis** |
| `src/utils/spkEngine.ts` | Engine SPK Modular | Implementasi `runSmartEngine()`, `runTopsisEngine()`, `compareSmartAndTopsis()`, korelasi Spearman $\rho$, validasi bobot | **Kritis** |
| `src/utils/analytics.ts` | Pengolahan grafik dashboard | Fungsi agregasi data aktual WIB: mingguan, bulanan, tren kumulatif, distribusi donut, beban MK, snapshot, insight | Tinggi |
| `src/utils/simakSync.ts` | Mesin sinkronisasi SIMAK | Sanitasi URL, deteksi ikon link, `mergeReferenceLinks()`, normalisasi JSON, kalkulasi diff non-destruktif, snippet ekspor console | Tinggi |
| `src/utils/userStore.ts` | Layer akses Cloud Firestore | Seluruh fungsi baca/tulis/batch/migrasi/hapus dokumen per `UID` + helper arsip legacy `localStorage` | **Kritis** |
| `src/data/seed.ts` | Data demo referensi | Berisi `DEMO_USER`, `INITIAL_COURSES`, `INITIAL_TASKS`, dll. **Tidak dipakai otomatis** saat registrasi akun baru | Rendah (Referensi) |
| `src/components/AppShell.tsx` | Layout kerangka aplikasi | Sidebar collapsible (`240px`/`72px`), drawer mobile, header halaman, profil & tombol pengaturan/keluar | Tinggi |
| `src/components/TaskModal.tsx` | Modal Tambah/Edit Tugas | Form metadata WIB, *auto-suggest*, matriks klik skor 1–5 live, dan editor `referenceLinks` tanpa batas | Tinggi |
| `src/components/CourseModal.tsx` | Modal Tambah/Edit MK | Form kode, nama, dosen, SKS, dan warna aksen mata kuliah | Sedang |
| `src/components/SettingsModal.tsx` | Modal Pengaturan | Edit profil/semester, ringkasan bobot SMART, hapus data akun, hapus arsip lokal lama | Sedang |
| `src/components/MigrationModal.tsx` | Modal Migrasi Legacy | Pilihan *opt-in* impor arsip `taskwise_ai_state_v2` atau mulai kosong | Sedang |
| `src/components/MotionPrimitives.tsx` | Komponen animasi | `AnimatedCounter`, `CircularProgress`, `ProgressiveText`, `useAnimatedMount` | Sedang |
| `src/components/BrandLogo.tsx` | Identitas logo | Monogram SVG + wordmark TaskWise AI | Rendah |
| `src/components/Toast.tsx` | Notifikasi toast | Toast animasi `success` / `error` / `info` | Rendah |
| `src/components/ErrorBoundary.tsx` | Penangkap error React | Mencegah layar putih saat terjadi runtime error UI | Sedang |
| `src/pages/LoginPage.tsx` | Halaman Autentikasi | Mode `login`, `register`, dan `forgot` (reset password) | Tinggi |
| `src/pages/DashboardPage.tsx` | Halaman Overview | Visualisasi Recharts interaktif dan daftar Top 5 tugas | Tinggi |
| `src/pages/TasksSmartPage.tsx` | Halaman Tugas & SMART | Tabel manajemen tugas + inspektor detail tugas lengkap | **Kritis** |
| `src/pages/CoursesPage.tsx` | Halaman Mata Kuliah | Grid kartu MK, progres tugas, dan filter cepat | Sedang |
| `src/pages/SpkComparisonPage.tsx` | Halaman Perbandingan SPK | SMART vs TOPSIS, slider bobot, grafik, tabel $\Delta$, akordeon 5 langkah, riwayat | **Kritis** |
| `src/pages/CampusSyncPage.tsx` | Halaman Sinkronisasi SIMAK | Cek konektivitas, Auto Sync sementara, JSON Importer, preview diff, riwayat sync | Tinggi |
| `src/pages/AiAssistantPage.tsx` | Halaman Asisten AI | Analisis prioritas Gemini, breakdown subtugas interaktif, riwayat AI | Tinggi |
| `design/` | Referensi HTML desain awal | 5 file HTML prototipe Stitch & `prompt.txt` (arsip referensi desain, tidak di-bundle Vite) | Rendah (Referensi) |
| `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js` | Konfigurasi proyek | Dependensi, skrip build/dev/lint, alias `@/`, plugin Vite/Tailwind, ESLint Firestore rules | Tinggi |

### 7.1 Cara File Penting Saling Berkomunikasi
- `App.tsx` bertindak sebagai **pusat kendali**: mengambil data via `userStore.ts`, meneruskannya ke 7 halaman di `src/pages/`, dan menerima aksi user kembali untuk disimpan ke Firestore lalu diperbarui di state.
- `TasksSmartPage.tsx`, `DashboardPage.tsx`, dan `AiAssistantPage.tsx` memanggil `smart.ts` untuk menghitung skor & prioritas **SMART** secara konsisten; `TasksSmartPage.tsx` dan `SpkComparisonPage.tsx` memanggil `spkEngine.ts` untuk perhitungan **TOPSIS**.
- `AiAssistantPage.tsx` dan `CampusSyncPage.tsx` memanggil `fetch()` ke `server.ts` dengan membawa Firebase ID Token yang didapat dari `firebase.ts` (`auth.currentUser.getIdToken()`).

---

## 8. Perjalanan Pengguna (Complete User Journey)

```mermaid
flowchart TD
    A["1. Buka Website TaskWise AI"] --> B{"Sudah Login?"}
    B -- Tidak --> C["2. Registrasi / Login<br/>(Google / Email + Password)"]
    C --> D{"Email Terverifikasi?"}
    D -- Tidak --> E["Gate Verifikasi Email<br/>(Klik tautan inbox)"]
    E --> D
    B -- Ya --> F["3. Muat Workspace dari Firestore<br/>(/users/{uid}/...)"]
    D -- Ya --> F
    F --> G{"Ada Arsip Lokal Lama?"}
    G -- Ya --> H["Modal Migrasi Opt-in<br/>(Impor / Mulai Kosong)"]
    G -- Tidak --> I["4. Dashboard Produktivitas"]
    H --> I
    I --> J["5. Kelola Mata Kuliah<br/>(Manual)"]
    I --> K["6. Tambah Tugas Manual /<br/>Impor JSON SIMAK (Auto Sync*)"]
    J --> K
    K --> L["7. Simpan ke Cloud Firestore<br/>+ Snapshot smartEvaluations"]
    L --> M["8. Perhitungan Otomatis SMART<br/>(dan TOPSIS sebagai pembanding)"]
    M --> N["9. Kirim ke Asisten Gemini AI<br/>(Analisis Prioritas / Breakdown)"]
    N --> O["10. Lihat Rekomendasi &<br/>Centang Subtugas"]
    O --> P["11. Ubah Status Tugas<br/>(Belum Mulai → Dikerjakan → Selesai)"]
    P --> Q["12. Dashboard & Tren WIB<br/>Diperbarui Otomatis"]
    Q --> R["13. Simpan / Tinjau Riwayat<br/>Evaluasi SPK & AI"]
    R --> S["14. Logout (State Memori Dibersihkan)"]
```

*\*Catatan status langkah 6*: Tambah tugas manual dan **JSON Importer** sudah berjalan penuh; **Automatic Campus Sync** (`POST /api/sync/simak`) sudah diimplementasikan tetapi **belum diverifikasi secara *live* dengan akun SIMAK aktif** (berpotensi diblokir Cloudflare).

---

## 9. UI/UX & Sistem Desain (Obsidian Precision)

- **Identitas Visual**: **Obsidian Precision** — tema gelap (*dark mode*) kontras tinggi berbasis *border-first depth* (`1px solid #26354B`), bukan efek bayangan berat atau *glassmorphism* berlebihan.
- **Palet Warna Utama (`src/index.css`)**:
  - Latar belakang: `#090D16` (utama), `#0E1422` (sekunder), `#0B1120` (sidebar).
  - Permukaan kartu: `#121C2E` (standar), `#17243A` (elevated/hover).
  - Aksen fungsional: **Crimson** `#E53945` (aksi utama, navigasi aktif, SMART), **AI Violet** `#8B5CF6` (fitur Gemini AI, TOPSIS), **Emerald** `#10B981` (selesai/sukses), **Amber** `#F59E0B` (prioritas Tinggi/peringatan), **Cyan** `#38BDF8` (Sedang/info), **Rose** `#F43F5E` (Kritis/bahaya).
- **Tipografi (`index.html` & `src/index.css`)**:
  - Judul/Display: `Plus Jakarta Sans` (`600`, `700`).
  - Body/UI: `Inter` (`400`, `500`, `600`, `700`).
  - Angka skor/tabel/timestamp: `JetBrains Mono` (`500`, `700`) dengan `tabular-nums` agar kolom angka selalu sejajar.
  - Ikon: `Material Symbols Outlined` (bukan Lucide di UI aktual).
- **Layout & Responsivitas**:
  - Sidebar kiri *collapsible* di desktop (`240px` ↔ `72px`), berubah menjadi *slide-over drawer* di mobile/tablet (`< lg`).
  - Area konten dibatasi `max-w-[1280px]` agar nyaman dibaca pada monitor lebar.
- **Grafik Interaktif (`Recharts`)**: `BarChart`, `PieChart` (donut), `AreaChart`, `LineChart`, dan `BarChart` horizontal untuk beban mata kuliah, lengkap dengan tooltip kustom (`StitchTooltip`).
- **Animasi & Aksesibilitas**:
  - Menggunakan CSS `@keyframes` dan class `.tw-*` (`.tw-page-enter`, `.tw-enter`, `.tw-row-enter`, `.tw-row-flash`, `.tw-scale-in/out`, `.tw-toast-in/out`, `.tw-bar-x/y`, `.tw-shimmer`, `.tw-dot`, `.tw-float`, `.tw-check-pop`, `.tw-accordion-grid`) + komponen React (`AnimatedCounter`, `CircularProgress`, `ProgressiveText`).
  - Mendukung penuh **`@media (prefers-reduced-motion: reduce)`** di CSS dan pemeriksaan `window.matchMedia('(prefers-reduced-motion: reduce)')` di `MotionPrimitives.tsx` untuk pengguna yang sensitif terhadap animasi.

---

## 10. Detail Endpoint API & Aliran Data

Seluruh endpoint berada di `server.ts`. Tidak ada endpoint lain di luar tabel ini.

| HTTP Method | Endpoint | Tujuan | Request Utama | Response Utama | Autentikasi |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Cek status server & apakah `GEMINI_API_KEY` terkonfigurasi | — | `{ status, app, gemini_configured, model, model_label, timestamp }` | **Publik** |
| `GET` | `/api/criteria` | Mengembalikan daftar kriteria SMART statis (`C1`–`C5`) beserta bobot & skala | — | `{ data: SMART_CRITERIA_DATA }` | **Publik** |
| `GET` | `/api/ai/status` | Memeriksa ketersediaan layanan Gemini AI untuk pengguna login | Header `Authorization: Bearer <token>` | `{ data: { configured, model, modelLabel } }` | **Wajib** (`requireFirebaseAuth`) |
| `POST` | `/api/ai/priority-analysis` | Menganalisis hingga 10 tugas aktif dengan Gemini AI | `{ tasks: IncomingTask[] }` | `{ model, modelLabel, generatedAt, overview, risk_alerts, recommended_order, weekly_focus, history_title, history_summary }` | **Wajib** (`requireFirebaseAuth`) |
| `POST` | `/api/ai/breakdown` | Memecah 1 tugas kuliah menjadi 4–5 subtugas terukur | `{ task: IncomingTask }` | `{ model, modelLabel, generatedAt, summary, estimated_total_hours, tips, history_summary, subtasks[] }` | **Wajib** (`requireFirebaseAuth`) |
| `GET` | `/api/sync/simak/check` | Menguji keterjangkauan unauthenticated API SIMAK (`auth/me`) & deteksi Cloudflare | Header `Authorization: Bearer <token>` | `{ reachable, cloudflareBlocked, httpStatus, message, checkedAt }` | **Wajib** (`requireFirebaseAuth`) |
| `POST` | `/api/sync/simak` | Login *ephemeral* *read-only*, ambil `mhs/kelas` & `mhs/kelas/detail` (maks 25 kelas), lalu *logout* | `{ username, password, role }` atau `{ sessionCookie }` | `{ mode, fetchedAt, mahasiswa, rows, details, warnings }` (atau `422` jika diblokir Cloudflare) | **Wajib** (`requireFirebaseAuth`) |

> **Catatan**: Jika `GEMINI_API_KEY` belum disetel di server, `/api/ai/priority-analysis` dan `/api/ai/breakdown` mengembalikan HTTP `503 Service Unavailable` dengan pesan berbahasa Indonesia.

---

## 11. Pengujian, Build, & Deployment

### 11.1 Skrip di `package.json`
| Skrip | Perintah | Fungsi |
| --- | --- | --- |
| `npm run dev` | `tsx server.ts` | Menjalankan server Express + Vite dev middleware di port `3000` (atau `process.env.PORT`) |
| `npm run build` | `vite build` | Mem-bundle *frontend* React ke folder `dist/` |
| `npm start` | `node server.ts` | Menjalankan server produksi (catatan: membutuhkan runtime Node yang mendukung eksekusi TypeScript atau langkah kompilasi JS terlebih dahulu) |
| `npm run preview` | `vite preview` | Pratinjau lokal hasil build `dist/` (tanpa backend Express `/api/*`) |
| `npm run lint` | `tsc --noEmit` | Pemeriksaan tipe TypeScript tanpa menghasilkan file output |
| `npm run clean` | `rm -rf dist server.js` | Membersihkan artefak build |

### 11.2 Status Pengujian (Jujur & Terverifikasi)
- **Yang dapat diverifikasi dari repositori**:
  - Konfigurasi TypeScript (`tsconfig.json`), Vite (`vite.config.ts`), dan ESLint khusus security rules (`eslint.config.js` menggunakan `@firebase/eslint-plugin-security-rules`).
  - Spesifikasi keamanan `firestore.rules.test.ts` memuat 13 skenario *Dirty Dozen* (12 negatif + 1 positif).
- **Yang TIDAK ada / tidak dapat diverifikasi di repositori ini**:
  - **Tidak ada *test runner* otomatis** (seperti Vitest, Jest, Playwright, atau `@firebase/rules-unit-testing`) di `package.json`, sehingga tidak ada skrip `npm test`.
  - **Tidak ada bukti file riwayat pengujian otomatis** di repositori ini; skenario *live* seperti login otomatis SIMAK UNIKMA dengan akun kampus asli, deployment produksi eksternal, maupun konfigurasi CI/CD GitHub **tidak dapat diverifikasi hanya dari kode sumber**.
  - Untuk pengujian produksi `npm start` (`node server.ts`), tidak tercantum langkah `tsc`/`esbuild` kompilasi `server.ts` ke `server.js` di skrip `build` (`vite build` hanya mem-bundle frontend), sehingga keberhasilan `node server.ts` bergantung pada versi Node.js di lingkungan *hosting*.

### 11.3 Arsitektur Hosting & Deployment
- Metadata lingkungan menunjukkan aplikasi dijalankan di lingkungan **Google AI Studio Build / Cloud Run** pada URL dev & shared yang disuntikkan via `APP_URL`, dengan server listening di `0.0.0.0:PORT` (default `3000`).
- Status Git/GitHub *remote* dan *pipeline* CI/CD **tidak dapat diverifikasi** karena tidak ada file workflow atau metadata `.git` yang tampak di root workspace saat audit.

---

## 12. Evaluasi Teknis Jujur (Status & Keterbatasan)

### 12.1 Ringkasan Status Fitur
- **Sudah Berjalan (Implemented)**: Autentikasi Firebase (Google, Email/Password, Reset Password, Verifikasi Email), Cloud Firestore per-UID, `firestore.rules`, Dashboard Recharts WIB, CRUD Tugas & Mata Kuliah, Multiple `referenceLinks`, Engine SMART + TOPSIS + korelasi Spearman + 5 langkah akordeon, Gemini AI (Priority Analysis & Task Breakdown) terproteksi token, Migrasi *opt-in* dari `localStorage` lama, UI Obsidian Precision dengan animasi & `prefers-reduced-motion`.
- **Sebagian / Terkendala Verifikasi (Partially Implemented / Unverified)**:
  - **SIMAK UNIKMA Automatic Sync**: Kode *backend* & UI selesai, namun **autentikasi *live* dengan akun SIMAK asli belum diverifikasi** dan tetap rentan terhadap blokir Cloudflare. **JSON Importer** tersedia sebagai *fallback* aman.
  - **Bobot Kriteria Kustom (SPK)**: Dapat diubah dan langsung dihitung ulang di `SpkComparisonPage.tsx`, tetapi **belum disimpan ke Firestore** dan tidak memengaruhi skor SMART di halaman lain (`DashboardPage`, `TasksSmartPage`, `AiAssistantPage`).
- **Hanya Referensi / Tidak Dipakai Aktif**: `src/data/seed.ts` (tidak diimpor ke aplikasi live), `lucide-react` (terinstal tapi tidak diimpor), folder `design/` (arsip HTML referensi).
- **Direncanakan / Belum Diimplementasikan**: Persistensi bobot kriteria kustom ke Firestore, penghapusan *cascade* saat mata kuliah dihapus, pemeriksaan `email_verified` di backend Express, *rate limiting* API, *automated test suite* (Vitest/Emulator), perbaikan label hardcoded `"Semester 5"` di `CoursesPage.tsx`, dan target produktivitas mingguan opsional.
- **Sengaja Tidak Diimplementasikan (Sesuai Ruang Lingkup SPK)**: Metode **SAW**, **WP**, dan **AHP** **tidak ada** di kode sumber.

### 12.2 Keterbatasan Skala & Performa
- Klien memuat maksimal `200` tugas dan `100` mata kuliah per pengguna (`limit(200)` / `limit(100)`), tanpa paginasi kursor Firestore.
- `loadUserWorkspace()` melakukan *sequential query* untuk setiap dokumen `aiBreakdowns` guna memuat subkoleksi `subtasks` (potensi pola N+1 read bila pengguna memiliki puluhan breakdown tugas).
- Perhitungan TOPSIS di `TasksSmartPage.tsx` dijalankan ulang via `useMemo` terhadap seluruh tugas setiap kali `tasks` berubah (cepat untuk ratusan tugas, namun perlu optimasi jika ribuan).
- Endpoint `/api/ai/priority-analysis` memotong input maksimal `10` tugas aktif teratas (`tasks.slice(0, 10)`).
- Endpoint `/api/sync/simak` membatasi penarikan maksimal `25` kelas per sesi (`SIMAK_MAX_CLASSES = 25`) dengan timeout `10 detik` per request.
