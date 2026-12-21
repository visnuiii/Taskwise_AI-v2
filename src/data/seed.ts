import type {
  AiHistoryEntry,
  Course,
  PriorityAnalysisResult,
  Task,
  TaskBreakdown,
  UserProfile,
} from '../types';

function futureIsoWib(daysOffset: number, hour = 23, minute = 59): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hour, minute, 0, 0);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `${year}-${month}-${day}T${hh}:${mm}:00+07:00`;
}

// Primary demo user matching visnuiii/Taskwise-AI_ DemoTaskSeeder.php
export const DEMO_USER: UserProfile = {
  name: 'Mahasiswa Demo',
  email: 'demo@taskwise.local',
  initials: 'MD',
  semester: 'Semester 5',
};

// Exact courses from visnuiii/Taskwise-AI_ DemoTaskSeeder.php
export const INITIAL_COURSES: Course[] = [
  {
    id: 'course-if501',
    code: 'IF501',
    name: 'Rekayasa Perangkat Lunak',
    lecturer: 'Dosen RPL',
    sks: 4,
    accentColor: 'ai-violet',
    hexColor: '#6366f1',
  },
  {
    id: 'course-if502',
    code: 'IF502',
    name: 'Keamanan Siber',
    lecturer: 'Dosen Keamanan Siber',
    sks: 3,
    accentColor: 'crimson',
    hexColor: '#ef4444',
  },
  {
    id: 'course-if503',
    code: 'IF503',
    name: 'Kecerdasan Buatan',
    lecturer: 'Dosen AI',
    sks: 3,
    accentColor: 'success',
    hexColor: '#10b981',
  },
  {
    id: 'course-if504',
    code: 'IF504',
    name: 'Jaringan Komputer',
    lecturer: 'Dosen Jaringan',
    sks: 3,
    accentColor: 'high',
    hexColor: '#f59e0b',
  },
];

// All 5 exact active tasks from visnuiii/Taskwise-AI_ DemoTaskSeeder.php + 3 completed tasks for rich dashboard charts
export const INITIAL_TASKS: Task[] = [
  {
    id: 'task-1',
    title: 'Laporan Akhir & Demo Proyek Web',
    shortTitle: 'Laporan Akhir & Demo Proyek',
    description: 'Finalisasi dokumentasi, uji fitur utama, dan persiapan demo tim.',
    courseCode: 'IF501',
    dueDate: futureIsoWib(1, 23, 59),
    status: 'Dikerjakan',
    progress: 65,
    estimatedHours: 8,
    isTeamTask: true,
    gradeWeightPercent: 30,
    scores: { C1: 5, C2: 5, C3: 4, C4: 4, C5: 5 }, // 92.50 -> Kritis
    createdAt: futureIsoWib(-6, 9, 0),
  },
  {
    id: 'task-2',
    title: 'Lab Eksploitasi & Laporan Kerentanan',
    shortTitle: 'Lab Eksploitasi Kerentanan',
    description: 'Pengujian skenario SQL injection lokal dan penulisan langkah mitigasi.',
    courseCode: 'IF502',
    dueDate: futureIsoWib(2, 23, 59),
    status: 'Belum Mulai',
    progress: 20,
    estimatedHours: 6,
    isTeamTask: false,
    gradeWeightPercent: 20,
    scores: { C1: 4, C2: 4, C3: 4, C4: 4, C5: 1 }, // 67.50 -> Tinggi
    createdAt: futureIsoWib(-5, 11, 30),
  },
  {
    id: 'task-3',
    title: 'Presentasi Kelompok Algoritma Pencarian',
    shortTitle: 'Presentasi Algoritma AI',
    description: 'Susun slide perbandingan BFS, DFS, dan A* beserta studi kasus singkat.',
    courseCode: 'IF503',
    dueDate: futureIsoWib(5, 20, 0),
    status: 'Belum Mulai',
    progress: 15,
    estimatedHours: 4,
    isTeamTask: true,
    gradeWeightPercent: 15,
    scores: { C1: 3, C2: 3, C3: 3, C4: 3, C5: 4 }, // 52.50 -> Tinggi
    createdAt: futureIsoWib(-4, 14, 0),
  },
  {
    id: 'task-4',
    title: 'Ringkasan Materi Protokol Routing',
    shortTitle: 'Ringkasan Protokol Routing',
    description: 'Rangkum perbedaan routing statis, RIP, dan OSPF dalam dua halaman.',
    courseCode: 'IF504',
    dueDate: futureIsoWib(10, 23, 59),
    status: 'Belum Mulai',
    progress: 0,
    estimatedHours: 2,
    isTeamTask: false,
    gradeWeightPercent: 10,
    scores: { C1: 2, C2: 3, C3: 2, C4: 2, C5: 1 }, // 28.75 -> Sedang
    createdAt: futureIsoWib(-3, 8, 15),
  },
  {
    id: 'task-5',
    title: 'Latihan Soal Konsep Subnetting',
    shortTitle: 'Latihan Konsep Subnetting',
    description: 'Kerjakan lima soal latihan CIDR untuk persiapan kuis mendatang.',
    courseCode: 'IF504',
    dueDate: futureIsoWib(18, 23, 59),
    status: 'Belum Mulai',
    progress: 0,
    estimatedHours: 1,
    isTeamTask: false,
    gradeWeightPercent: 4,
    scores: { C1: 1, C2: 1, C3: 2, C4: 1, C5: 1 }, // 3.75 -> Rendah
    createdAt: futureIsoWib(-2, 16, 45),
  },
  // Completed tasks across the imported GitHub courses for dashboard analytics
  {
    id: 'task-6',
    title: 'Diagram Use Case & Arsitektur Modul Sprint 1',
    shortTitle: 'Diagram Use Case Sprint 1',
    description: 'Finalisasi dokumentasi UML dan kontrak endpoint REST bersama tim RPL.',
    courseCode: 'IF501',
    dueDate: futureIsoWib(-2, 23, 59),
    status: 'Selesai',
    progress: 100,
    estimatedHours: 5,
    isTeamTask: true,
    gradeWeightPercent: 15,
    scores: { C1: 4, C2: 3, C3: 3, C4: 3, C5: 4 }, // 61.25 -> Tinggi
    createdAt: futureIsoWib(-10, 9, 0),
    completedAt: futureIsoWib(-2, 18, 20),
    completedDayIndex: 2,
  },
  {
    id: 'task-7',
    title: 'Analisis Risiko OWASP Top 10',
    shortTitle: 'Analisis OWASP Top 10',
    description: 'Identifikasi kerentanan autentikasi dan XSS pada studi kasus aplikasi kampus.',
    courseCode: 'IF502',
    dueDate: futureIsoWib(-1, 23, 59),
    status: 'Selesai',
    progress: 100,
    estimatedHours: 3,
    isTeamTask: false,
    gradeWeightPercent: 10,
    scores: { C1: 3, C2: 3, C3: 3, C4: 2, C5: 1 }, // 41.25 -> Sedang
    createdAt: futureIsoWib(-9, 10, 0),
    completedAt: futureIsoWib(-1, 21, 10),
    completedDayIndex: 3,
  },
  {
    id: 'task-8',
    title: 'Implementasi BFS & DFS pada Grid 20x20',
    shortTitle: 'Implementasi BFS & DFS',
    description: 'Eksperimen perbandingan memori dan jumlah node dieksplorasi pada graf uji.',
    courseCode: 'IF503',
    dueDate: futureIsoWib(-3, 20, 0),
    status: 'Selesai',
    progress: 100,
    estimatedHours: 4,
    isTeamTask: false,
    gradeWeightPercent: 12,
    scores: { C1: 3, C2: 3, C3: 4, C4: 3, C5: 1 }, // 48.75 -> Sedang
    createdAt: futureIsoWib(-11, 13, 30),
    completedAt: futureIsoWib(-3, 17, 5),
    completedDayIndex: 4,
  },
];

