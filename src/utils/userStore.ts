import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AccentColor,
  AiHistoryEntry,
  Course,
  PriorityAnalysisResult,
  PrioritySnapshot,
  SpkMethod,
  SubtaskItem,
  SyncLogEntry,
  Task,
  TaskBreakdown,
  TopsisComparisonRecord,
  UserProfile,
} from '../types';
import type { SimakDiffPreview } from './simakSync';
import { sanitizeHttpUrl } from './simakSync';
import { getInitials, nowWibIso } from './smart';

export const LEGACY_STORAGE_KEY = 'taskwise_ai_state_v2';
const MIGRATION_FLAG_PREFIX = 'taskwise_legacy_handled_';

export interface LegacyLocalState {
  courses: Course[];
  tasks: Task[];
  analysis?: PriorityAnalysisResult | null;
  breakdowns?: Record<string, TaskBreakdown>;
  history?: AiHistoryEntry[];
  prioritySnapshots?: PrioritySnapshot[];
}

export interface UserPreferences {
  defaultMethod: SpkMethod;
  hasSeenMigrationPrompt: boolean;
  migratedLocalAt?: string | null;
}

export interface UserWorkspaceData {
  profile: UserProfile;
  preferences: UserPreferences;
  courses: Course[];
  tasks: Task[];
  analysis: PriorityAnalysisResult | null;
  breakdowns: Record<string, TaskBreakdown>;
  history: AiHistoryEntry[];
  prioritySnapshots: PrioritySnapshot[];
  topsisComparisons: TopsisComparisonRecord[];
  syncLogs: SyncLogEntry[];
}

export function sanitizeDocId(raw: string, fallbackPrefix = 'doc'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-]+/g, '-').slice(0, 120);
  if (cleaned.length > 0 && /^[a-zA-Z0-9_\-]+$/.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function clampStr(val: string | null | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).toString();
  return s.length > max ? s.slice(0, max) : s;
}

function clampInt(val: number | null | undefined, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(val));
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampOptionalNum(val: number | null | undefined, min: number, max: number): number | null {
  if (val === null || val === undefined || val === ('' as unknown as number)) return null;
  const n = Number(val);
  if (Number.isNaN(n)) return null;
  return Math.max(min, Math.min(max, n));
}

function sanitizeAccent(val: string | undefined): AccentColor {
  const allowed: AccentColor[] = ['medium', 'ai-violet', 'success', 'high', 'crimson', 'low'];
  return allowed.includes(val as AccentColor) ? (val as AccentColor) : 'medium';
}

function sanitizeHex(val: string | undefined): string {
  return val && /^#[0-9a-fA-F]{6}$/.test(val) ? val : '#38bdf8';
}

function sanitizeScores(scores: Task['scores'] | undefined) {
  return {
    C1: clampInt(scores?.C1, 1, 5, 3),
    C2: clampInt(scores?.C2, 1, 5, 3),
    C3: clampInt(scores?.C3, 1, 5, 3),
    C4: clampInt(scores?.C4, 1, 5, 3),
    C5: clampInt(scores?.C5, 1, 5, 1),
  };
}

