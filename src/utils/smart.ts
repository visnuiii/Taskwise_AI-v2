import type {
  AccentColor,
  PriorityLevel,
  SmartCalculationItem,
  SmartCriterion,
  SmartScoreValues,
  Task,
  TaskStatus,
} from '../types';

export const MIN_SMART_SCORE = 1;
export const MAX_SMART_SCORE = 5;
const SCORE_RANGE = MAX_SMART_SCORE - MIN_SMART_SCORE;

// Exact SMART criteria, weights, and 1-5 Indonesian scales from visnuiii/Taskwise-AI_ SmartCriteriaSeeder.php
export const SMART_CRITERIA: SmartCriterion[] = [
  {
    code: 'C1',
    name: 'Deadline / Urgensi',
    description: 'Seberapa dekat batas waktu pengumpulan tugas.',
    type: 'benefit',
    weight: 0.35,
    color: 'critical',
    scales: [
      { score: 1, label: '> 14 hari', description: 'Sangat longgar, masih lebih dari dua minggu.' },
      { score: 2, label: '8–14 hari', description: 'Cukup longgar, sekitar satu hingga dua minggu.' },
      { score: 3, label: '4–7 hari', description: 'Sedang, tersisa kurang dari seminggu.' },
      { score: 4, label: '2–3 hari', description: 'Mendesak, tersisa beberapa hari lagi.' },
      { score: 5, label: '≤ 24 jam', description: 'Sangat mendesak, jatuh tempo hari ini atau besok.' },
    ],
  },
  {
    code: 'C2',
    name: 'Bobot Nilai',
    description: 'Besarnya kontribusi tugas terhadap nilai akhir mata kuliah.',
    type: 'benefit',
    weight: 0.25,
    color: 'high',
    scales: [
      { score: 1, label: '< 5%', description: 'Pengaruh sangat kecil terhadap nilai akhir.' },
      { score: 2, label: '5–9%', description: 'Tugas latihan rutin atau kuis ringan.' },
      { score: 3, label: '10–19%', description: 'Tugas terstruktur atau praktikum menengah.' },
      { score: 4, label: '20–29%', description: 'Komponen besar seperti proyek atau UTS.' },
      { score: 5, label: '≥ 30%', description: 'Komponen krusial penentu nilai akhir mata kuliah.' },
    ],
  },
  {
    code: 'C3',
    name: 'Kompleksitas',
    description: 'Tingkat kesulitan teknis atau kedalaman analisis tugas.',
    type: 'benefit',
    weight: 0.15,
    color: 'medium',
    scales: [
      { score: 1, label: 'Sangat ringan', description: 'Bisa dikerjakan langsung dalam satu langkah.' },
      { score: 2, label: 'Ringan', description: 'Butuh pemahaman dasar tanpa riset berat.' },
      { score: 3, label: 'Menengah', description: 'Perlu referensi, analisis, atau debugging ringan.' },
      { score: 4, label: 'Tinggi', description: 'Melibatkan integrasi beberapa konsep atau modul.' },
      { score: 5, label: 'Sangat tinggi', description: 'Proyek besar, riset mendalam, atau multi-komponen.' },
    ],
  },
  {
    code: 'C4',
    name: 'Estimasi Waktu',
    description: 'Perkiraan total jam fokus yang diperlukan hingga selesai.',
    type: 'benefit',
    weight: 0.15,
    color: 'ai-violet',
    scales: [
      { score: 1, label: '< 1 jam', description: 'Selesai dalam satu sesi singkat.' },
      { score: 2, label: '1–2 jam', description: 'Butuh satu sesi belajar fokus.' },
      { score: 3, label: '3–5 jam', description: 'Memerlukan sekitar setengah hari pengerjaan.' },
      { score: 4, label: '6–10 jam', description: 'Perlu dicicil dalam beberapa sesi kerja.' },
      { score: 5, label: '> 10 jam', description: 'Butuh perencanaan bertahap beberapa hari.' },
    ],
  },
  {
    code: 'C5',
    name: 'Dampak Tim',
    description: 'Seberapa besar keterlambatan tugas menghambat anggota kelompok lain.',
    type: 'benefit',
    weight: 0.10,
    color: 'success',
    scales: [
      { score: 1, label: 'Mandiri penuh', description: 'Hanya memengaruhi diri sendiri.' },
      { score: 2, label: 'Koordinasi ringan', description: 'Tugas individu dengan diskusi singkat.' },
      { score: 3, label: 'Berbagi hasil', description: 'Output dipakai sebagai bahan diskusi kelompok.' },
      { score: 4, label: 'Menghambat sebagian', description: 'Keterlambatan menunda bagian anggota tim lain.' },
      { score: 5, label: 'Kritis bagi tim', description: 'Jalur utama presentasi atau proyek kelompok.' },
    ],
  },
];