export const INITIAL_ANALYSIS: PriorityAnalysisResult = {
  overview:
    'Beban tugas saat ini didominasi oleh IF501 (92.50, Kritis) yang merupakan tugas tim bernilai 30% dengan tenggat besok malam, diikuti oleh praktikum IF502 (67.50) dan presentasi kelompok IF503 (52.50).',
  riskAlerts: [
    'IF501 — Laporan Akhir & Demo Proyek Web jatuh tempo dalam ≤ 24 jam dan berdampak kritis bagi tim.',
    'IF502 — Lab Eksploitasi & Laporan Kerentanan memiliki estimasi 6 jam namun belum dimulai secara penuh.',
  ],
  recommendedOrder: [
    {
      taskId: 'task-1',
      title: 'Laporan Akhir & Demo Proyek Web',
      courseCode: 'IF501',
      score: 92.5,
      reason: 'Skor SMART tertinggi (92.50), bobot nilai 30%, tenggat besok 23:59 WIB, dan menghambat tim.',
      suggestedAction: 'Kerjakan 2 blok fokus @ 90 menit untuk uji fitur & gladi demo bersama tim.',
    },
    {
      taskId: 'task-2',
      title: 'Lab Eksploitasi & Laporan Kerentanan',
      courseCode: 'IF502',
      score: 67.5,
      reason: 'Tenggat 2 hari lagi dengan tingkat kompleksitas teknis tinggi (C3=4).',
      suggestedAction: 'Mulai skenario SQLi lokal & catat screenshot bukti sebelum menulis mitigasi.',
    },
    {
      taskId: 'task-3',
      title: 'Presentasi Kelompok Algoritma Pencarian',
      courseCode: 'IF503',
      score: 52.5,
      reason: 'Tugas kelompok tenggat 5 hari lagi yang membutuhkan sinkronisasi slide.',
      suggestedAction: 'Sepakati pembagian topik BFS, DFS, dan A* dengan anggota kelompok hari ini.',
    },
  ],
  weeklyFocus: [
    'Tuntaskan IF501 terlebih dahulu sebelum menyentuh tugas ringan IF504.',
    'Sisihkan 1 sesi sore untuk menguji skenario lab IF502 agar laporan tidak menumpuk.',
    'Koordinasikan kerangka slide IF503 sejak awal agar tim punya waktu latihan.',
  ],
  model: 'gemini-3.5-flash-lite',
  updatedAt: 'Data awal dari seed TaskWise AI',
};

