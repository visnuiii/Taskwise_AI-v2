import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signOut,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import type {
  AiHistoryEntry,
  AiServiceStatus,
  AppPage,
  Course,
  PriorityAnalysisResult,
  PrioritySnapshot,
  SpkMethod,
  SyncLogEntry,
  Task,
  TaskBreakdown,
  TopsisComparisonRecord,
  UserProfile,
} from './types';
import { auth, isQuotaExceededError } from './firebase';
import {
  applySimakSyncBatch,
  clearAllUserDataDocs,
  deleteAiHistoryDoc,
  deleteCourseDoc,
  deleteSyncLogDoc,
  deleteTaskDoc,
  deleteTopsisComparisonDoc,
  getLegacyLocalData,
  hasHandledLegacyMigrationLocally,
  loadUserWorkspace,
  markHandledLegacyMigrationLocally,
  migrateLegacyLocalData,
  recordSmartEvaluationDoc,
  removeLegacyLocalData,
  saveAiAnalysisDoc,
  saveAiBreakdownDoc,
  saveCourseDoc,
  saveTaskDoc,
  saveTopsisComparisonDoc,
  toggleSubtaskCompletedDoc,
  updateTaskStatusDoc,
  updateUserPreferencesDoc,
  updateUserProfileDoc,
} from './utils/userStore';
import type { LegacyLocalState } from './utils/userStore';
import type { SimakDiffPreview } from './utils/simakSync';
import {
  calculateSmartScore,
  formatTodayLabelWIB,
  getInitials,
  getNextStatus,
  nowWibIso,
} from './utils/smart';
import { createSnapshotFromTasks } from './utils/analytics';
import { AppShell } from './components/AppShell';
import { BrandLogo } from './components/BrandLogo';
import { TaskModal } from './components/TaskModal';
import { CourseModal } from './components/CourseModal';
import { SettingsModal } from './components/SettingsModal';
import { MigrationModal } from './components/MigrationModal';
import { Toast } from './components/Toast';
import type { ToastMessage, ToastVariant } from './components/Toast';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { TasksSmartPage } from './pages/TasksSmartPage';
import { CoursesPage } from './pages/CoursesPage';
import { SpkComparisonPage } from './pages/SpkComparisonPage';
import { CampusSyncPage } from './pages/CampusSyncPage';
import { AiAssistantPage } from './pages/AiAssistantPage';

const EMPTY_PROFILE: UserProfile = {
  name: '',
  email: '',
  initials: '',
  semester: 'Semester 1',
};