export function calculateSmartBreakdown(scores: SmartScoreValues): {
  smartScore: number;
  priority: PriorityLevel;
  items: SmartCalculationItem[];
} {
  let totalWeighted = 0;

  const items: SmartCalculationItem[] = SMART_CRITERIA.map((criterion) => {
    const raw = Math.max(
      MIN_SMART_SCORE,
      Math.min(MAX_SMART_SCORE, Math.round(scores[criterion.code] ?? 1))
    );
    const utility =
      criterion.type === 'cost'
        ? (MAX_SMART_SCORE - raw) / SCORE_RANGE
        : (raw - MIN_SMART_SCORE) / SCORE_RANGE;
    const utilityRounded = Math.round(utility * 10000) / 10000;
    const weightedRounded =
      Math.round(criterion.weight * utilityRounded * 10000) / 10000;
    totalWeighted += weightedRounded;

    return {
      code: criterion.code,
      name: criterion.name,
      weight: criterion.weight,
      rawValue: raw,
      utilityValue: utilityRounded,
      weightedValue: weightedRounded,
    };
  });

  const smartScore = Math.round(totalWeighted * 100 * 100) / 100;
  return {
    smartScore,
    priority: getPriorityLevel(smartScore),
    items,
  };
}

export function calculateSmartScore(scores: SmartScoreValues): number {
  return calculateSmartBreakdown(scores).smartScore;
}

// Exact thresholds from visnuiii/Taskwise-AI_ SmartCalculator.php
export function getPriorityLevel(score: number): PriorityLevel {
  if (score >= 75) return 'Kritis';
  if (score >= 50) return 'Tinggi';
  if (score >= 25) return 'Sedang';
  return 'Rendah';
}

export function getPriorityStyles(priority: PriorityLevel): {
  badge: string;
  text: string;
  bar: string;
  border: string;
} {
  switch (priority) {
    case 'Kritis':
      return {
        badge: 'bg-critical-tint border border-critical/30 text-critical',
        text: 'text-critical',
        bar: 'bg-critical',
        border: 'border-critical/40',
      };
    case 'Tinggi':
      return {
        badge: 'bg-high-tint border border-high/30 text-high',
        text: 'text-high',
        bar: 'bg-high',
        border: 'border-high/40',
      };
    case 'Sedang':
      return {
        badge: 'bg-medium-tint border border-medium/30 text-medium',
        text: 'text-medium',
        bar: 'bg-medium',
        border: 'border-medium/40',
      };
    default:
      return {
        badge: 'bg-low-tint text-low',
        text: 'text-low',
        bar: 'bg-low',
        border: 'border-border',
      };
  }
}

export function getPriorityBadgeSimple(priority: PriorityLevel): string {
  switch (priority) {
    case 'Kritis':
      return 'bg-critical-tint text-critical';
    case 'Tinggi':
      return 'bg-high-tint text-high';
    case 'Sedang':
      return 'bg-medium-tint text-medium';
    default:
      return 'bg-low-tint text-low';
  }
}

export function getStatusBadge(status: TaskStatus): string {
  switch (status) {
    case 'Selesai':
      return 'bg-success-tint text-success';
    case 'Dikerjakan':
      return 'bg-medium-tint text-medium';
    default:
      return 'bg-low-tint text-on-surface-secondary';
  }
}

export function getNextStatus(status: TaskStatus): TaskStatus {
  if (status === 'Belum Mulai') return 'Dikerjakan';
  if (status === 'Dikerjakan') return 'Selesai';
  return 'Belum Mulai';
}

export function getAccentClasses(accent: AccentColor): {
  dot: string;
  text: string;
  bar: string;
  hoverBorder: string;
  hex: string;
} {
  switch (accent) {
    case 'medium':
      return {
        dot: 'bg-medium',
        text: 'text-medium',
        bar: 'bg-medium',
        hoverBorder: 'hover:border-medium/50',
        hex: '#38bdf8',
      };
    case 'ai-violet':
      return {
        dot: 'bg-ai-violet',
        text: 'text-ai-violet-text',
        bar: 'bg-ai-violet',
        hoverBorder: 'hover:border-ai-violet/50',
        hex: '#6366f1',
      };
    case 'success':
      return {
        dot: 'bg-success',
        text: 'text-success',
        bar: 'bg-success',
        hoverBorder: 'hover:border-success/50',
        hex: '#10b981',
      };
    case 'high':
      return {
        dot: 'bg-high',
        text: 'text-high',
        bar: 'bg-high',
        hoverBorder: 'hover:border-high/50',
        hex: '#f59e0b',
      };
    case 'crimson':
      return {
        dot: 'bg-crimson',
        text: 'text-crimson-text',
        bar: 'bg-crimson',
        hoverBorder: 'hover:border-crimson/50',
        hex: '#ef4444',
      };
    default:
      return {
        dot: 'bg-on-surface-secondary',
        text: 'text-on-surface-secondary',
        bar: 'bg-success',
        hoverBorder: 'hover:border-on-surface-muted',
        hex: '#94a3b8',
      };
  }
}

