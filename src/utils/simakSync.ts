import type {
  AccentColor,
  Course,
  SimakSubmissionStatus,
  SimakTaskLink,
  SyncLogEntry,
  SyncMode,
  Task,
} from '../types';
import {
  nowWibIso,
  suggestScoresFromMetadata,
  toDateTimeLocalWib,
} from './smart';

export interface RawSimakCourseRow {
  idjadwal?: string | number;
  kodemk?: string;
  namamk?: string;
  sks?: number | string;
  kelas?: string;
  hari?: string;
  jam_mulai?: string;
  jam_selesai?: string;
  ruang?: string;
  dosen_nama?: string;
  tugas?: RawSimakTaskRow[];
}

export interface RawSimakSubmission {
  file_path?: string | null;
  catatan_mhs?: string | null;
  nilai?: string | number | null;
}

export interface RawSimakTaskLink {
  label?: string;
  url?: string;
}

export interface RawSimakTaskRow {
  id?: string | number;
  ke?: number | string;
  judul?: string;
  deskripsi?: string;
  tgl_deadline?: string | null;
  links?: RawSimakTaskLink[];
  referenceLinks?: RawSimakTaskLink[];
  reference_links?: RawSimakTaskLink[];
  referensi?: RawSimakTaskLink[];
  pengumpulan?: RawSimakSubmission | null;
}

export interface RawSimakPayload {
  mahasiswa?: {
    nama?: string;
    nim?: string;
  } | null;
  rows?: RawSimakCourseRow[];
  details?: Record<string, { tugas?: RawSimakTaskRow[] } | RawSimakTaskRow[]>;
  fetchedAt?: string;
}

export interface NormalizedSimakCourse {
  externalId: string;
  code: string;
  name: string;
  lecturer: string;
  sks: number;
  idjadwal: string;
  kelas: string;
  hari: string;
  jamMulai: string;
  jamSelesai: string;
  ruang: string;
}

export interface NormalizedSimakTask {
  externalId: string;
  courseCode: string;
  title: string;
  shortTitle: string;
  description: string;
  dueDate: string; // ISO WIB or ''
  pertemuan: number | null;
  referenceLinks: SimakTaskLink[];
  submissionStatus: SimakSubmissionStatus;
  submissionUrl: string | null;
  submissionNote: string | null;
  grade: string | number | null;
  remoteHash: string;
}

export interface CourseDiffItem {
  action: 'new' | 'update' | 'unchanged';
  course: Course;
  existingId?: string;
  changes: string[];
}

export interface TaskDiffItem {
  action: 'new' | 'update' | 'unchanged';
  task: Task;
  existingId?: string;
  changes: string[];
}

export interface SimakDiffPreview {
  studentLabel: string;
  syncedAt: string;
  courses: {
    added: CourseDiffItem[];
    updated: CourseDiffItem[];
    unchanged: CourseDiffItem[];
  };
  tasks: {
    added: TaskDiffItem[];
    updated: TaskDiffItem[];
    unchanged: TaskDiffItem[];
  };
  manualTaskCount: number;
}

const ACCENT_CYCLE: Array<{ accent: AccentColor; hex: string }> = [
  { accent: 'medium', hex: '#38bdf8' },
  { accent: 'ai-violet', hex: '#6366f1' },
  { accent: 'success', hex: '#10b981' },
  { accent: 'high', hex: '#f59e0b' },
  { accent: 'crimson', hex: '#ef4444' },
  { accent: 'low', hex: '#94a3b8' },
];

export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 2000);
    }
    return null;
  } catch {
    return null;
  }
}

export interface ReferenceLinkVisualMeta {
  icon: string;
  typeLabel: string;
  accentClass: string;
}