function isUserEmailVerified(user: User): boolean {
  if (user.emailVerified) return true;
  return user.providerData.some((p) => p.providerId === 'google.com');
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [resendingVerification, setResendingVerification] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);

  // Strict per-UID state (always empty for new accounts; wiped on logout)
  const [user, setUser] = useState<UserProfile>(EMPTY_PROFILE);
  const [courses, setCourses] = useState<Course[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [analysis, setAnalysis] = useState<PriorityAnalysisResult | null>(null);
  const [breakdowns, setBreakdowns] = useState<Record<string, TaskBreakdown>>({});
  const [history, setHistory] = useState<AiHistoryEntry[]>([]);
  const [prioritySnapshots, setPrioritySnapshots] = useState<PrioritySnapshot[]>([]);
  const [topsisComparisons, setTopsisComparisons] = useState<TopsisComparisonRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([]);
  const [preferredMethod, setPreferredMethod] = useState<SpkMethod>('smart');

  // Legacy opt-in migration state
  const [legacyData, setLegacyData] = useState<LegacyLocalState | null>(null);
  const [migrationOpen, setMigrationOpen] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [hasLegacyLocalData, setHasLegacyLocalData] = useState(false);

  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [tasksViewMode, setTasksViewMode] = useState<'list' | 'loading' | 'empty'>('list');
  const [courseFilterForTasks, setCourseFilterForTasks] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [aiPreselectedTaskId, setAiPreselectedTaskId] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiServiceStatus | null>(null);

  // Modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [lastMutatedTaskId, setLastMutatedTaskId] = useState<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const clearInMemoryWorkspace = useCallback(() => {
    setUser(EMPTY_PROFILE);
    setCourses([]);
    setTasks([]);
    setAnalysis(null);
    setBreakdowns({});
    setHistory([]);
    setPrioritySnapshots([]);
    setTopsisComparisons([]);
    setSyncLogs([]);
    setPreferredMethod('smart');
    setSelectedTaskId(null);
    setAiPreselectedTaskId(null);
    setCourseFilterForTasks('');
    setActivePage('dashboard');
    setTasksViewMode('list');
    setAiStatus(null);
    setLegacyData(null);
    setMigrationOpen(false);
    setWorkspaceError('');
  }, []);

  const showToast = useCallback((message: string, variant: ToastVariant = 'success') => {
    const id = Date.now();
    setToast({ id, message, variant });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const reportError = useCallback(
    (err: unknown, fallback: string) => {
      if (isQuotaExceededError(err)) {
        showToast(
          'Kuota penyimpanan Firestore sedang penuh sementara. Coba lagi nanti.',
          'error'
        );
        return;
      }
      const msg = err instanceof Error ? err.message : fallback;
      if (msg.startsWith('{') && msg.includes('"operationType"')) {
        showToast(fallback, 'error');
      } else {
        showToast(msg || fallback, 'error');
      }
    },
    [showToast]
  );

  const triggerTaskFlash = useCallback((taskId: string) => {
    setLastMutatedTaskId(taskId);
    if (flashTimerRef.current) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setLastMutatedTaskId((curr) => (curr === taskId ? null : curr));
    }, 1200);
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      if (!nextUser) {
        setFirebaseUser(null);
        setEmailVerified(false);
        setWorkspaceLoading(false);
        clearInMemoryWorkspace();
        setAuthReady(true);
        return;
      }

      setFirebaseUser(nextUser);
      setEmailVerified(isUserEmailVerified(nextUser));
      setAuthReady(true);
    });
    return () => unsub();
  }, [clearInMemoryWorkspace]);

  const hydrateWorkspace = useCallback(
    async (activeUser: User) => {
      setWorkspaceLoading(true);
      setWorkspaceError('');
      try {
        const ws = await loadUserWorkspace(activeUser);
        setUser(ws.profile);
        setCourses(ws.courses);
        setTasks(ws.tasks);
        setAnalysis(ws.analysis);
        setBreakdowns(ws.breakdowns);
        setHistory(ws.history);
        setPrioritySnapshots(ws.prioritySnapshots);
        setTopsisComparisons(ws.topsisComparisons);
        setSyncLogs(ws.syncLogs);
        setPreferredMethod(ws.preferences.defaultMethod);
        setSelectedTaskId(ws.tasks[0]?.id ?? null);

        const foundLegacy = getLegacyLocalData();
        setHasLegacyLocalData(Boolean(foundLegacy));

        if (
          foundLegacy &&
          !ws.preferences.hasSeenMigrationPrompt &&
          !hasHandledLegacyMigrationLocally(activeUser.uid)
        ) {
          setLegacyData(foundLegacy);
          setMigrationOpen(true);
        } else {
          setLegacyData(null);
          setMigrationOpen(false);
        }
      } catch (err) {
        setWorkspaceError(
          isQuotaExceededError(err)
            ? 'Kuota database Firestore tercapai sementara. Coba muat ulang beberapa saat lagi.'
            : 'Gagal memuat data akun dari Cloud Firestore. Periksa koneksi lalu coba lagi.'
        );
      } finally {
        setWorkspaceLoading(false);
      }
    },
    []
  );

  // Load Firestore data only after authReady & verified user
  useEffect(() => {
    if (!authReady || !firebaseUser || !emailVerified) return;
    void hydrateWorkspace(firebaseUser);
  }, [authReady, firebaseUser, emailVerified, hydrateWorkspace]);

  // Fetch protected /api/ai/status with Firebase ID Token
  useEffect(() => {
    if (!authReady || !firebaseUser || !emailVerified) return;
    let active = true;

    firebaseUser
      .getIdToken()
      .then((token) =>
        fetch('/api/ai/status', {
          headers: { Authorization: `Bearer ${token}` },
        })
      )
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { data?: AiServiceStatus } | null) => {
        if (active && payload?.data) {
          setAiStatus(payload.data);
        }
      })
      .catch(() => {
        // Leave null if unreachable
      });

    return () => {
      active = false;
    };
  }, [authReady, firebaseUser, emailVerified]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      clearInMemoryWorkspace();
      showToast('Kamu telah keluar dari akun.', 'info');
    } catch {
      showToast('Gagal keluar dari akun. Coba lagi.', 'error');
    }
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    setResendingVerification(true);
    try {
      await sendEmailVerification(firebaseUser);
      showToast(`Email verifikasi dikirim ulang ke ${firebaseUser.email}.`, 'success');
    } catch (err) {
      reportError(err, 'Gagal mengirim ulang email verifikasi.');
    } finally {
      setResendingVerification(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!firebaseUser) return;
    setCheckingVerification(true);
    try {
      await firebaseUser.reload();
      const refreshed = auth.currentUser;
      if (refreshed && isUserEmailVerified(refreshed)) {
        // Refresh token so Firestore rules see email_verified == true immediately
        await refreshed.getIdToken(true);
        setFirebaseUser(refreshed);
        setEmailVerified(true);
        showToast('Email berhasil diverifikasi! Memuat ruang kerjamu...', 'success');
      } else {
        showToast('Email belum terverifikasi. Klik tautan di inbox lalu coba lagi.', 'info');
      }
    } catch (err) {
      reportError(err, 'Gagal memeriksa status verifikasi email.');
    } finally {
      setCheckingVerification(false);
    }
  };

  const handleImportLegacyData = async () => {
    if (!firebaseUser || !legacyData) return;
    setMigrating(true);
    try {
      await migrateLegacyLocalData(firebaseUser.uid, legacyData);
      setMigrationOpen(false);
      setLegacyData(null);
      await hydrateWorkspace(firebaseUser);
      showToast(
        'Data lokal berhasil diimpor ke akunmu. Arsip lokal asli tetap disimpan aman.',
        'success'
      );
    } catch (err) {
      reportError(err, 'Gagal mengimpor data lokal ke Firestore.');
    } finally {
      setMigrating(false);
    }
  };

  const handleSkipLegacyMigration = async () => {
    if (!firebaseUser) return;
    try {
      await updateUserPreferencesDoc(firebaseUser.uid, { hasSeenMigrationPrompt: true });
      markHandledLegacyMigrationLocally(firebaseUser.uid);
      setMigrationOpen(false);
      setLegacyData(null);
      showToast('Akun dimulai kosong. Data lokal lama tetap tersimpan aman di browser.', 'info');
    } catch (err) {
      reportError(err, 'Gagal menyimpan preferensi migrasi.');
    }
  };

  const handleSaveTask = async (
    payload: Omit<Task, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (!firebaseUser) return;
    const ts = nowWibIso();
    const existingTask = existingId ? tasks.find((t) => t.id === existingId) : undefined;
    const createdAtIso = existingTask?.createdAt ?? ts;

    try {
      const saved = await saveTaskDoc(firebaseUser.uid, payload, createdAtIso, existingId);
      const mergedSaved: Task = existingTask
        ? {
            ...existingTask,
            ...saved,
            externalMeta: existingTask.externalMeta
              ? {
                  ...existingTask.externalMeta,
                  links: saved.referenceLinks ?? existingTask.externalMeta.links,
                }
              : undefined,
          }
        : saved;
      const nextTasks = existingId
        ? tasks.map((t) => (t.id === existingId ? mergedSaved : t))
        : [mergedSaved, ...tasks];

      setTasks(nextTasks);
      setSelectedTaskId(mergedSaved.id);
      triggerTaskFlash(mergedSaved.id);

      const snap = createSnapshotFromTasks(
        nextTasks,
        ts,
        existingId
          ? `Tugas diperbarui: ${saved.courseCode}`
          : `Tugas ditambahkan: ${saved.courseCode}`
      );
      setPrioritySnapshots((prev) => [...prev.slice(-29), snap]);
      void recordSmartEvaluationDoc(firebaseUser.uid, snap).catch(() => {});

      const score = calculateSmartScore(saved.scores).toFixed(2);
      showToast(
        existingId
          ? `Tugas diperbarui (Skor SMART ${score}).`
          : `Tugas baru ditambahkan & skor SMART dihitung (${score}).`,
        'success'
      );
    } catch (err) {
      reportError(err, 'Gagal menyimpan tugas ke Cloud Firestore.');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!firebaseUser) return;
    const ts = nowWibIso();
    try {
      await deleteTaskDoc(firebaseUser.uid, taskId);
      const nextTasks = tasks.filter((t) => t.id !== taskId);
      setTasks(nextTasks);
      setBreakdowns((prev) => {
        const next = { ...prev };
        delete next[taskId];
        return next;
      });
      if (selectedTaskId === taskId) {
        setSelectedTaskId(nextTasks[0]?.id ?? null);
      }

      const snap = createSnapshotFromTasks(nextTasks, ts, 'Tugas dihapus');
      setPrioritySnapshots((prev) => [...prev.slice(-29), snap]);
      void recordSmartEvaluationDoc(firebaseUser.uid, snap).catch(() => {});
      showToast('Tugas berhasil dihapus.', 'success');
    } catch (err) {
      reportError(err, 'Gagal menghapus tugas dari Cloud Firestore.');
    }
  };

  const handleCycleStatus = async (taskId: string) => {
    if (!firebaseUser) return;
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;

    const ts = nowWibIso();
    const nextStatus = getNextStatus(target.status);
    const nextProgress =
      nextStatus === 'Selesai'
        ? 100
        : nextStatus === 'Dikerjakan' && target.progress === 0
          ? 30
          : nextStatus === 'Belum Mulai'
            ? 0
            : target.progress;
    const nextCompletedAt = nextStatus === 'Selesai' ? ts : null;

    try {
      await updateTaskStatusDoc(
        firebaseUser.uid,
        taskId,
        nextStatus,
        nextProgress,
        nextCompletedAt
      );
      const nextTasks = tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: nextStatus,
              progress: nextProgress,
              completedAt: nextCompletedAt,
              completedDayIndex: undefined,
            }
          : t
      );
      setTasks(nextTasks);
      triggerTaskFlash(taskId);

      const snap = createSnapshotFromTasks(nextTasks, ts, `Status diubah ke ${nextStatus}`);
      setPrioritySnapshots((prev) => [...prev.slice(-29), snap]);
      void recordSmartEvaluationDoc(firebaseUser.uid, snap).catch(() => {});
      showToast(`Status diperbarui menjadi ${nextStatus}.`, 'success');
    } catch (err) {
      reportError(err, 'Gagal memperbarui status tugas.');
    }
  };

  const handleSaveCourse = async (
    payload: Omit<Course, 'id'>,
    existingId?: string
  ) => {
    if (!firebaseUser) return;
    try {
      const saved = await saveCourseDoc(firebaseUser.uid, payload, existingId);
      setCourses((prev) =>
        existingId
          ? prev.map((c) => (c.id === existingId ? saved : c))
          : [saved, ...prev]
      );
      showToast(
        existingId
          ? `Mata kuliah ${saved.code} diperbarui.`
          : `Mata kuliah ${saved.code} ditambahkan.`,
        'success'
      );
    } catch (err) {
      reportError(err, 'Gagal menyimpan mata kuliah ke Cloud Firestore.');
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!firebaseUser) return;
    const course = courses.find((c) => c.id === courseId);
    try {
      await deleteCourseDoc(firebaseUser.uid, courseId);
      setCourses((prev) => prev.filter((c) => c.id !== courseId));
      showToast(`Mata kuliah ${course?.code ?? ''} dihapus.`, 'success');
    } catch (err) {
      reportError(err, 'Gagal menghapus mata kuliah.');
    }
  };

  const handleUpdateAnalysis = async (
    result: PriorityAnalysisResult,
    historyEntry: AiHistoryEntry
  ) => {
    if (!firebaseUser) return;
    setAnalysis(result);
    setHistory((prev) => [historyEntry, ...prev]);
    try {
      await saveAiAnalysisDoc(firebaseUser.uid, result, historyEntry);
    } catch (err) {
      reportError(err, 'Analisis dibuat, namun gagal disimpan ke Cloud Firestore.');
    }
  };

  const handleSaveBreakdown = async (
    breakdown: TaskBreakdown,
    historyEntry: AiHistoryEntry
  ) => {
    if (!firebaseUser) return;
    setBreakdowns((prev) => ({
      ...prev,
      [breakdown.taskId]: breakdown,
    }));
    setHistory((prev) => [historyEntry, ...prev]);
    try {
      await saveAiBreakdownDoc(firebaseUser.uid, breakdown, historyEntry);
    } catch (err) {
      reportError(err, 'Breakdown dibuat, namun gagal disimpan ke Cloud Firestore.');
    }
  };

  const handleToggleSubtask = async (taskId: string, itemId: string) => {
    if (!firebaseUser) return;
    const existing = breakdowns[taskId];
    if (!existing) return;
    const targetItem = existing.items.find((i) => i.id === itemId);
    if (!targetItem) return;
    const nextCompleted = !targetItem.completed;

    setBreakdowns((prev) => {
      const current = prev[taskId];
      if (!current) return prev;
      return {
        ...prev,
        [taskId]: {
          ...current,
          items: current.items.map((item) =>
            item.id === itemId ? { ...item, completed: nextCompleted } : item
          ),
        },
      };
    });

    try {
      await toggleSubtaskCompletedDoc(firebaseUser.uid, taskId, itemId, nextCompleted);
    } catch (err) {
      // Revert optimistic toggle on failure
      setBreakdowns((prev) => {
        const current = prev[taskId];
        if (!current) return prev;
        return {
          ...prev,
          [taskId]: {
            ...current,
            items: current.items.map((item) =>
              item.id === itemId ? { ...item, completed: !nextCompleted } : item
            ),
          },
        };
      });
      reportError(err, 'Gagal memperbarui status subtugas.');
    }
  };

  const handleDeleteHistory = async (historyId: string) => {
    if (!firebaseUser) return;
    try {
      await deleteAiHistoryDoc(firebaseUser.uid, historyId);
      setHistory((prev) => prev.filter((h) => h.id !== historyId));
      showToast('Riwayat AI dihapus.', 'success');
    } catch (err) {
      reportError(err, 'Gagal menghapus riwayat AI.');
    }
  };

  const handleUpdateUser = async (profile: UserProfile) => {
    if (!firebaseUser) return;
    const normalized: UserProfile = {
      ...profile,
      email: firebaseUser.email ?? profile.email,
      initials: getInitials(profile.name),
    };
    try {
      await updateUserProfileDoc(firebaseUser.uid, normalized);
      setUser(normalized);
      showToast('Profil berhasil diperbarui.', 'success');
    } catch (err) {
      reportError(err, 'Gagal memperbarui profil akun.');
    }
  };

  const handleClearAccountData = async () => {
    if (!firebaseUser) return;
    try {
      await clearAllUserDataDocs(firebaseUser.uid);
      setCourses([]);
      setTasks([]);
      setAnalysis(null);
      setBreakdowns({});
      setHistory([]);
      setPrioritySnapshots([]);
      setTopsisComparisons([]);
      setSyncLogs([]);
      setSelectedTaskId(null);
      setCourseFilterForTasks('');
      showToast('Seluruh data pada akun ini berhasil dihapus.', 'info');
    } catch (err) {
      reportError(err, 'Gagal menghapus data akun.');
    }
  };

  const handleChangePreferredMethod = async (method: SpkMethod) => {
    if (!firebaseUser) return;
    setPreferredMethod(method);
    try {
      await updateUserPreferencesDoc(firebaseUser.uid, { defaultMethod: method });
      showToast(
        `Metode SPK utama diubah ke ${method === 'topsis' ? 'TOPSIS' : 'SMART'}.`,
        'success'
      );
    } catch (err) {
      reportError(err, 'Gagal menyimpan preferensi metode SPK.');
    }
  };

  const handleSaveTopsisComparison = async (record: TopsisComparisonRecord) => {
    if (!firebaseUser) return;
    try {
      await saveTopsisComparisonDoc(firebaseUser.uid, record);
      setTopsisComparisons((prev) => [record, ...prev.slice(0, 29)]);
      showToast('Evaluasi perbandingan SMART vs TOPSIS berhasil disimpan.', 'success');
    } catch (err) {
      reportError(err, 'Gagal menyimpan riwayat evaluasi SPK.');
    }
  };

  const handleDeleteTopsisComparison = async (comparisonId: string) => {
    if (!firebaseUser) return;
    try {
      await deleteTopsisComparisonDoc(firebaseUser.uid, comparisonId);
      setTopsisComparisons((prev) => prev.filter((c) => c.id !== comparisonId));
      showToast('Riwayat evaluasi SPK dihapus.', 'success');
    } catch (err) {
      reportError(err, 'Gagal menghapus riwayat evaluasi SPK.');
    }
  };

  const handleApplySimakSync = async (
    diff: SimakDiffPreview,
    logEntry: SyncLogEntry
  ) => {
    if (!firebaseUser) return;
    try {
      await applySimakSyncBatch(firebaseUser.uid, diff, logEntry);
      const ws = await loadUserWorkspace(firebaseUser);
      setCourses(ws.courses);
      setTasks(ws.tasks);
      setSyncLogs(ws.syncLogs);
      if (!selectedTaskId && ws.tasks[0]) {
        setSelectedTaskId(ws.tasks[0].id);
      }

      const snap = createSnapshotFromTasks(
        ws.tasks,
        logEntry.timestamp,
        `Sinkronisasi SIMAK (${logEntry.tasksAdded} baru, ${logEntry.tasksUpdated} update)`
      );
      setPrioritySnapshots((prev) => [...prev.slice(-29), snap]);
      void recordSmartEvaluationDoc(firebaseUser.uid, snap).catch(() => {});

      showToast(
        `Sinkronisasi selesai: +${logEntry.tasksAdded} tugas baru, ${logEntry.tasksUpdated} diperbarui.`,
        'success'
      );
    } catch (err) {
      reportError(err, 'Gagal menyimpan hasil sinkronisasi SIMAK ke Cloud Firestore.');
      throw err;
    }
  };

  const handleDeleteSyncLog = async (logId: string) => {
    if (!firebaseUser) return;
    try {
      await deleteSyncLogDoc(firebaseUser.uid, logId);
      setSyncLogs((prev) => prev.filter((l) => l.id !== logId));
      showToast('Riwayat sinkronisasi dihapus.', 'success');
    } catch (err) {
      reportError(err, 'Gagal menghapus riwayat sinkronisasi.');
    }
  };

  const handleDeleteLegacyLocalData = () => {
    removeLegacyLocalData();
    setHasLegacyLocalData(false);
    setLegacyData(null);
    setMigrationOpen(false);
    showToast('Arsip data lokal browser berhasil dihapus.', 'info');
  };

  // 1) Auth Readiness Loading Screen
  if (!authReady) {
    return (
      <div className="min-h-screen bg-background text-on-surface flex flex-col items-center justify-center gap-gutter-md p-gutter-lg">
        <BrandLogo size="md" />
        <div className="flex items-center gap-2 text-on-surface-secondary font-body text-body-sm">
          <span
            className="material-symbols-outlined text-[18px] text-crimson tw-spin"
            aria-hidden="true"
          >
            progress_activity
          </span>
          <span>Memeriksa sesi akun...</span>
        </div>
      </div>
    );
  }

  // 2) Unauthenticated -> Login Page
  if (!firebaseUser) {
    return (
      <>
        <LoginPage onShowToast={showToast} />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  // 3) Email/Password User Not Verified -> Verification Gate
  if (!emailVerified) {
    return (
      <>
        <div className="min-h-screen bg-background text-on-surface flex items-center justify-center p-gutter-lg">
          <div className="tw-enter bg-surface border border-border rounded-md p-gutter-lg lg:p-gutter-xl max-w-md w-full flex flex-col gap-gutter-md">
            <BrandLogo size="sm" />
            <div className="flex items-start gap-3 pt-2 border-t border-border">
              <span className="w-10 h-10 rounded bg-ai-violet-tint border border-ai-violet/40 text-ai-violet-text flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  mark_email_unread
                </span>
              </span>
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">
                  Verifikasi Email Diperlukan
                </h1>
                <p className="font-body text-body-sm text-on-surface-secondary mt-1">
                  Kami telah mengirim tautan verifikasi ke{' '}
                  <strong className="text-on-surface">{firebaseUser.email}</strong>. Buka tautan
                  tersebut untuk mengaktifkan penyimpanan cloud yang terisolasi.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                disabled={checkingVerification}
                onClick={handleCheckVerification}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-crimson hover:bg-crimson-hover disabled:opacity-75 text-background font-label text-label-md font-semibold transition-colors duration-state-change"
              >
                {checkingVerification && (
                  <span className="material-symbols-outlined text-[18px] tw-spin" aria-hidden="true">
                    progress_activity
                  </span>
                )}
                <span>Saya Sudah Verifikasi (Muat Ulang)</span>
              </button>

              <button
                type="button"
                disabled={resendingVerification}
                onClick={handleResendVerification}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-surface-elevated border border-border hover:bg-border/60 disabled:opacity-70 text-on-surface font-label text-label-sm transition-colors duration-state-change"
              >
                {resendingVerification
                  ? 'Mengirim ulang...'
                  : 'Kirim Ulang Email Verifikasi'}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2 text-on-surface-muted hover:text-critical font-label text-label-sm transition-colors duration-state-change"
              >
                Keluar &amp; Gunakan Akun Lain
              </button>
            </div>
          </div>
        </div>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  // 4) Verified User Loading Workspace
  if (workspaceLoading) {
    return (
      <div className="min-h-screen bg-background text-on-surface flex flex-col items-center justify-center gap-gutter-md p-gutter-lg">
        <BrandLogo size="md" />
        <div className="flex items-center gap-2 text-on-surface-secondary font-body text-body-sm">
          <span
            className="material-symbols-outlined text-[18px] text-ai-violet-text tw-spin"
            aria-hidden="true"
          >
            progress_activity
          </span>
          <span>Memuat data pribadi {firebaseUser.email}...</span>
        </div>
      </div>
    );
  }

  // 5) Workspace Load Error Screen
  if (workspaceError) {
    return (
      <>
        <div className="min-h-screen bg-background text-on-surface flex items-center justify-center p-gutter-lg">
          <div className="bg-surface border border-critical/40 rounded-md p-gutter-lg max-w-md w-full flex flex-col gap-gutter-md text-center">
            <span
              className="material-symbols-outlined text-[32px] text-critical mx-auto"
              aria-hidden="true"
            >
              cloud_off
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">
              Gagal Memuat Workspace
            </h1>
            <p className="font-body text-body-sm text-on-surface-secondary">{workspaceError}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2 rounded bg-surface-elevated border border-border text-on-surface font-label text-label-sm"
              >
                Keluar
              </button>
              <button
                type="button"
                onClick={() => void hydrateWorkspace(firebaseUser)}
                className="px-4 py-2 rounded bg-crimson hover:bg-crimson-hover text-background font-label text-label-sm font-semibold"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        </div>
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const aiDotClass = aiBusy
    ? 'bg-ai-violet'
    : aiStatus?.configured === false
      ? 'bg-high'
      : 'bg-success';

  const modelDisplay =
    aiStatus?.modelLabel ??
    (aiStatus?.model === 'gemini-3.5-flash-lite'
      ? 'Gemini Flash Lite'
      : aiStatus?.model === 'gemini-helium'
        ? 'Gemini Flash'
        : aiStatus?.model ?? 'Gemini Flash Lite');

  const aiStatusText = aiBusy
    ? `${modelDisplay} • Memproses`
    : aiStatus?.configured === false
      ? 'GEMINI_API_KEY belum aktif'
      : `${modelDisplay} • Aktif`;

  const pageMeta = (() => {
    switch (activePage) {
      case 'tasks':
        return {
          breadcrumb: 'TaskWise AI / Tugas & SMART',
          title: 'Tugas & Penilaian SMART',
          subtitle: 'Kelola tugas akademik dan tentukan prioritas secara objektif (skala 1–5).',
          headerRight: (
            <>
              <div
                className="hidden sm:inline-flex items-center rounded bg-surface border border-border p-0.5"
                role="group"
                aria-label="Status tampilan"
              >
                {(
                  [
                    { id: 'list', label: 'Daftar' },
                    { id: 'loading', label: 'Memuat' },
                    { id: 'empty', label: 'Kosong' },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setTasksViewMode(btn.id)}
                    className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                      tasksViewMode === btn.id
                        ? 'bg-surface-elevated text-on-surface'
                        : 'text-on-surface-secondary hover:text-on-surface'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-crimson hover:bg-crimson-hover active:scale-[0.98] text-background font-label text-label-lg font-semibold transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                <span>Tambah Tugas</span>
              </button>
            </>
          ),
        };
      case 'courses':
        return {
          breadcrumb: 'TaskWise AI / Mata Kuliah',
          title: 'Mata Kuliah',
          subtitle: 'Kelola mata kuliah dan kelompok tugas akademik.',
          headerRight: (
            <button
              type="button"
              onClick={() => {
                setEditingCourse(null);
                setCourseModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-crimson hover:bg-crimson-hover active:scale-[0.98] text-background font-label text-label-lg font-semibold transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add
              </span>
              <span>Tambah Mata Kuliah</span>
            </button>
          ),
        };
      case 'spk':
        return {
          breadcrumb: 'TaskWise AI / Perbandingan SPK',
          title: 'Perbandingan Metode SPK',
          subtitle: 'Evaluasi objektif ranking tugas dengan SMART (utama) dan TOPSIS (pembanding).',
          headerRight: (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-surface border border-border font-mono text-mono-sm text-on-surface-secondary">
              <span
                className={`w-2 h-2 rounded-full ${
                  preferredMethod === 'topsis' ? 'bg-ai-violet' : 'bg-crimson'
                }`}
                aria-hidden="true"
              />
              <span>Aktif: {preferredMethod === 'topsis' ? 'TOPSIS' : 'SMART'}</span>
            </div>
          ),
        };
      case 'sync':
        return {
          breadcrumb: 'TaskWise AI / Sinkronisasi SIMAK',
          title: 'Sinkronisasi SIMAK UNIKMA',
          subtitle: 'Tarik mata kuliah & tugas secara read-only lewat Automatic Sync atau JSON Importer.',
          headerRight: (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-surface border border-border font-mono text-mono-sm text-on-surface-secondary">
              <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
              <span>Read-Only • Aman</span>
            </div>
          ),
        };
      case 'assistant':
        return {
          breadcrumb: 'TaskWise AI / Asisten AI',
          title: 'Asisten AI',
          subtitle: 'Analisis prioritas dan pecah tugas kompleks menjadi langkah nyata.',
          headerRight: (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-ai-violet-tint border border-ai-violet/40">
              <span
                className={`w-2 h-2 rounded-full transition-colors duration-state-change ${aiDotClass}`}
                aria-hidden="true"
              />
              <span className="font-mono text-mono-sm text-ai-violet-text">
                {aiStatusText}
              </span>
            </div>
          ),
        };
      default:
        return {
          breadcrumb: 'TaskWise AI / Overview',
          title: 'Dashboard Produktivitas',
          subtitle: undefined,
          headerRight: (
            <>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-border font-mono text-mono-sm text-on-surface-secondary">
                <span
                  className="material-symbols-outlined text-[16px] text-on-surface-muted"
                  aria-hidden="true"
                >
                  calendar_today
                </span>
                {formatTodayLabelWIB()}
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-crimson hover:bg-crimson-hover active:scale-[0.98] text-background font-label text-label-lg font-semibold transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                <span>Tambah Tugas</span>
              </button>
            </>
          ),
        };
    }
  })();

  return (
    <>
      <AppShell
        activePage={activePage}
        onNavigate={(page) => {
          setActivePage(page);
          if (page !== 'tasks') {
            setCourseFilterForTasks('');
          }
        }}
        user={user}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={() => void handleLogout()}
        breadcrumb={pageMeta.breadcrumb}
        title={pageMeta.title}
        subtitle={pageMeta.subtitle}
        headerRight={pageMeta.headerRight}
      >
        {activePage === 'dashboard' && (
          <DashboardPage
            user={user}
            tasks={tasks}
            courses={courses}
            prioritySnapshots={prioritySnapshots}
            onOpenAiAssistant={() => setActivePage('assistant')}
            onViewAllTasks={() => {
              setCourseFilterForTasks('');
              setActivePage('tasks');
            }}
            onInspectTask={(taskId) => {
              setSelectedTaskId(taskId);
              setCourseFilterForTasks('');
              setActivePage('tasks');
            }}
          />
        )}

        {activePage === 'tasks' && (
          <TasksSmartPage
            tasks={tasks}
            courses={courses}
            viewMode={tasksViewMode}
            initialCourseFilter={courseFilterForTasks}
            selectedTaskId={selectedTaskId}
            lastMutatedTaskId={lastMutatedTaskId}
            preferredMethod={preferredMethod}
            onSelectTask={setSelectedTaskId}
            onAddTask={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
            onEditTask={(task) => {
              setEditingTask(task);
              setTaskModalOpen(true);
            }}
            onDeleteTask={(id) => void handleDeleteTask(id)}
            onCycleStatus={(id) => void handleCycleStatus(id)}
            onBreakdownWithAi={(taskId) => {
              setAiPreselectedTaskId(taskId);
              setActivePage('assistant');
            }}
            onResetViewMode={() => setTasksViewMode('list')}
            onClearCourseFilter={() => setCourseFilterForTasks('')}
            onOpenSpkComparison={() => setActivePage('spk')}
          />
        )}

        {activePage === 'courses' && (
          <CoursesPage
            courses={courses}
            tasks={tasks}
            onEditCourse={(course) => {
              setEditingCourse(course);
              setCourseModalOpen(true);
            }}
            onDeleteCourse={(id) => void handleDeleteCourse(id)}
            onViewCourseTasks={(courseCode) => {
              setCourseFilterForTasks(courseCode);
              setTasksViewMode('list');
              setActivePage('tasks');
            }}
          />
        )}

        {activePage === 'spk' && (
          <SpkComparisonPage
            tasks={tasks}
            courses={courses}
            preferredMethod={preferredMethod}
            comparisons={topsisComparisons}
            onChangePreferredMethod={(m) => void handleChangePreferredMethod(m)}
            onSaveComparison={handleSaveTopsisComparison}
            onDeleteComparison={(id) => void handleDeleteTopsisComparison(id)}
            onInspectTask={(taskId) => {
              setSelectedTaskId(taskId);
              setCourseFilterForTasks('');
              setActivePage('tasks');
            }}
            onAddTask={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          />
        )}

        {activePage === 'sync' && (
          <CampusSyncPage
            firebaseUser={firebaseUser}
            courses={courses}
            tasks={tasks}
            syncLogs={syncLogs}
            onApplySync={handleApplySimakSync}
            onDeleteSyncLog={handleDeleteSyncLog}
            onShowToast={showToast}
          />
        )}

        {activePage === 'assistant' && (
          <AiAssistantPage
            tasks={tasks}
            courses={courses}
            analysis={analysis}
            breakdowns={breakdowns}
            history={history}
            preselectedTaskId={aiPreselectedTaskId}
            onAnalysisStatusChange={setAiBusy}
            onUpdateAnalysis={(res, entry) => void handleUpdateAnalysis(res, entry)}
            onSaveBreakdown={(bd, entry) => void handleSaveBreakdown(bd, entry)}
            onToggleSubtask={(tId, sId) => void handleToggleSubtask(tId, sId)}
            onDeleteHistory={(id) => void handleDeleteHistory(id)}
            onShowToast={showToast}
          />
        )}
      </AppShell>

      <TaskModal
        open={taskModalOpen}
        editingTask={editingTask}
        courses={courses}
        onClose={() => setTaskModalOpen(false)}
        onSave={(payload, existingId) => void handleSaveTask(payload, existingId)}
      />

      <CourseModal
        open={courseModalOpen}
        editingCourse={editingCourse}
        onClose={() => setCourseModalOpen(false)}
        onSave={(payload, existingId) => void handleSaveCourse(payload, existingId)}
      />

      <SettingsModal
        open={settingsOpen}
        user={user}
        hasLegacyLocalData={hasLegacyLocalData}
        onClose={() => setSettingsOpen(false)}
        onUpdateUser={(profile) => void handleUpdateUser(profile)}
        onClearAccountData={handleClearAccountData}
        onDeleteLegacyLocalData={handleDeleteLegacyLocalData}
      />

      <MigrationModal
        open={migrationOpen}
        legacyData={legacyData}
        userEmail={firebaseUser.email ?? user.email}
        migrating={migrating}
        onImport={() => void handleImportLegacyData()}
        onSkip={() => void handleSkipLegacyMigration()}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