export const INITIAL_BREAKDOWNS: Record<string, TaskBreakdown> = {
  'task-1': {
    taskId: 'task-1',
    summary:
      'Pecah finalisasi proyek web RPL menjadi tahap pengujian, dokumentasi, dan gladi bersih demo tim.',
    estimatedTotalHours: 8,
    tips: [
      'Prioritaskan bug blocker pada alur utama sebelum merapikan tampilan minor.',
      'Siapkan data uji cadangan agar demo tidak terganggu kendala jaringan.',
    ],
    updatedAt: 'Contoh awal',
    model: 'gemini-3.5-flash-lite',
    items: [
      {
        id: 'st-1-1',
        step: 1,
        title: 'Audit & pengujian end-to-end fitur utama',
        description:
          'Uji alur autentikasi, CRUD tugas, perhitungan SMART, dan respons error API bersama tim.',
        estimatedMinutes: 120,
        priority: 'high',
        completed: true,
      },
      {
        id: 'st-1-2',
        step: 2,
        title: 'Finalisasi dokumentasi laporan akhir',
        description:
          'Lengkapi bab arsitektur sistem, ERD, hasil pengujian fungsional, dan tangkapan layar aplikasi.',
        estimatedMinutes: 150,
        priority: 'high',
        completed: true,
      },
      {
        id: 'st-1-3',
        step: 3,
        title: 'Susun skenario & slide presentasi demo',
        description:
          'Buat ringkasan masalah, solusi metode SMART, dan alur demo langsung berdurasi 10 menit.',
        estimatedMinutes: 90,
        priority: 'medium',
        completed: false,
      },
      {
        id: 'st-1-4',
        step: 4,
        title: 'Gladi bersih demo & verifikasi pengumpulan',
        description:
          'Latih transisi pembicara dan unggah arsip laporan PDF + tautan repositori sebelum 23:59 WIB.',
        estimatedMinutes: 120,
        priority: 'medium',
        completed: false,
      },
    ],
  },
  'task-2': {
    taskId: 'task-2',
    summary:
      'Langkah sistematis pengujian SQL injection di lingkungan lab lokal serta dokumentasi mitigasinya.',
    estimatedTotalHours: 6,
    tips: [
      'Jalankan seluruh payload hanya pada server lab lokal yang terisolasi.',
      'Sertakan perbandingan query rentan vs prepared statement pada laporan.',
    ],
    updatedAt: 'Contoh awal',
    model: 'gemini-3.5-flash-lite',
    items: [
      {
        id: 'st-2-1',
        step: 1,
        title: 'Siapkan lingkungan lab lokal & pemetaan input',
        description:
          'Jalankan target lokal dan identifikasi seluruh parameter form/URL yang berinteraksi dengan query SQL.',
        estimatedMinutes: 60,
        priority: 'high',
        completed: false,
      },
      {
        id: 'st-2-2',
        step: 2,
        title: 'Eksekusi skenario uji SQL injection',
        description:
          'Uji payload error-based dan boolean-based untuk membuktikan celah serta catat log respons.',
        estimatedMinutes: 120,
        priority: 'high',
        completed: false,
      },
      {
        id: 'st-2-3',
        step: 3,
        title: 'Terapkan perbaikan parameterized query',
        description:
          'Ubah query string concatenation menjadi prepared statements dan verifikasi celah tertutup.',
        estimatedMinutes: 90,
        priority: 'medium',
        completed: false,
      },
      {
        id: 'st-2-4',
        step: 4,
        title: 'Tulis laporan temuan & rekomendasi mitigasi',
        description:
          'Susun analisis tingkat risiko CVSS, bukti tangkapan layar, dan daftar kontrol keamanan.',
        estimatedMinutes: 90,
        priority: 'medium',
        completed: false,
      },
    ],
  },
};

export const INITIAL_AI_HISTORY: AiHistoryEntry[] = [
  {
    id: 'hist-1',
    type: 'Analisis Prioritas',
    title: 'Prioritas 5 Tugas Aktif Semester 5',
    summary:
      'Fokus utama diarahkan pada IF501 (92.50, Kritis) dan IF502 (67.50, Tinggi) sebelum koordinasi presentasi kelompok IF503.',
    model: 'gemini-3.5-flash-lite',
    timestamp: 'Seed Demo TaskWise AI',
  },
  {
    id: 'hist-2',
    type: 'Breakdown Subtugas',
    title: 'Laporan Akhir & Demo Proyek Web (IF501)',
    summary:
      'Dipecah menjadi 4 tahapan eksekusi mulai dari pengujian end-to-end hingga gladi bersih demo berdurasi 8 jam total.',
    model: 'gemini-3.5-flash-lite',
    timestamp: 'Seed Demo TaskWise AI',
  },
];