function sanitizeReferenceLinks(raw: unknown): Array<{ label: string; url: string }> {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Array<{ label: string; url: string }> = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { label?: unknown; url?: unknown };
    const url = sanitizeHttpUrl(typeof obj.url === 'string' ? obj.url : null);
    if (!url) continue;
    const label =
      typeof obj.label === 'string' && obj.label.trim().length > 0
        ? obj.label.trim()
        : url;
    const key = `${label}\u0000${url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ label, url });
  }
  return out;
}

export function getLegacyLocalData(): LegacyLocalState | null {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LegacyLocalState>;
    const courses = Array.isArray(parsed.courses) ? parsed.courses : [];
    const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
    if (courses.length === 0 && tasks.length === 0) return null;
    return {
      courses,
      tasks,
      analysis: parsed.analysis ?? null,
      breakdowns: parsed.breakdowns ?? {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
      prioritySnapshots: Array.isArray(parsed.prioritySnapshots)
        ? parsed.prioritySnapshots
        : [],
    };
  } catch {
    return null;
  }
}

export function hasHandledLegacyMigrationLocally(uid: string): boolean {
  try {
    return localStorage.getItem(`${MIGRATION_FLAG_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markHandledLegacyMigrationLocally(uid: string): void {
  try {
    localStorage.setItem(`${MIGRATION_FLAG_PREFIX}${uid}`, '1');
  } catch {
    // Ignore storage quota errors
  }
}

export function removeLegacyLocalData(): void {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore errors
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfile>;
      return {
        name: clampStr(data.name || user.displayName || user.email?.split('@')[0], 120, 'Mahasiswa'),
        email: clampStr(data.email || user.email, 200, ''),
        initials: clampStr(data.initials || getInitials(data.name || user.displayName || 'M'), 4, 'MH'),
        semester: clampStr(data.semester, 40, 'Semester 1'),
      };
    }

    const displayName = clampStr(
      user.displayName?.trim() || user.email?.split('@')[0] || 'Mahasiswa',
      120
    );
    const email = clampStr(user.email || '', 200);
    const profile: UserProfile = {
      name: displayName,
      email,
      initials: getInitials(displayName),
      semester: 'Semester 1',
    };

    await setDoc(userRef, {
      uid,
      name: profile.name,
      email: profile.email,
      initials: profile.initials,
      semester: profile.semester,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const prefRef = doc(db, 'users', uid, 'settings', 'preferences');
    await setDoc(prefRef, {
      ownerId: uid,
      defaultMethod: 'smart',
      hasSeenMigrationPrompt: false,
      updatedAt: serverTimestamp(),
    });

    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateUserProfileDoc(uid: string, profile: UserProfile): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      name: clampStr(profile.name, 120, 'Mahasiswa'),
      email: clampStr(profile.email, 200),
      initials: clampStr(profile.initials || getInitials(profile.name), 4, 'MH'),
      semester: clampStr(profile.semester, 40, 'Semester 1'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPreferencesDoc(
  uid: string,
  patch: Partial<UserPreferences>
): Promise<void> {
  const path = `users/${uid}/settings/preferences`;
  const prefRef = doc(db, 'users', uid, 'settings', 'preferences');
  try {
    const snap = await getDoc(prefRef);
    if (!snap.exists()) {
      await setDoc(prefRef, {
        ownerId: uid,
        defaultMethod: 'smart',
        hasSeenMigrationPrompt: Boolean(patch.hasSeenMigrationPrompt),
        ...(patch.migratedLocalAt ? { migratedLocalAt: clampStr(patch.migratedLocalAt, 64) } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(prefRef, {
        ...(patch.defaultMethod ? { defaultMethod: patch.defaultMethod } : {}),
        ...(typeof patch.hasSeenMigrationPrompt === 'boolean'
          ? { hasSeenMigrationPrompt: patch.hasSeenMigrationPrompt }
          : {}),
        ...(patch.migratedLocalAt ? { migratedLocalAt: clampStr(patch.migratedLocalAt, 64) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserWorkspace(user: User): Promise<UserWorkspaceData> {
  const uid = user.uid;
  const profile = await ensureUserProfile(user);

  let preferences: UserPreferences = {
    defaultMethod: 'smart',
    hasSeenMigrationPrompt: false,
    migratedLocalAt: null,
  };

  try {
    const prefSnap = await getDoc(doc(db, 'users', uid, 'settings', 'preferences'));
    if (prefSnap.exists()) {
      const d = prefSnap.data();
      preferences = {
        defaultMethod: d.defaultMethod === 'topsis' ? 'topsis' : 'smart',
        hasSeenMigrationPrompt: Boolean(d.hasSeenMigrationPrompt),
        migratedLocalAt: (d.migratedLocalAt as string | undefined) ?? null,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/settings/preferences`);
  }

  let courses: Course[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'courses'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    courses = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        code: String(d.code ?? ''),
        name: String(d.name ?? ''),
        lecturer: String(d.lecturer ?? ''),
        sks: Number(d.sks ?? 3),
        accentColor: sanitizeAccent(d.accentColor),
        hexColor: sanitizeHex(d.hexColor),
        ...(d.source === 'simak' || d.source === 'manual' ? { source: d.source } : {}),
        ...(typeof d.externalId === 'string' ? { externalId: d.externalId } : {}),
        ...(d.externalMeta && typeof d.externalMeta === 'object'
          ? { externalMeta: d.externalMeta as Course['externalMeta'] }
          : {}),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/courses`);
  }

  let tasks: Task[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'tasks'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    tasks = snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          title: String(d.title ?? ''),
          shortTitle: d.shortTitle ? String(d.shortTitle) : undefined,
          description: String(d.description ?? ''),
          courseCode: String(d.courseCode ?? ''),
          dueDate: String(d.dueDate ?? ''),
          status: (d.status as Task['status']) ?? 'Belum Mulai',
          progress: Number(d.progress ?? 0),
          estimatedHours:
            d.estimatedHours === null || d.estimatedHours === undefined
              ? null
              : Number(d.estimatedHours),
          isTeamTask: Boolean(d.isTeamTask),
          gradeWeightPercent:
            d.gradeWeightPercent === null || d.gradeWeightPercent === undefined
              ? null
              : Number(d.gradeWeightPercent),
          scores: sanitizeScores(d.scores as Task['scores']),
          createdAt: String(d.createdAtIso ?? nowWibIso()),
          completedAt: d.completedAt ? String(d.completedAt) : null,
          ...(d.source === 'simak' || d.source === 'manual' ? { source: d.source } : {}),
          ...(typeof d.externalId === 'string' ? { externalId: d.externalId } : {}),
          referenceLinks: sanitizeReferenceLinks(
            Array.isArray(d.referenceLinks) && d.referenceLinks.length > 0
              ? d.referenceLinks
              : (d.externalMeta as Task['externalMeta'] | undefined)?.links
          ),
          ...(d.externalMeta && typeof d.externalMeta === 'object'
            ? { externalMeta: d.externalMeta as Task['externalMeta'] }
            : {}),
        };
      })
      .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/tasks`);
  }

  let analysis: PriorityAnalysisResult | null = null;
  try {
    const q = query(
      collection(db, 'users', uid, 'aiAnalyses'),
      where('ownerId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const sorted = snap.docs.sort((a, b) => {
        const ta = a.data().createdAt?.toMillis?.() ?? 0;
        const tb = b.data().createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      });
      const latest = sorted[0].data();
      analysis = {
        overview: String(latest.overview ?? ''),
        riskAlerts: Array.isArray(latest.riskAlerts) ? latest.riskAlerts : [],
        recommendedOrder: Array.isArray(latest.recommendedOrder)
          ? latest.recommendedOrder
          : [],
        weeklyFocus: Array.isArray(latest.weeklyFocus) ? latest.weeklyFocus : [],
        model: String(latest.model ?? 'gemini-3.5-flash-lite'),
        updatedAt: String(latest.updatedAtLabel ?? ''),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/aiAnalyses`);
  }

  const breakdowns: Record<string, TaskBreakdown> = {};
  try {
    const q = query(
      collection(db, 'users', uid, 'aiBreakdowns'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    for (const docSnap of snap.docs) {
      const d = docSnap.data();
      const taskId = docSnap.id;
      let items: SubtaskItem[] = [];
      const taskStillExists = tasks.some((t) => t.id === taskId);
      if (taskStillExists) {
        const subQ = query(
          collection(db, 'users', uid, 'tasks', taskId, 'subtasks'),
          where('ownerId', '==', uid),
          limit(50)
        );
        const subSnap = await getDocs(subQ);
        items = subSnap.docs
          .map((sd) => {
            const s = sd.data();
            return {
              id: sd.id,
              step: Number(s.step ?? 1),
              title: String(s.title ?? ''),
              description: String(s.description ?? ''),
              estimatedMinutes: Number(s.estimatedMinutes ?? 30),
              priority: (s.priority as SubtaskItem['priority']) ?? 'medium',
              completed: Boolean(s.completed),
            };
          })
          .sort((a, b) => a.step - b.step);
      }
      breakdowns[taskId] = {
        taskId,
        summary: String(d.summary ?? ''),
        estimatedTotalHours: Number(d.estimatedTotalHours ?? 0),
        tips: Array.isArray(d.tips) ? d.tips : [],
        updatedAt: String(d.updatedAtLabel ?? ''),
        model: String(d.model ?? 'gemini-3.5-flash-lite'),
        items,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/aiBreakdowns`);
  }

  let history: AiHistoryEntry[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'aiHistory'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    history = snap.docs
      .sort((a, b) => {
        const ta = a.data().createdAt?.toMillis?.() ?? 0;
        const tb = b.data().createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      })
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          type: (d.type as AiHistoryEntry['type']) ?? 'Analisis Prioritas',
          title: String(d.title ?? ''),
          summary: String(d.summary ?? ''),
          model: String(d.model ?? 'gemini-3.5-flash-lite'),
          timestamp: String(d.timestampLabel ?? ''),
        };
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/aiHistory`);
  }

  let prioritySnapshots: PrioritySnapshot[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'smartEvaluations'),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    prioritySnapshots = snap.docs
      .sort((a, b) => {
        const ta = a.data().createdAt?.toMillis?.() ?? 0;
        const tb = b.data().createdAt?.toMillis?.() ?? 0;
        return ta - tb;
      })
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          timestamp: String(d.timestamp ?? ''),
          avgScore: Number(d.avgScore ?? 0),
          activeCount: Number(d.activeCount ?? 0),
          completedCount: Number(d.completedCount ?? 0),
          criticalCount: Number(d.criticalCount ?? 0),
          reason: String(d.reason ?? ''),
        };
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/smartEvaluations`);
  }

  let topsisComparisons: TopsisComparisonRecord[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'topsisComparisons'),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    topsisComparisons = snap.docs
      .sort((a, b) => {
        const ta = a.data().createdAt?.toMillis?.() ?? 0;
        const tb = b.data().createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      })
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          timestamp: String(d.timestamp ?? ''),
          summary: String(d.summary ?? ''),
          smartRankings: Array.isArray(d.smartRankings) ? d.smartRankings : [],
          topsisRankings: Array.isArray(d.topsisRankings) ? d.topsisRankings : [],
        };
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/topsisComparisons`);
  }

  let syncLogs: SyncLogEntry[] = [];
  try {
    const q = query(
      collection(db, 'users', uid, 'syncLogs'),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    syncLogs = snap.docs
      .sort((a, b) => {
        const ta = a.data().createdAt?.toMillis?.() ?? 0;
        const tb = b.data().createdAt?.toMillis?.() ?? 0;
        return tb - ta;
      })
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          mode: d.mode === 'auto_express' ? 'auto_express' : 'json_import',
          timestamp: String(d.timestamp ?? ''),
          studentLabel: String(d.studentLabel ?? 'Mahasiswa UNIKMA'),
          coursesAdded: Number(d.coursesAdded ?? 0),
          coursesUpdated: Number(d.coursesUpdated ?? 0),
          tasksAdded: Number(d.tasksAdded ?? 0),
          tasksUpdated: Number(d.tasksUpdated ?? 0),
          tasksUnchanged: Number(d.tasksUnchanged ?? 0),
          summary: String(d.summary ?? ''),
        };
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/syncLogs`);
  }

  return {
    profile,
    preferences,
    courses,
    tasks,
    analysis,
    breakdowns,
    history,
    prioritySnapshots,
    topsisComparisons,
    syncLogs,
  };
}

export async function saveCourseDoc(
  uid: string,
  payload: Omit<Course, 'id'>,
  existingId?: string
): Promise<Course> {
  const id = existingId ? sanitizeDocId(existingId, 'course') : `course-${Date.now()}`;
  const path = `users/${uid}/courses/${id}`;
  const ref = doc(db, 'users', uid, 'courses', id);
  const clean: Course = {
    id,
    code: clampStr(payload.code.trim().toUpperCase(), 24, 'MK101'),
    name: clampStr(payload.name.trim(), 160, 'Mata Kuliah'),
    lecturer: clampStr(payload.lecturer.trim(), 160, 'Dosen Pengampu'),
    sks: clampInt(payload.sks, 1, 10, 3),
    accentColor: sanitizeAccent(payload.accentColor),
    hexColor: sanitizeHex(payload.hexColor),
  };

  try {
    if (existingId) {
      await updateDoc(ref, {
        code: clean.code,
        name: clean.name,
        lecturer: clean.lecturer,
        sks: clean.sks,
        accentColor: clean.accentColor,
        hexColor: clean.hexColor,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        code: clean.code,
        name: clean.name,
        lecturer: clean.lecturer,
        sks: clean.sks,
        accentColor: clean.accentColor,
        hexColor: clean.hexColor,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return clean;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCourseDoc(uid: string, courseId: string): Promise<void> {
  const id = sanitizeDocId(courseId, 'course');
  const path = `users/${uid}/courses/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'courses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTaskDoc(
  uid: string,
  payload: Omit<Task, 'id' | 'createdAt'>,
  createdAtIso: string,
  existingId?: string
): Promise<Task> {
  const id = existingId ? sanitizeDocId(existingId, 'task') : `task-${Date.now()}`;
  const path = `users/${uid}/tasks/${id}`;
  const ref = doc(db, 'users', uid, 'tasks', id);
  const cleanTitle = clampStr(payload.title.trim(), 240, 'Tugas');
  const cleanLinks = sanitizeReferenceLinks(payload.referenceLinks);
  const clean: Task = {
    id,
    title: cleanTitle,
    shortTitle: clampStr(payload.shortTitle || (cleanTitle.length > 32 ? `${cleanTitle.slice(0, 30)}…` : cleanTitle), 120),
    description: clampStr(payload.description, 2000),
    courseCode: clampStr(payload.courseCode.trim().toUpperCase(), 24, 'UMUM'),
    dueDate: clampStr(payload.dueDate, 64, nowWibIso()),
    status: payload.status,
    progress: clampInt(payload.progress, 0, 100, 0),
    estimatedHours: clampOptionalNum(payload.estimatedHours, 0, 500),
    isTeamTask: Boolean(payload.isTeamTask),
    gradeWeightPercent: clampOptionalNum(payload.gradeWeightPercent, 0, 100),
    scores: sanitizeScores(payload.scores),
    createdAt: clampStr(createdAtIso, 64, nowWibIso()),
    completedAt: payload.completedAt ? clampStr(payload.completedAt, 64) : null,
    referenceLinks: cleanLinks,
  };

  try {
    if (existingId) {
      await updateDoc(ref, {
        title: clean.title,
        shortTitle: clean.shortTitle ?? null,
        description: clean.description,
        courseCode: clean.courseCode,
        dueDate: clean.dueDate,
        status: clean.status,
        progress: clean.progress,
        estimatedHours: clean.estimatedHours,
        isTeamTask: clean.isTeamTask,
        gradeWeightPercent: clean.gradeWeightPercent,
        scores: clean.scores,
        completedAt: clean.completedAt ?? null,
        referenceLinks: cleanLinks,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        title: clean.title,
        shortTitle: clean.shortTitle ?? null,
        description: clean.description,
        courseCode: clean.courseCode,
        dueDate: clean.dueDate,
        status: clean.status,
        progress: clean.progress,
        estimatedHours: clean.estimatedHours,
        isTeamTask: clean.isTeamTask,
        gradeWeightPercent: clean.gradeWeightPercent,
        scores: clean.scores,
        createdAtIso: clean.createdAt,
        completedAt: clean.completedAt ?? null,
        referenceLinks: cleanLinks,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return clean;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateTaskStatusDoc(
  uid: string,
  taskId: string,
  status: Task['status'],
  progress: number,
  completedAt: string | null
): Promise<void> {
  const id = sanitizeDocId(taskId, 'task');
  const path = `users/${uid}/tasks/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', id), {
      status,
      progress: clampInt(progress, 0, 100, 0),
      completedAt: completedAt ? clampStr(completedAt, 64) : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskDoc(uid: string, taskId: string): Promise<void> {
  const id = sanitizeDocId(taskId, 'task');
  const path = `users/${uid}/tasks/${id}`;
  try {
    const subQ = query(
      collection(db, 'users', uid, 'tasks', id, 'subtasks'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const subSnap = await getDocs(subQ);
    const batch = writeBatch(db);
    for (const sd of subSnap.docs) {
      batch.delete(sd.ref);
    }
    batch.delete(doc(db, 'users', uid, 'tasks', id));
    batch.delete(doc(db, 'users', uid, 'aiBreakdowns', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAiAnalysisDoc(
  uid: string,
  result: PriorityAnalysisResult,
  historyEntry: AiHistoryEntry
): Promise<void> {
  const analysisId = sanitizeDocId(`analysis-${Date.now()}`, 'analysis');
  const historyId = sanitizeDocId(historyEntry.id, 'hist');
  const path = `users/${uid}/aiAnalyses/${analysisId}`;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'aiAnalyses', analysisId), {
      ownerId: uid,
      overview: clampStr(result.overview, 2000, 'Analisis selesai.'),
      riskAlerts: (result.riskAlerts ?? []).slice(0, 10).map((s) => clampStr(s, 500)),
      recommendedOrder: (result.recommendedOrder ?? []).slice(0, 10),
      weeklyFocus: (result.weeklyFocus ?? []).slice(0, 10).map((s) => clampStr(s, 500)),
      model: clampStr(result.model, 80, 'gemini-3.5-flash-lite'),
      updatedAtLabel: clampStr(result.updatedAt, 80, 'Diperbarui'),
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'aiHistory', historyId), {
      ownerId: uid,
      type: historyEntry.type,
      title: clampStr(historyEntry.title, 240, 'Analisis Prioritas'),
      summary: clampStr(historyEntry.summary, 2000),
      model: clampStr(historyEntry.model, 80, 'gemini-3.5-flash-lite'),
      timestampLabel: clampStr(historyEntry.timestamp, 80),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAiBreakdownDoc(
  uid: string,
  breakdown: TaskBreakdown,
  historyEntry: AiHistoryEntry
): Promise<void> {
  const taskId = sanitizeDocId(breakdown.taskId, 'task');
  const historyId = sanitizeDocId(historyEntry.id, 'hist');
  const path = `users/${uid}/aiBreakdowns/${taskId}`;

  try {
    const oldSubQ = query(
      collection(db, 'users', uid, 'tasks', taskId, 'subtasks'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const oldSubSnap = await getDocs(oldSubQ);

    const batch = writeBatch(db);
    for (const sd of oldSubSnap.docs) {
      batch.delete(sd.ref);
    }

    batch.set(doc(db, 'users', uid, 'aiBreakdowns', taskId), {
      ownerId: uid,
      taskId,
      summary: clampStr(breakdown.summary, 2000),
      estimatedTotalHours: Math.max(0, Math.min(500, Number(breakdown.estimatedTotalHours) || 0)),
      tips: (breakdown.tips ?? []).slice(0, 10).map((s) => clampStr(s, 500)),
      model: clampStr(breakdown.model, 80, 'gemini-3.5-flash-lite'),
      updatedAtLabel: clampStr(breakdown.updatedAt, 80),
      updatedAt: serverTimestamp(),
    });

    for (const item of breakdown.items.slice(0, 50)) {
      const subId = sanitizeDocId(item.id, 'sub');
      batch.set(doc(db, 'users', uid, 'tasks', taskId, 'subtasks', subId), {
        ownerId: uid,
        step: clampInt(item.step, 1, 50, 1),
        title: clampStr(item.title, 240, 'Langkah'),
        description: clampStr(item.description, 1200),
        estimatedMinutes: clampInt(item.estimatedMinutes, 1, 2400, 30),
        priority: item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium',
        completed: Boolean(item.completed),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'users', uid, 'aiHistory', historyId), {
      ownerId: uid,
      type: historyEntry.type,
      title: clampStr(historyEntry.title, 240, 'Breakdown Subtugas'),
      summary: clampStr(historyEntry.summary, 2000),
      model: clampStr(historyEntry.model, 80, 'gemini-3.5-flash-lite'),
      timestampLabel: clampStr(historyEntry.timestamp, 80),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleSubtaskCompletedDoc(
  uid: string,
  taskId: string,
  subtaskId: string,
  completed: boolean
): Promise<void> {
  const tId = sanitizeDocId(taskId, 'task');
  const sId = sanitizeDocId(subtaskId, 'sub');
  const path = `users/${uid}/tasks/${tId}/subtasks/${sId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', tId, 'subtasks', sId), {
      completed: Boolean(completed),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAiHistoryDoc(uid: string, entryId: string): Promise<void> {
  const id = sanitizeDocId(entryId, 'hist');
  const path = `users/${uid}/aiHistory/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'aiHistory', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordSmartEvaluationDoc(
  uid: string,
  snapshot: PrioritySnapshot
): Promise<void> {
  const id = sanitizeDocId(snapshot.id, 'eval');
  const path = `users/${uid}/smartEvaluations/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'smartEvaluations', id), {
      ownerId: uid,
      timestamp: clampStr(snapshot.timestamp, 64, nowWibIso()),
      avgScore: Math.max(0, Math.min(100, Number(snapshot.avgScore) || 0)),
      activeCount: clampInt(snapshot.activeCount, 0, 5000, 0),
      completedCount: clampInt(snapshot.completedCount, 0, 5000, 0),
      criticalCount: clampInt(snapshot.criticalCount, 0, 5000, 0),
      reason: clampStr(snapshot.reason, 240, 'Evaluasi SMART'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveTopsisComparisonDoc(
  uid: string,
  record: TopsisComparisonRecord
): Promise<void> {
  const id = sanitizeDocId(record.id, 'spk');
  const path = `users/${uid}/topsisComparisons/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'topsisComparisons', id), {
      ownerId: uid,
      timestamp: clampStr(record.timestamp, 64, nowWibIso()),
      summary: clampStr(record.summary, 1000, 'Evaluasi SMART vs TOPSIS'),
      smartRankings: (record.smartRankings ?? []).slice(0, 100),
      topsisRankings: (record.topsisRankings ?? []).slice(0, 100),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTopsisComparisonDoc(
  uid: string,
  comparisonId: string
): Promise<void> {
  const id = sanitizeDocId(comparisonId, 'spk');
  const path = `users/${uid}/topsisComparisons/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'topsisComparisons', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function normalizeCourseExternalMeta(meta: Course['externalMeta']) {
  if (!meta) return null;
  return {
    idjadwal: clampStr(meta.idjadwal, 64),
    kelas: clampStr(meta.kelas, 32),
    hari: clampStr(meta.hari, 32),
    jamMulai: clampStr(meta.jamMulai, 24),
    jamSelesai: clampStr(meta.jamSelesai, 24),
    ruang: clampStr(meta.ruang, 64),
    syncedAt: clampStr(meta.syncedAt, 64),
  };
}

function normalizeTaskExternalMeta(
  meta: Task['externalMeta'],
  referenceLinks: Array<{ label: string; url: string }>
) {
  if (!meta) return null;
  const grade =
    meta.grade === null || meta.grade === undefined
      ? null
      : typeof meta.grade === 'number'
        ? meta.grade
        : clampStr(String(meta.grade), 24);
  return {
    pertemuan: clampOptionalNum(meta.pertemuan, 0, 100),
    links: referenceLinks,
    submissionStatus:
      meta.submissionStatus === 'Sudah Dikumpulkan' ||
      meta.submissionStatus === 'Terlambat' ||
      meta.submissionStatus === 'Belum Dikerjakan'
        ? meta.submissionStatus
        : 'Belum Dikerjakan',
    submissionUrl: meta.submissionUrl ? clampStr(meta.submissionUrl, 2000) : null,
    submissionNote: meta.submissionNote ? clampStr(meta.submissionNote, 600) : null,
    grade,
    remoteHash: clampStr(meta.remoteHash, 64),
    syncedAt: clampStr(meta.syncedAt, 64),
  };
}

export async function applySimakSyncBatch(
  uid: string,
  diff: SimakDiffPreview,
  logEntry: SyncLogEntry
): Promise<void> {
  const path = `users/${uid}/syncLogs/${logEntry.id}`;
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const item of diff.courses.added) {
    const c = item.course;
    const id = sanitizeDocId(c.id, 'course-simak');
    ops.push((batch) =>
      batch.set(doc(db, 'users', uid, 'courses', id), {
        ownerId: uid,
        code: clampStr(c.code.trim().toUpperCase(), 24, 'MK'),
        name: clampStr(c.name.trim(), 160, 'Mata Kuliah'),
        lecturer: clampStr(c.lecturer.trim(), 160, 'Dosen Pengampu'),
        sks: clampInt(c.sks, 1, 10, 3),
        accentColor: sanitizeAccent(c.accentColor),
        hexColor: sanitizeHex(c.hexColor),
        source: 'simak',
        externalId: c.externalId ? clampStr(c.externalId, 128) : null,
        externalMeta: normalizeCourseExternalMeta(c.externalMeta),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  for (const item of diff.courses.updated) {
    const c = item.course;
    const id = sanitizeDocId(item.existingId ?? c.id, 'course-simak');
    ops.push((batch) =>
      batch.update(doc(db, 'users', uid, 'courses', id), {
        code: clampStr(c.code.trim().toUpperCase(), 24, 'MK'),
        name: clampStr(c.name.trim(), 160, 'Mata Kuliah'),
        lecturer: clampStr(c.lecturer.trim(), 160, 'Dosen Pengampu'),
        sks: clampInt(c.sks, 1, 10, 3),
        source: 'simak',
        externalId: c.externalId ? clampStr(c.externalId, 128) : null,
        externalMeta: normalizeCourseExternalMeta(c.externalMeta),
        updatedAt: serverTimestamp(),
      })
    );
  }

  for (const item of diff.tasks.added) {
    const t = item.task;
    const id = sanitizeDocId(t.id, 'task-simak');
    const cleanLinks = sanitizeReferenceLinks(t.referenceLinks ?? t.externalMeta?.links);
    ops.push((batch) =>
      batch.set(doc(db, 'users', uid, 'tasks', id), {
        ownerId: uid,
        title: clampStr(t.title.trim(), 240, 'Tugas SIMAK'),
        shortTitle: t.shortTitle ? clampStr(t.shortTitle, 120) : null,
        description: clampStr(t.description, 2000),
        courseCode: clampStr(t.courseCode.trim().toUpperCase(), 24, 'UMUM'),
        dueDate: clampStr(t.dueDate, 64, nowWibIso()),
        status: t.status === 'Selesai' || t.status === 'Dikerjakan' ? t.status : 'Belum Mulai',
        progress: clampInt(t.progress, 0, 100, 0),
        estimatedHours: clampOptionalNum(t.estimatedHours, 0, 500),
        isTeamTask: Boolean(t.isTeamTask),
        gradeWeightPercent: clampOptionalNum(t.gradeWeightPercent, 0, 100),
        scores: sanitizeScores(t.scores),
        createdAtIso: clampStr(t.createdAt, 64, nowWibIso()),
        completedAt: t.completedAt ? clampStr(t.completedAt, 64) : null,
        source: 'simak',
        externalId: t.externalId ? clampStr(t.externalId, 128) : null,
        referenceLinks: cleanLinks,
        externalMeta: normalizeTaskExternalMeta(t.externalMeta, cleanLinks),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  for (const item of diff.tasks.updated) {
    const t = item.task;
    const id = sanitizeDocId(item.existingId ?? t.id, 'task-simak');
    const cleanLinks = sanitizeReferenceLinks(t.referenceLinks ?? t.externalMeta?.links);
    ops.push((batch) =>
      batch.update(doc(db, 'users', uid, 'tasks', id), {
        title: clampStr(t.title.trim(), 240, 'Tugas SIMAK'),
        shortTitle: t.shortTitle ? clampStr(t.shortTitle, 120) : null,
        description: clampStr(t.description, 2000),
        dueDate: clampStr(t.dueDate, 64, nowWibIso()),
        status: t.status === 'Selesai' || t.status === 'Dikerjakan' ? t.status : 'Belum Mulai',
        progress: clampInt(t.progress, 0, 100, 0),
        scores: sanitizeScores(t.scores),
        source: 'simak',
        externalId: t.externalId ? clampStr(t.externalId, 128) : null,
        referenceLinks: cleanLinks,
        externalMeta: normalizeTaskExternalMeta(t.externalMeta, cleanLinks),
        updatedAt: serverTimestamp(),
      })
    );
  }

  const logId = sanitizeDocId(logEntry.id, 'sync');
  ops.push((batch) =>
    batch.set(doc(db, 'users', uid, 'syncLogs', logId), {
      ownerId: uid,
      mode: logEntry.mode === 'auto_express' ? 'auto_express' : 'json_import',
      timestamp: clampStr(logEntry.timestamp, 64, nowWibIso()),
      studentLabel: clampStr(logEntry.studentLabel, 160, 'Mahasiswa UNIKMA'),
      coursesAdded: clampInt(logEntry.coursesAdded, 0, 5000, 0),
      coursesUpdated: clampInt(logEntry.coursesUpdated, 0, 5000, 0),
      tasksAdded: clampInt(logEntry.tasksAdded, 0, 5000, 0),
      tasksUpdated: clampInt(logEntry.tasksUpdated, 0, 5000, 0),
      tasksUnchanged: clampInt(logEntry.tasksUnchanged, 0, 5000, 0),
      summary: clampStr(logEntry.summary, 1000, 'Sinkronisasi SIMAK'),
      createdAt: serverTimestamp(),
    })
  );

  try {
    const CHUNK = 400;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const apply of ops.slice(i, i + CHUNK)) {
        apply(batch);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSyncLogDoc(uid: string, logId: string): Promise<void> {
  const id = sanitizeDocId(logId, 'sync');
  const path = `users/${uid}/syncLogs/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'syncLogs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllUserDataDocs(uid: string): Promise<void> {
  const subcollections = [
    'courses',
    'aiAnalyses',
    'aiBreakdowns',
    'aiHistory',
    'smartEvaluations',
    'topsisComparisons',
    'syncLogs',
  ];

  try {
    // Delete tasks & their subtasks first
    const tasksQ = query(
      collection(db, 'users', uid, 'tasks'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const tasksSnap = await getDocs(tasksQ);
    for (const taskDoc of tasksSnap.docs) {
      const subQ = query(
        collection(db, 'users', uid, 'tasks', taskDoc.id, 'subtasks'),
        where('ownerId', '==', uid),
        limit(50)
      );
      const subSnap = await getDocs(subQ);
      const batch = writeBatch(db);
      subSnap.docs.forEach((sd) => batch.delete(sd.ref));
      batch.delete(taskDoc.ref);
      await batch.commit();
    }

    for (const colName of subcollections) {
      const q = query(
        collection(db, 'users', uid, colName),
        where('ownerId', '==', uid),
        limit(200)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export async function migrateLegacyLocalData(
  uid: string,
  legacy: LegacyLocalState
): Promise<void> {
  const migratedAt = nowWibIso();
  const path = `users/${uid}`;

  try {
    // Commit courses and tasks first so subtask parent checks pass
    const batch1 = writeBatch(db);
    for (const course of legacy.courses.slice(0, 50)) {
      const id = sanitizeDocId(course.id, 'course');
      batch1.set(doc(db, 'users', uid, 'courses', id), {
        ownerId: uid,
        code: clampStr(course.code, 24, 'MK101'),
        name: clampStr(course.name, 160, 'Mata Kuliah'),
        lecturer: clampStr(course.lecturer, 160, 'Dosen Pengampu'),
        sks: clampInt(course.sks, 1, 10, 3),
        accentColor: sanitizeAccent(course.accentColor),
        hexColor: sanitizeHex(course.hexColor),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const validTaskIds = new Set<string>();
    for (const task of legacy.tasks.slice(0, 100)) {
      const id = sanitizeDocId(task.id, 'task');
      validTaskIds.add(id);
      batch1.set(doc(db, 'users', uid, 'tasks', id), {
        ownerId: uid,
        title: clampStr(task.title, 240, 'Tugas'),
        shortTitle: task.shortTitle ? clampStr(task.shortTitle, 120) : null,
        description: clampStr(task.description, 2000),
        courseCode: clampStr(task.courseCode, 24, 'UMUM'),
        dueDate: clampStr(task.dueDate, 64, migratedAt),
        status: task.status === 'Selesai' || task.status === 'Dikerjakan' ? task.status : 'Belum Mulai',
        progress: clampInt(task.progress, 0, 100, 0),
        estimatedHours: clampOptionalNum(task.estimatedHours, 0, 500),
        isTeamTask: Boolean(task.isTeamTask),
        gradeWeightPercent: clampOptionalNum(task.gradeWeightPercent, 0, 100),
        scores: sanitizeScores(task.scores),
        createdAtIso: clampStr(task.createdAt, 64, migratedAt),
        // Preserve existing valid completedAt; NEVER fabricate missing dates
        completedAt: task.completedAt ? clampStr(task.completedAt, 64) : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch1.commit();

    // Secondary batch for breakdowns, subtasks, analysis, history, snapshots
    const batch2 = writeBatch(db);

    if (legacy.breakdowns) {
      for (const [rawTaskId, bd] of Object.entries(legacy.breakdowns)) {
        const taskId = sanitizeDocId(rawTaskId, 'task');
        if (!validTaskIds.has(taskId)) continue;
        batch2.set(doc(db, 'users', uid, 'aiBreakdowns', taskId), {
          ownerId: uid,
          taskId,
          summary: clampStr(bd.summary, 2000),
          estimatedTotalHours: Math.max(0, Math.min(500, Number(bd.estimatedTotalHours) || 0)),
          tips: (bd.tips ?? []).slice(0, 10).map((s) => clampStr(s, 500)),
          model: clampStr(bd.model, 80, 'gemini-3.5-flash-lite'),
          updatedAtLabel: clampStr(bd.updatedAt, 80, 'Dimigrasi'),
          updatedAt: serverTimestamp(),
        });
        for (const item of (bd.items ?? []).slice(0, 50)) {
          const subId = sanitizeDocId(item.id, 'sub');
          batch2.set(doc(db, 'users', uid, 'tasks', taskId, 'subtasks', subId), {
            ownerId: uid,
            step: clampInt(item.step, 1, 50, 1),
            title: clampStr(item.title, 240, 'Langkah'),
            description: clampStr(item.description, 1200),
            estimatedMinutes: clampInt(item.estimatedMinutes, 1, 2400, 30),
            priority: item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium',
            completed: Boolean(item.completed),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    if (legacy.analysis?.overview) {
      const aId = sanitizeDocId(`migrated-analysis-${Date.now()}`, 'analysis');
      batch2.set(doc(db, 'users', uid, 'aiAnalyses', aId), {
        ownerId: uid,
        overview: clampStr(legacy.analysis.overview, 2000),
        riskAlerts: (legacy.analysis.riskAlerts ?? []).slice(0, 10).map((s) => clampStr(s, 500)),
        recommendedOrder: (legacy.analysis.recommendedOrder ?? []).slice(0, 10),
        weeklyFocus: (legacy.analysis.weeklyFocus ?? []).slice(0, 10).map((s) => clampStr(s, 500)),
        model: clampStr(legacy.analysis.model, 80, 'gemini-3.5-flash-lite'),
        updatedAtLabel: clampStr(legacy.analysis.updatedAt, 80, 'Dimigrasi'),
        createdAt: serverTimestamp(),
      });
    }

    for (const entry of (legacy.history ?? []).slice(0, 20)) {
      const hId = sanitizeDocId(entry.id, 'hist');
      batch2.set(doc(db, 'users', uid, 'aiHistory', hId), {
        ownerId: uid,
        type: entry.type === 'Breakdown Subtugas' ? 'Breakdown Subtugas' : 'Analisis Prioritas',
        title: clampStr(entry.title, 240, 'Riwayat'),
        summary: clampStr(entry.summary, 2000),
        model: clampStr(entry.model, 80, 'gemini-3.5-flash-lite'),
        timestampLabel: clampStr(entry.timestamp, 80, 'Dimigrasi'),
        createdAt: serverTimestamp(),
      });
    }

    for (const snap of (legacy.prioritySnapshots ?? []).slice(-20)) {
      const sId = sanitizeDocId(snap.id, 'eval');
      batch2.set(doc(db, 'users', uid, 'smartEvaluations', sId), {
        ownerId: uid,
        timestamp: clampStr(snap.timestamp, 64, migratedAt),
        avgScore: Math.max(0, Math.min(100, Number(snap.avgScore) || 0)),
        activeCount: clampInt(snap.activeCount, 0, 5000, 0),
        completedCount: clampInt(snap.completedCount, 0, 5000, 0),
        criticalCount: clampInt(snap.criticalCount, 0, 5000, 0),
        reason: clampStr(snap.reason, 240, 'Migrasi lokal'),
        createdAt: serverTimestamp(),
      });
    }

    batch2.set(doc(db, 'users', uid, 'settings', 'preferences'), {
      ownerId: uid,
      defaultMethod: 'smart',
      hasSeenMigrationPrompt: true,
      migratedLocalAt: migratedAt,
      updatedAt: serverTimestamp(),
    });

    await batch2.commit();
    markHandledLegacyMigrationLocally(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