// WIB (Asia/Jakarta) date/time utilities imported from visnuiii/Taskwise-AI_
const wibDateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const wibDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const wibPartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatDateTimeWIB(iso: string | null | undefined): string {
  if (!iso) return 'Tanpa tenggat';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Tanggal tidak valid';
  return `${wibDateTimeFormatter.format(date)} WIB`;
}

export function formatDateWIB(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return wibDateFormatter.format(date);
}

export function toDateTimeLocalWib(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = wibPartsFormatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  if (!map.year || !map.month || !map.day || !map.hour || !map.minute) return '';
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
}

export function fromDateTimeLocalWib(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return new Date(Date.now() + 7 * 86_400_000).toISOString();
  return `${trimmed}:00+07:00`;
}

export function formatTimestampNow(): string {
  return formatDateTimeWIB(new Date().toISOString());
}

export function formatTodayLabelWIB(): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
}

export function nowWibIso(): string {
  const local = toDateTimeLocalWib(new Date().toISOString());
  const secs = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    second: '2-digit',
  }).format(new Date());
  if (!local) return new Date().toISOString();
  return `${local}:${secs.padStart(2, '0')}+07:00`;
}

export function getWibDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = wibPartsFormatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  if (!map.year || !map.month || !map.day) return null;
  return `${map.year}-${map.month}-${map.day}`;
}

const wibShortDayFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'short',
});

const wibDayMonthFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
});

const wibTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatWibShortWeekday(date: Date): string {
  return wibShortDayFormatter.format(date).replace('.', '');
}

export function formatWibDayMonth(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '-';
  return wibDayMonthFormatter.format(d);
}

export function formatWibClock(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${wibTimeFormatter.format(d)} WIB`;
}

export function isTaskOverdue(task: Task): boolean {
  if (task.status === 'Selesai' || !task.dueDate) return false;
  const ts = new Date(task.dueDate).getTime();
  return !Number.isNaN(ts) && ts < Date.now();
}

export function isTaskDueSoon(task: Task): boolean {
  if (task.status === 'Selesai' || !task.dueDate) return false;
  const ts = new Date(task.dueDate).getTime();
  if (Number.isNaN(ts)) return false;
  const diff = ts - Date.now();
  return diff >= 0 && diff <= 72 * 3_600_000;
}

// Auto-suggest SMART scores from metadata (exact logic from visnuiii/Taskwise-AI_ lib/smart.ts)
export function suggestScoresFromMetadata(input: {
  deadlineLocalWib: string;
  gradeWeightPercent: string;
  estimatedHours: string;
  isTeamTask: boolean;
}): Partial<SmartScoreValues> {
  const suggestions: Partial<SmartScoreValues> = {
    C5: input.isTeamTask ? 4 : 1,
  };

  if (input.deadlineLocalWib.trim()) {
    const deadlineIso = fromDateTimeLocalWib(input.deadlineLocalWib);
    const deadlineMs = new Date(deadlineIso).getTime();
    if (!Number.isNaN(deadlineMs)) {
      const diffHours = (deadlineMs - Date.now()) / 3_600_000;
      if (diffHours <= 24) suggestions.C1 = 5;
      else if (diffHours <= 72) suggestions.C1 = 4;
      else if (diffHours <= 168) suggestions.C1 = 3;
      else if (diffHours <= 336) suggestions.C1 = 2;
      else suggestions.C1 = 1;
    }
  }

  if (input.gradeWeightPercent.trim() !== '') {
    const weight = Number(input.gradeWeightPercent);
    if (!Number.isNaN(weight) && weight >= 0) {
      if (weight >= 30) suggestions.C2 = 5;
      else if (weight >= 20) suggestions.C2 = 4;
      else if (weight >= 10) suggestions.C2 = 3;
      else if (weight >= 5) suggestions.C2 = 2;
      else suggestions.C2 = 1;
    }
  }

  if (input.estimatedHours.trim() !== '') {
    const hours = Number(input.estimatedHours);
    if (!Number.isNaN(hours) && hours >= 0) {
      if (hours > 10) suggestions.C4 = 5;
      else if (hours >= 6) suggestions.C4 = 4;
      else if (hours >= 3) suggestions.C4 = 3;
      else if (hours >= 1) suggestions.C4 = 2;
      else suggestions.C4 = 1;
    }
  }

  return suggestions;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