export function getReferenceLinkVisualMeta(
  link: SimakTaskLink
): ReferenceLinkVisualMeta {
  const rawUrl = (link.url ?? '').toLowerCase();
  const label = (link.label ?? '').toLowerCase();

  let hostname = '';
  let pathname = '';
  try {
    const parsed = new URL(link.url);
    hostname = parsed.hostname.toLowerCase();
    pathname = parsed.pathname.toLowerCase();
  } catch {
    pathname = rawUrl;
  }

  if (pathname.endsWith('.pdf')) {
    return { icon: 'picture_as_pdf', typeLabel: 'PDF', accentClass: 'text-crimson-text' };
  }
  if (
    hostname.includes('docs.google.com') && pathname.includes('/spreadsheets') ||
    /\.(xlsx?|csv|tsv)$/.test(pathname) ||
    label.includes('dataset') ||
    label.includes('spreadsheet') ||
    label.includes('excel')
  ) {
    return { icon: 'table_chart', typeLabel: 'Dataset / Sheet', accentClass: 'text-success' };
  }
  if (
    (hostname.includes('docs.google.com') && pathname.includes('/document')) ||
    /\.(docx?|rtf|odt)$/.test(pathname) ||
    label.includes('template') ||
    label.includes('dokumen')
  ) {
    return { icon: 'description', typeLabel: 'Dokumen', accentClass: 'text-medium' };
  }
  if (
    (hostname.includes('docs.google.com') && pathname.includes('/presentation')) ||
    /\.(pptx?|key)$/.test(pathname) ||
    label.includes('slide') ||
    label.includes('presentasi')
  ) {
    return { icon: 'slideshow', typeLabel: 'Presentasi', accentClass: 'text-high' };
  }
  if (
    hostname.includes('drive.google.com') ||
    hostname.includes('dropbox.com') ||
    hostname.includes('onedrive.live.com') ||
    hostname.includes('1drv.ms')
  ) {
    return { icon: 'cloud', typeLabel: 'Cloud Drive', accentClass: 'text-ai-violet-text' };
  }
  if (
    hostname.includes('github.com') ||
    hostname.includes('gitlab.com') ||
    hostname.includes('colab.research.google.com') ||
    hostname.includes('kaggle.com')
  ) {
    return { icon: 'code', typeLabel: 'Repo / Notebook', accentClass: 'text-on-surface' };
  }
  if (
    hostname.includes('youtube.com') ||
    hostname.includes('youtu.be') ||
    hostname.includes('vimeo.com') ||
    /\.(mp4|mov|webm)$/.test(pathname)
  ) {
    return { icon: 'play_circle', typeLabel: 'Video', accentClass: 'text-crimson-text' };
  }
  if (/\.(zip|rar|7z|tar|gz)$/.test(pathname)) {
    return { icon: 'folder_zip', typeLabel: 'Arsip', accentClass: 'text-high' };
  }
  return { icon: 'link', typeLabel: 'Tautan', accentClass: 'text-medium' };
}

export function getTaskReferenceLinks(task: Task | null | undefined): SimakTaskLink[] {
  if (!task) return [];
  const source =
    Array.isArray(task.referenceLinks) && task.referenceLinks.length > 0
      ? task.referenceLinks
      : Array.isArray(task.externalMeta?.links)
        ? task.externalMeta.links
        : [];
  const seen = new Set<string>();
  const out: SimakTaskLink[] = [];
  for (const item of source) {
    const url = sanitizeHttpUrl(item?.url);
    if (!url) continue;
    const label = (item?.label ?? '').toString().trim() || url;
    const key = `${label}\u0000${url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ label, url });
  }
  return out;
}

export function mergeReferenceLinks(
  existingLinks: SimakTaskLink[],
  incomingLinks: SimakTaskLink[]
): {
  merged: SimakTaskLink[];
  added: SimakTaskLink[];
  labelChanges: Array<{ from: string; to: string; url: string }>;
  urlChanges: Array<{ label: string; from: string; to: string }>;
  retainedOld: SimakTaskLink[];
  hasChanges: boolean;
} {
  const existing = existingLinks.map((l) => ({
    label: (l.label ?? '').trim() || l.url,
    url: l.url.trim(),
  }));
  const incoming = incomingLinks.map((l) => ({
    label: (l.label ?? '').trim() || l.url,
    url: l.url.trim(),
  }));

  const usedExistingIdx = new Set<number>();
  const merged: SimakTaskLink[] = [];
  const added: SimakTaskLink[] = [];
  const labelChanges: Array<{ from: string; to: string; url: string }> = [];
  const urlChanges: Array<{ label: string; from: string; to: string }> = [];

  for (const inc of incoming) {
    // 1. Exact match (both label and URL)
    const exactIdx = existing.findIndex(
      (ex, i) => !usedExistingIdx.has(i) && ex.label === inc.label && ex.url === inc.url
    );
    if (exactIdx !== -1) {
      usedExistingIdx.add(exactIdx);
      merged.push(inc);
      continue;
    }

    // 2. Same URL, label changed
    const sameUrlIdx = existing.findIndex(
      (ex, i) => !usedExistingIdx.has(i) && ex.url === inc.url
    );
    if (sameUrlIdx !== -1) {
      usedExistingIdx.add(sameUrlIdx);
      labelChanges.push({
        from: existing[sameUrlIdx].label,
        to: inc.label,
        url: inc.url,
      });
      merged.push(inc);
      continue;
    }

    // 3. Same label (case-insensitive), URL changed
    const incLabelKey = inc.label.toLowerCase();
    const sameLabelIdx = existing.findIndex(
      (ex, i) => !usedExistingIdx.has(i) && ex.label.toLowerCase() === incLabelKey
    );
    if (sameLabelIdx !== -1) {
      usedExistingIdx.add(sameLabelIdx);
      urlChanges.push({
        label: inc.label,
        from: existing[sameLabelIdx].url,
        to: inc.url,
      });
      merged.push(inc);
      continue;
    }

    // 4. Brand-new link
    added.push(inc);
    merged.push(inc);
  }

  // Never recklessly delete old links missing from latest SIMAK payload
  const retainedOld: SimakTaskLink[] = [];
  existing.forEach((ex, i) => {
    if (!usedExistingIdx.has(i)) {
      retainedOld.push(ex);
      merged.push(ex);
    }
  });

  const hasChanges =
    added.length > 0 || labelChanges.length > 0 || urlChanges.length > 0;

  return {
    merged,
    added,
    labelChanges,
    urlChanges,
    retainedOld,
    hasChanges,
  };
}

function normalizeDeadlineIso(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Accept "YYYY-MM-DD HH:mm:ss" as WIB (+07:00)
  const sqlMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?$/);
  if (sqlMatch) {
    const secs = sqlMatch[3] ?? '00';
    return `${sqlMatch[1]}T${sqlMatch[2]}:${secs}+07:00`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  return trimmed;
}

function slugId(input: string, fallback: string): string {
  const cleaned = input
    .trim()
    .replace(/[^a-zA-Z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

function simpleHash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 33) ^ input.charCodeAt(i);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function resolveSubmissionStatus(
  hasSubmission: boolean,
  dueDateIso: string
): SimakSubmissionStatus {
  if (hasSubmission) return 'Sudah Dikumpulkan';
  if (dueDateIso) {
    const dueMs = new Date(dueDateIso).getTime();
    if (!Number.isNaN(dueMs) && dueMs < Date.now()) {
      return 'Terlambat';
    }
  }
  return 'Belum Dikerjakan';
}

function buildShortTitle(title: string): string {
  const clean = title.trim();
  return clean.length > 36 ? `${clean.slice(0, 34)}…` : clean;
}

export function normalizeSimakPayload(input: unknown): {
  ok: true;
  studentLabel: string;
  courses: NormalizedSimakCourse[];
  tasks: NormalizedSimakTask[];
} | {
  ok: false;
  error: string;
} {
  if (!input || typeof input !== 'object') {
    return {
      ok: false,
      error: 'Format JSON tidak valid. Pastikan berisi objek atau array data kelas SIMAK.',
    };
  }

  let rows: RawSimakCourseRow[] = [];
  let details: Record<string, { tugas?: RawSimakTaskRow[] } | RawSimakTaskRow[]> = {};
  let studentLabel = 'Mahasiswa UNIKMA';

  if (Array.isArray(input)) {
    rows = input as RawSimakCourseRow[];
  } else {
    const obj = input as RawSimakPayload & { data?: RawSimakPayload };
    const root = obj.rows || obj.details ? obj : obj.data ?? obj;

    if (root.mahasiswa?.nama || root.mahasiswa?.nim) {
      const nama = root.mahasiswa?.nama?.trim() ?? '';
      const nim = root.mahasiswa?.nim?.trim() ?? '';
      studentLabel = [nama, nim ? `NIM ${nim}` : ''].filter(Boolean).join(' • ') || studentLabel;
    }

    if (Array.isArray(root.rows)) {
      rows = root.rows;
    } else if (Array.isArray((root as { kelas?: RawSimakCourseRow[] }).kelas)) {
      rows = (root as { kelas: RawSimakCourseRow[] }).kelas;
    }

    if (root.details && typeof root.details === 'object') {
      details = root.details;
    }
  }

  if (rows.length === 0) {
    return {
      ok: false,
      error:
        'Tidak ditemukan daftar kelas pada data JSON. Pastikan payload memuat field "rows" dari endpoint mhs/kelas.',
    };
  }

  const courses: NormalizedSimakCourse[] = [];
  const tasks: NormalizedSimakTask[] = [];
  const seenCourseExt = new Set<string>();
  const seenTaskExt = new Set<string>();

  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const idjadwal = row.idjadwal !== undefined && row.idjadwal !== null ? String(row.idjadwal).trim() : '';
    const codeRaw = (row.kodemk ?? '').toString().trim().toUpperCase();
    const nameRaw = (row.namamk ?? '').toString().trim();
    if (!codeRaw && !nameRaw) continue;

    const code = (codeRaw || slugId(nameRaw, 'MK')).slice(0, 24);
    const name = (nameRaw || code).slice(0, 160);
    const externalId = idjadwal
      ? `simak_kelas_${slugId(idjadwal, code)}`
      : `simak_mk_${slugId(code, 'mk')}`;

    if (!seenCourseExt.has(externalId)) {
      seenCourseExt.add(externalId);
      const sksNum = Math.round(Number(row.sks));
      courses.push({
        externalId,
        code,
        name,
        lecturer: (row.dosen_nama ?? 'Dosen Pengampu').toString().trim().slice(0, 160) || 'Dosen Pengampu',
        sks: Number.isNaN(sksNum) || sksNum < 1 ? 3 : Math.min(10, sksNum),
        idjadwal,
        kelas: (row.kelas ?? '').toString().trim().slice(0, 24),
        hari: (row.hari ?? '').toString().trim().slice(0, 24),
        jamMulai: (row.jam_mulai ?? '').toString().trim().slice(0, 16),
        jamSelesai: (row.jam_selesai ?? '').toString().trim().slice(0, 16),
        ruang: (row.ruang ?? '').toString().trim().slice(0, 48),
      });
    }

    const detailEntry =
      (idjadwal ? details[idjadwal] : undefined) ??
      details[code] ??
      undefined;
    const rawTasks: RawSimakTaskRow[] = Array.isArray(row.tugas)
      ? row.tugas
      : Array.isArray(detailEntry)
        ? detailEntry
        : Array.isArray(detailEntry?.tugas)
          ? detailEntry.tugas
          : [];

    for (const rawTask of rawTasks) {
      if (!rawTask || typeof rawTask !== 'object') continue;
      const title = (rawTask.judul ?? '').toString().trim().slice(0, 240);
      if (!title) continue;

      const pertemuanNum = Number(rawTask.ke);
      const pertemuan =
        rawTask.ke !== undefined && rawTask.ke !== null && !Number.isNaN(pertemuanNum) && pertemuanNum > 0
          ? Math.round(pertemuanNum)
          : null;

      const taskExtId =
        rawTask.id !== undefined && rawTask.id !== null && String(rawTask.id).trim() !== ''
          ? `simak_tugas_${slugId(String(rawTask.id), 't')}`
          : `simak_tugas_h_${simpleHash(`${code}|${pertemuan ?? 0}|${title.toLowerCase()}`)}`;

      if (seenTaskExt.has(taskExtId)) continue;
      seenTaskExt.add(taskExtId);

      const description = (rawTask.deskripsi ?? '').toString().trim().slice(0, 2000);
      const dueDate = normalizeDeadlineIso(rawTask.tgl_deadline);

      const rawLinkSources: RawSimakTaskLink[] = [
        ...(Array.isArray(rawTask.referenceLinks) ? rawTask.referenceLinks : []),
        ...(Array.isArray(rawTask.reference_links) ? rawTask.reference_links : []),
        ...(Array.isArray(rawTask.referensi) ? rawTask.referensi : []),
        ...(Array.isArray(rawTask.links) ? rawTask.links : []),
      ];

      const seenLinks = new Set<string>();
      const referenceLinks: SimakTaskLink[] = [];
      for (const l of rawLinkSources) {
        const url = sanitizeHttpUrl(l?.url);
        if (!url) continue;
        // Preserve original label from SIMAK without altering casing
        const label = (l?.label ?? '').toString().trim() || url;
        const key = `${label}\u0000${url}`;
        if (seenLinks.has(key)) continue;
        seenLinks.add(key);
        referenceLinks.push({ label, url });
      }

      const pengumpulan = rawTask.pengumpulan && typeof rawTask.pengumpulan === 'object'
        ? rawTask.pengumpulan
        : null;
      const hasSubmission = Boolean(pengumpulan);
      const submissionStatus = resolveSubmissionStatus(hasSubmission, dueDate);
      const submissionUrl = sanitizeHttpUrl(pengumpulan?.file_path ?? null);
      const submissionNote = pengumpulan?.catatan_mhs
        ? String(pengumpulan.catatan_mhs).trim().slice(0, 600)
        : null;
      const grade =
        pengumpulan && pengumpulan.nilai !== null && pengumpulan.nilai !== undefined && String(pengumpulan.nilai).trim() !== ''
          ? (typeof pengumpulan.nilai === 'number' ? pengumpulan.nilai : String(pengumpulan.nilai).trim().slice(0, 24))
          : null;

      const remoteHash = simpleHash(
        JSON.stringify({
          title,
          description,
          dueDate,
          pertemuan,
          referenceLinks,
          submissionStatus,
          submissionUrl,
          submissionNote,
          grade,
        })
      );

      tasks.push({
        externalId: taskExtId,
        courseCode: code,
        title,
        shortTitle: buildShortTitle(title),
        description,
        dueDate,
        pertemuan,
        referenceLinks,
        submissionStatus,
        submissionUrl,
        submissionNote,
        grade,
        remoteHash,
      });
    }
  }

  return {
    ok: true,
    studentLabel,
    courses,
    tasks,
  };
}

export function computeSimakDiff(
  normalized: {
    studentLabel: string;
    courses: NormalizedSimakCourse[];
    tasks: NormalizedSimakTask[];
  },
  existingCourses: Course[],
  existingTasks: Task[]
): SimakDiffPreview {
  const syncedAt = nowWibIso();
  const existingCourseByExt = new Map<string, Course>();
  const existingCourseByCode = new Map<string, Course>();

  for (const c of existingCourses) {
    if (c.externalId) existingCourseByExt.set(c.externalId, c);
    existingCourseByCode.set(c.code.toUpperCase(), c);
  }

  const existingTaskByExt = new Map<string, Task>();
  for (const t of existingTasks) {
    if (t.externalId) existingTaskByExt.set(t.externalId, t);
  }

  const addedCourses: CourseDiffItem[] = [];
  const updatedCourses: CourseDiffItem[] = [];
  const unchangedCourses: CourseDiffItem[] = [];

  normalized.courses.forEach((nc, idx) => {
    const matchByExt = existingCourseByExt.get(nc.externalId);
    const matchByCode = !matchByExt ? existingCourseByCode.get(nc.code.toUpperCase()) : undefined;

    // Never overwrite manual course if user already created one with the same code
    if (!matchByExt && matchByCode && matchByCode.source !== 'simak') {
      unchangedCourses.push({
        action: 'unchanged',
        course: matchByCode,
        existingId: matchByCode.id,
        changes: ['Mata kuliah manual dipertahankan'],
      });
      return;
    }

    const match = matchByExt ?? matchByCode;
    if (!match) {
      const palette = ACCENT_CYCLE[(existingCourses.length + idx) % ACCENT_CYCLE.length];
      addedCourses.push({
        action: 'new',
        course: {
          id: `course-${nc.externalId}`,
          code: nc.code,
          name: nc.name,
          lecturer: nc.lecturer,
          sks: nc.sks,
          accentColor: palette.accent,
          hexColor: palette.hex,
          source: 'simak',
          externalId: nc.externalId,
          externalMeta: {
            idjadwal: nc.idjadwal,
            kelas: nc.kelas,
            hari: nc.hari,
            jamMulai: nc.jamMulai,
            jamSelesai: nc.jamSelesai,
            ruang: nc.ruang,
            syncedAt,
          },
        },
        changes: ['Mata kuliah baru dari SIMAK'],
      });
      return;
    }

    const changes: string[] = [];
    if (match.name !== nc.name) changes.push('Nama MK berubah');
    if (match.lecturer !== nc.lecturer) changes.push('Dosen pengampu berubah');
    if (match.sks !== nc.sks) changes.push('SKS berubah');
    if (match.externalMeta?.ruang !== nc.ruang || match.externalMeta?.hari !== nc.hari) {
      changes.push('Jadwal/ruang berubah');
    }

    if (changes.length === 0) {
      unchangedCourses.push({
        action: 'unchanged',
        course: match,
        existingId: match.id,
        changes: [],
      });
    } else {
      updatedCourses.push({
        action: 'update',
        existingId: match.id,
        course: {
          ...match,
          name: nc.name,
          lecturer: nc.lecturer,
          sks: nc.sks,
          source: 'simak',
          externalId: nc.externalId,
          externalMeta: {
            idjadwal: nc.idjadwal,
            kelas: nc.kelas,
            hari: nc.hari,
            jamMulai: nc.jamMulai,
            jamSelesai: nc.jamSelesai,
            ruang: nc.ruang,
            syncedAt,
          },
        },
        changes,
      });
    }
  });

  const addedTasks: TaskDiffItem[] = [];
  const updatedTasks: TaskDiffItem[] = [];
  const unchangedTasks: TaskDiffItem[] = [];

  for (const nt of normalized.tasks) {
    const existing = existingTaskByExt.get(nt.externalId);
    const dueForDisplay = nt.dueDate || syncedAt;

    if (!existing) {
      const deadlineLocal = nt.dueDate ? toDateTimeLocalWib(nt.dueDate) : '';
      const suggested = suggestScoresFromMetadata({
        deadlineLocalWib: deadlineLocal,
        gradeWeightPercent: '',
        estimatedHours: '',
        isTeamTask: false,
      });
      const isSubmitted = nt.submissionStatus === 'Sudah Dikumpulkan';

      addedTasks.push({
        action: 'new',
        task: {
          id: `task-${nt.externalId}`,
          title: nt.title,
          shortTitle: nt.shortTitle,
          description: nt.description,
          courseCode: nt.courseCode,
          dueDate: dueForDisplay,
          status: isSubmitted ? 'Selesai' : 'Belum Mulai',
          progress: isSubmitted ? 100 : 0,
          estimatedHours: null,
          isTeamTask: false,
          gradeWeightPercent: null,
          scores: {
            C1: suggested.C1 ?? 3,
            C2: 3,
            C3: 3,
            C4: 2,
            C5: 1,
          },
          createdAt: syncedAt,
          // Never fabricate completedAt when SIMAK does not provide a submission timestamp
          completedAt: null,
          source: 'simak',
          externalId: nt.externalId,
          referenceLinks: nt.referenceLinks,
          externalMeta: {
            pertemuan: nt.pertemuan,
            links: nt.referenceLinks,
            submissionStatus: nt.submissionStatus,
            submissionUrl: nt.submissionUrl,
            submissionNote: nt.submissionNote,
            grade: nt.grade,
            remoteHash: nt.remoteHash,
            syncedAt,
          },
        },
        changes: [
          nt.submissionStatus === 'Sudah Dikumpulkan'
            ? 'Tugas baru (sudah dikumpulkan di SIMAK)'
            : nt.submissionStatus === 'Terlambat'
              ? 'Tugas baru (terlambat di SIMAK)'
              : 'Tugas baru dari SIMAK',
          ...(nt.referenceLinks.length > 0
            ? [`${nt.referenceLinks.length} link referensi`]
            : []),
        ],
      });
      continue;
    }

    // Never touch manual tasks
    if (existing.source !== 'simak') {
      unchangedTasks.push({
        action: 'unchanged',
        existingId: existing.id,
        task: existing,
        changes: ['Tugas manual dipertahankan'],
      });
      continue;
    }

    const prevMeta = existing.externalMeta ?? {};
    const changes: string[] = [];
    const deadlineChanged = Boolean(nt.dueDate && existing.dueDate !== nt.dueDate);
    if (deadlineChanged) changes.push('Deadline berubah');
    if (prevMeta.submissionStatus !== nt.submissionStatus) {
      changes.push(
        `Status pengumpulan: ${prevMeta.submissionStatus ?? '-'} → ${nt.submissionStatus}`
      );
    }
    if (String(prevMeta.grade ?? '') !== String(nt.grade ?? '')) {
      changes.push(
        nt.grade !== null ? `Nilai diperbarui: ${nt.grade}` : 'Nilai berubah'
      );
    }
    if (existing.title !== nt.title) changes.push('Judul berubah');
    if (existing.description !== nt.description) changes.push('Deskripsi berubah');

    const prevLinks = getTaskReferenceLinks(existing);
    const linkMerge = mergeReferenceLinks(prevLinks, nt.referenceLinks);
    if (linkMerge.added.length > 0) {
      changes.push(
        `Link referensi baru: ${linkMerge.added.map((l) => l.label).join(', ')}`
      );
    }
    for (const lc of linkMerge.labelChanges) {
      changes.push(`Label link berubah: ${lc.from} → ${lc.to}`);
    }
    for (const uc of linkMerge.urlChanges) {
      changes.push(`URL link berubah: ${uc.label}`);
    }

    if (prevMeta.submissionUrl !== nt.submissionUrl || prevMeta.submissionNote !== nt.submissionNote) {
      changes.push('Data jawaban berubah');
    }

    if (changes.length === 0) {
      unchangedTasks.push({
        action: 'unchanged',
        existingId: existing.id,
        task: existing,
        changes: [],
      });
      continue;
    }

    if (linkMerge.retainedOld.length > 0) {
      changes.push(
        `Link lama dipertahankan: ${linkMerge.retainedOld.map((l) => l.label).join(', ')}`
      );
    }

    // Preserve user-tuned C2-C5 scores; refresh C1 only if deadline changed
    let nextScores = { ...existing.scores };
    if (deadlineChanged && nt.dueDate) {
      const suggested = suggestScoresFromMetadata({
        deadlineLocalWib: toDateTimeLocalWib(nt.dueDate),
        gradeWeightPercent: '',
        estimatedHours: '',
        isTeamTask: existing.isTeamTask,
      });
      if (suggested.C1) {
        nextScores = { ...nextScores, C1: suggested.C1 };
      }
    }

    const nextStatus =
      nt.submissionStatus === 'Sudah Dikumpulkan'
        ? 'Selesai'
        : existing.status === 'Selesai' && prevMeta.submissionStatus === 'Sudah Dikumpulkan'
          ? 'Belum Mulai'
          : existing.status;

    updatedTasks.push({
      action: 'update',
      existingId: existing.id,
      task: {
        ...existing,
        title: nt.title,
        shortTitle: nt.shortTitle,
        description: nt.description,
        dueDate: nt.dueDate || existing.dueDate,
        status: nextStatus,
        progress: nextStatus === 'Selesai' ? 100 : existing.progress,
        scores: nextScores,
        source: 'simak',
        externalId: nt.externalId,
        referenceLinks: linkMerge.merged,
        externalMeta: {
          pertemuan: nt.pertemuan,
          links: linkMerge.merged,
          submissionStatus: nt.submissionStatus,
          submissionUrl: nt.submissionUrl,
          submissionNote: nt.submissionNote,
          grade: nt.grade,
          remoteHash: nt.remoteHash,
          syncedAt,
        },
      },
      changes,
    });
  }

  const manualTaskCount = existingTasks.filter((t) => t.source !== 'simak').length;

  return {
    studentLabel: normalized.studentLabel,
    syncedAt,
    courses: {
      added: addedCourses,
      updated: updatedCourses,
      unchanged: unchangedCourses,
    },
    tasks: {
      added: addedTasks,
      updated: updatedTasks,
      unchanged: unchangedTasks,
    },
    manualTaskCount,
  };
}

export function buildSyncLogEntry(
  mode: SyncMode,
  diff: SimakDiffPreview
): SyncLogEntry {
  const tasksAdded = diff.tasks.added.length;
  const tasksUpdated = diff.tasks.updated.length;
  const tasksUnchanged = diff.tasks.unchanged.length;
  const coursesAdded = diff.courses.added.length;
  const coursesUpdated = diff.courses.updated.length;

  return {
    id: `sync-${Date.now()}`,
    mode,
    timestamp: diff.syncedAt,
    studentLabel: diff.studentLabel,
    coursesAdded,
    coursesUpdated,
    tasksAdded,
    tasksUpdated,
    tasksUnchanged,
    summary: `MK: +${coursesAdded} baru, ${coursesUpdated} diperbarui • Tugas: +${tasksAdded} baru, ${tasksUpdated} diperbarui, ${tasksUnchanged} tetap.`,
  };
}

export const SIMAK_CONSOLE_EXPORT_SNIPPET = `(async () => {
  const get = async (r) => {
    const res = await fetch('api.php?r=' + encodeURIComponent(r), { credentials: 'same-origin' });
    const j = await res.json();
    if (!res.ok || j.success === false) throw new Error(j.message || r);
    return j.data;
  };
  const kelas = await get('mhs/kelas');
  const details = {};
  for (const row of (kelas.rows || [])) {
    details[String(row.idjadwal)] = await get('mhs/kelas/detail?idjadwal=' + encodeURIComponent(row.idjadwal));
  }
  const out = JSON.stringify({ mahasiswa: kelas.mahasiswa, rows: kelas.rows, details }, null, 2);
  copy(out);
  console.log('Berhasil disalin ke clipboard (' + (kelas.rows || []).length + ' kelas).');
})();`;
