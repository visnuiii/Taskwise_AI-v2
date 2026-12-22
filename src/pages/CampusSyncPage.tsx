import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { User } from 'firebase/auth';
import type {
  Course,
  SimakReachabilityStatus,
  SyncLogEntry,
  SyncMode,
  Task,
} from '../types';
import {
  buildSyncLogEntry,
  computeSimakDiff,
  getReferenceLinkVisualMeta,
  getTaskReferenceLinks,
  normalizeSimakPayload,
  SIMAK_CONSOLE_EXPORT_SNIPPET,
} from '../utils/simakSync';
import type { SimakDiffPreview } from '../utils/simakSync';
import { formatDateTimeWIB } from '../utils/smart';
import type { ToastVariant } from '../components/Toast';

interface CampusSyncPageProps {
  firebaseUser: User;
  courses: Course[];
  tasks: Task[];
  syncLogs: SyncLogEntry[];
  onApplySync: (diff: SimakDiffPreview, logEntry: SyncLogEntry) => Promise<void>;
  onDeleteSyncLog: (logId: string) => Promise<void>;
  onShowToast: (message: string, variant?: ToastVariant) => void;
}

export function CampusSyncPage({
  firebaseUser,
  courses,
  tasks,
  syncLogs,
  onApplySync,
  onDeleteSyncLog,
  onShowToast,
}: CampusSyncPageProps) {
  const [activeTab, setActiveTab] = useState<'auto' | 'json'>('auto');
  const [reachability, setReachability] = useState<SimakReachabilityStatus | null>(null);
  const [checkingConn, setCheckingConn] = useState(false);

  // Ephemeral credentials held strictly in component memory (cleared on unmount)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [useCookieMode, setUseCookieMode] = useState(false);
  const [sessionCookie, setSessionCookie] = useState('');
  const [connectedStudent, setConnectedStudent] = useState<string | null>(null);
  const [syncingAuto, setSyncingAuto] = useState(false);
  const [autoError, setAutoError] = useState('');
  const [syncWarnings, setSyncWarnings] = useState<string[]>([]);

  // JSON importer state
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [showSnippet, setShowSnippet] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Preview state before persisting to Firestore
  const [previewMode, setPreviewMode] = useState<SyncMode | null>(null);
  const [diffPreview, setDiffPreview] = useState<SimakDiffPreview | null>(null);
  const [applying, setApplying] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      // Ensure ephemeral credentials are cleared on unmount
      setPassword('');
      setSessionCookie('');
    };
  }, []);

  const manualTaskCount = tasks.filter((t) => t.source !== 'simak').length;
  const syncedTaskCount = tasks.filter((t) => t.source === 'simak').length;
  const syncedCourseCount = courses.filter((c) => c.source === 'simak').length;

  const handleCheckConnection = async () => {
    setCheckingConn(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/sync/simak/check', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as SimakReachabilityStatus & { error?: string };
      if (!res.ok && !data.checkedAt) {
        throw new Error(data.error || 'Gagal memeriksa koneksi ke server SIMAK.');
      }
      setReachability(data);
      if (data.cloudflareBlocked) {
        onShowToast('Server diblokir Cloudflare. Gunakan JSON Importer sebagai fallback.', 'info');
      } else if (data.reachable) {
        onShowToast('API SIMAK UNIKMA dapat dijangkau oleh server.', 'success');
      } else {
        onShowToast(data.message || 'Endpoint SIMAK belum dapat dijangkau.', 'info');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memeriksa koneksi SIMAK.';
      onShowToast(msg, 'error');
    } finally {
      setCheckingConn(false);
    }
  };

  const runAutomaticSync = async () => {
    setAutoError('');
    setSyncWarnings([]);
    if (useCookieMode) {
      if (!sessionCookie.trim()) {
        setAutoError('Tempel nilai cookie sesi SIMAKSPA terlebih dahulu.');
        return;
      }
    } else if (!username.trim() || !password) {
      setAutoError('Masukkan NIM/Username dan Password SIMAK UNIKMA.');
      return;
    }

    setSyncingAuto(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/sync/simak', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          useCookieMode
            ? { sessionCookie: sessionCookie.trim() }
            : { username: username.trim(), password, role: 'mahasiswa' }
        ),
      });

      const payload = (await res.json()) as {
        error?: string;
        cloudflareBlocked?: boolean;
        warnings?: string[];
        mahasiswa?: { nama?: string; nim?: string } | null;
        rows?: unknown[];
        details?: Record<string, unknown>;
      };

      if (!res.ok) {
        if (payload.cloudflareBlocked) {
          setReachability({
            reachable: false,
            cloudflareBlocked: true,
            httpStatus: res.status,
            message:
              payload.error ||
              'Akses diblokir Cloudflare. Gunakan JSON Importer sebagai fallback aman.',
            checkedAt: new Date().toISOString(),
          });
          setActiveTab('json');
        }
        setAutoError(
          payload.error || 'Sinkronisasi otomatis gagal. Coba lagi atau gunakan JSON Importer.'
        );
        return;
      }

      const normalized = normalizeSimakPayload(payload);
      if (!normalized.ok) {
        setAutoError(normalized.error);
        return;
      }

      const diff = computeSimakDiff(normalized, courses, tasks);
      setConnectedStudent(diff.studentLabel);
      setSyncWarnings(Array.isArray(payload.warnings) ? payload.warnings : []);
      setPreviewMode('auto_express');
      setDiffPreview(diff);
      onShowToast(
        'Data SIMAK berhasil ditarik. Periksa preview sebelum menyimpan ke akunmu.',
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Koneksi ke backend sinkronisasi terputus. Coba gunakan JSON Importer.';
      setAutoError(msg);
    } finally {
      setSyncingAuto(false);
    }
  };

  const handleAutoSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAutomaticSync();
  };

  const handleDisconnectMemory = () => {
    setUsername('');
    setPassword('');
    setSessionCookie('');
    setConnectedStudent(null);
    setAutoError('');
    setSyncWarnings([]);
    onShowToast('Kredensial sementara dihapus dari memori halaman.', 'info');
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setJsonError('Ukuran file JSON maksimal 5 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setJsonText(content);
      setJsonError('');
      onShowToast(`File ${file.name} berhasil dimuat.`, 'info');
    };
    reader.onerror = () => {
      setJsonError('Gagal membaca file JSON.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleValidateJson = () => {
    setJsonError('');
    setSyncWarnings([]);
    const trimmed = jsonText.trim();
    if (!trimmed) {
      setJsonError('Tempel data JSON hasil ekspor SIMAK atau unggah file .json terlebih dahulu.');
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      setJsonError('Format JSON tidak valid. Pastikan tanda kutip dan kurung kurawal lengkap.');
      return;
    }

    const normalized = normalizeSimakPayload(parsed);
    if (!normalized.ok) {
      setJsonError(normalized.error);
      return;
    }

    const diff = computeSimakDiff(normalized, courses, tasks);
    setPreviewMode('json_import');
    setDiffPreview(diff);
    onShowToast('Validasi JSON berhasil! Tinjau perubahan sebelum menyimpan.', 'success');
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(SIMAK_CONSOLE_EXPORT_SNIPPET);
      onShowToast('Skrip ekspor read-only disalin ke clipboard.', 'success');
    } catch {
      onShowToast('Gagal menyalin otomatis. Pilih teks skrip secara manual.', 'info');
    }
  };

  const handleApplyPreview = async () => {
    if (!diffPreview || !previewMode) return;
    setApplying(true);
    try {
      const logEntry = buildSyncLogEntry(previewMode, diffPreview);
      await onApplySync(diffPreview, logEntry);
      setDiffPreview(null);
      setPreviewMode(null);
      setSyncWarnings([]);
      if (previewMode === 'json_import') {
        setJsonText('');
      }
    } finally {
      setApplying(false);
    }
  };

  const canSyncNow = useCookieMode
    ? Boolean(sessionCookie.trim())
    : Boolean(username.trim() && password);

  const connStatusBadge = (() => {
    if (!reachability) {
      return {
        label: 'Belum Dicek',
        dot: 'bg-on-surface-muted',
        text: 'text-on-surface-secondary',
        border: 'border-border',
        bg: 'bg-background-secondary',
      };
    }
    if (reachability.cloudflareBlocked) {
      return {
        label: 'Diblokir Cloudflare',
        dot: 'bg-high',
        text: 'text-high',
        border: 'border-high/40',
        bg: 'bg-high/10',
      };
    }
    if (reachability.reachable) {
      return {
        label: `API Terjangkau (${reachability.httpStatus})`,
        dot: 'bg-success',
        text: 'text-success',
        border: 'border-success/40',
        bg: 'bg-success/10',
      };
    }
    return {
      label: `Tidak Terjangkau (${reachability.httpStatus})`,
      dot: 'bg-critical',
      text: 'text-critical',
      border: 'border-critical/40',
      bg: 'bg-critical-tint',
    };
  })();

  const totalPendingChanges = diffPreview
    ? diffPreview.courses.added.length +
      diffPreview.courses.updated.length +
      diffPreview.tasks.added.length +
      diffPreview.tasks.updated.length
    : 0;

  return (
    <>
      {/* Connection Status & Overview Strip */}
      <section className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded bg-crimson-tint border border-crimson/30 text-crimson-text flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                sync
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-headline-md text-on-surface">
                  SIMAK UNIKMA Campus Sync
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm border font-mono text-[11px] ${connStatusBadge.bg} ${connStatusBadge.border} ${connStatusBadge.text}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${connStatusBadge.dot}`}
                    aria-hidden="true"
                  />
                  {connStatusBadge.label}
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-secondary mt-1">
                Integrasi read-only untuk menarik mata kuliah dan tugas dari{' '}
                <span className="font-mono text-on-surface">simak.unikma.ac.id</span>.
                Password maupun cookie sesi tidak pernah disimpan atau dicatat ke log.
              </p>
              {reachability && (
                <p className="font-body text-[12px] text-on-surface-muted mt-1.5">
                  {reachability.message}{' '}
                  <span className="font-mono">
                    ({formatDateTimeWIB(reachability.checkedAt)})
                  </span>
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={checkingConn}
            onClick={() => void handleCheckConnection()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-surface-elevated border border-border hover:bg-border/60 disabled:opacity-60 text-on-surface font-label text-label-sm transition-colors duration-state-change shrink-0"
          >
            <span
              className={`material-symbols-outlined text-[16px] ${checkingConn ? 'tw-spin' : ''}`}
              aria-hidden="true"
            >
              {checkingConn ? 'progress_activity' : 'wifi_tethering'}
            </span>
            <span>{checkingConn ? 'Memeriksa...' : 'Cek Koneksi Server'}</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm pt-gutter-sm border-t border-border">
          <div className="bg-background-secondary border border-border rounded p-3">
            <span className="font-label text-label-sm text-on-surface-muted block">
              MK Tersinkron
            </span>
            <span className="font-mono text-mono-lg text-on-surface tabular-nums mt-0.5 block">
              {syncedCourseCount}
            </span>
          </div>
          <div className="bg-background-secondary border border-border rounded p-3">
            <span className="font-label text-label-sm text-on-surface-muted block">
              Tugas Tersinkron
            </span>
            <span className="font-mono text-mono-lg text-ai-violet-text tabular-nums mt-0.5 block">
              {syncedTaskCount}
            </span>
          </div>
          <div className="bg-background-secondary border border-border rounded p-3">
            <span className="font-label text-label-sm text-on-surface-muted block">
              Tugas Manual Aman
            </span>
            <span className="font-mono text-mono-lg text-success tabular-nums mt-0.5 block">
              {manualTaskCount}
            </span>
          </div>
          <div className="bg-background-secondary border border-border rounded p-3">
            <span className="font-label text-label-sm text-on-surface-muted block">
              Sinkron Terakhir
            </span>
            <span className="font-mono text-mono-sm text-on-surface mt-1 block truncate">
              {syncLogs[0] ? formatDateTimeWIB(syncLogs[0].timestamp) : 'Belum pernah'}
            </span>
          </div>
        </div>
      </section>

      {/* Mode Switcher & Workspace */}
      <section className="tw-enter bg-surface border border-border rounded-md overflow-hidden">
        <div className="px-gutter-lg pt-gutter-md pb-0 border-b border-border flex flex-wrap items-center justify-between gap-gutter-sm bg-background-secondary/60">
          <div className="flex items-center gap-1" role="tablist" aria-label="Metode sinkronisasi">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'auto'}
              onClick={() => setActiveTab('auto')}
              className={`px-4 py-2.5 font-label text-label-md border-b-2 transition-colors duration-state-change inline-flex items-center gap-2 ${
                activeTab === 'auto'
                  ? 'border-crimson text-crimson-text'
                  : 'border-transparent text-on-surface-secondary hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                cloud_sync
              </span>
              <span>Automatic Campus Sync</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'json'}
              onClick={() => setActiveTab('json')}
              className={`px-4 py-2.5 font-label text-label-md border-b-2 transition-colors duration-state-change inline-flex items-center gap-2 ${
                activeTab === 'json'
                  ? 'border-ai-violet text-ai-violet-text'
                  : 'border-transparent text-on-surface-secondary hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                upload_file
              </span>
              <span>JSON Importer (Google SSO)</span>
            </button>
          </div>

          {connectedStudent && (
            <div className="pb-2 flex items-center gap-2">
              <span className="font-mono text-[11px] text-success">
                Terhubung sesi sementara: {connectedStudent}
              </span>
              <button
                type="button"
                onClick={handleDisconnectMemory}
                className="text-[11px] font-label text-on-surface-muted hover:text-critical transition-colors duration-state-change"
              >
                Kosongkan
              </button>
            </div>
          )}
        </div>

        {/* Tab 1: Automatic Campus Sync */}
        {activeTab === 'auto' && (
          <form onSubmit={handleAutoSubmit} className="p-gutter-lg flex flex-col gap-gutter-md">
            <div className="bg-background-secondary border border-border rounded p-3.5 flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-medium shrink-0 mt-0.5"
                aria-hidden="true"
              >
                shield
              </span>
              <p className="font-body text-body-sm text-on-surface-secondary">
                Backend Express membuka sesi HTTPS sementara ke SIMAK (read-only), menarik daftar
                kelas dan detail tugas, lalu langsung menutup sesi (<code className="font-mono text-on-surface">auth/logout</code>).
                Kredensial hanya ada di memori halaman selama tab ini terbuka. Untuk pengguna{' '}
                <strong className="text-on-surface">Google SSO (@unikma.ac.id)</strong>, gunakan tab{' '}
                <button
                  type="button"
                  onClick={() => setActiveTab('json')}
                  className="underline text-ai-violet-text hover:opacity-85"
                >
                  JSON Importer
                </button>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setUseCookieMode(false);
                  setAutoError('');
                }}
                className={`px-3 py-1.5 rounded-sm border font-label text-label-sm transition-colors duration-state-change ${
                  !useCookieMode
                    ? 'bg-crimson-tint border-crimson/40 text-crimson-text'
                    : 'bg-background-secondary border-border text-on-surface-secondary hover:text-on-surface'
                }`}
              >
                Akun SIMAK (NIM &amp; Password)
              </button>
              <button
                type="button"
                onClick={() => {
                  setUseCookieMode(true);
                  setAutoError('');
                }}
                className={`px-3 py-1.5 rounded-sm border font-label text-label-sm transition-colors duration-state-change ${
                  useCookieMode
                    ? 'bg-ai-violet-tint border-ai-violet/40 text-ai-violet-text'
                    : 'bg-background-secondary border-border text-on-surface-secondary hover:text-on-surface'
                }`}
              >
                Cookie Sesi Sementara (SIMAKSPA)
              </button>
            </div>

            {!useCookieMode ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    NIM / Username SIMAK
                  </span>
                  <input
                    type="text"
                    autoComplete="off"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: 230101001"
                    className="w-full px-3.5 py-2.5 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-on-surface-secondary">
                    Password SIMAK (tidak disimpan)
                  </span>
                  <div className="relative flex items-center">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password sementara"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label="Tampilkan atau sembunyikan password"
                      className="absolute right-2.5 p-1 text-on-surface-muted hover:text-on-surface"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </label>
              </div>
            ) : (
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Nilai Cookie Sesi <code className="font-mono text-on-surface">SIMAKSPA</code> (sekali pakai)
                </span>
                <input
                  type="password"
                  autoComplete="off"
                  value={sessionCookie}
                  onChange={(e) => setSessionCookie(e.target.value)}
                  placeholder="Tempel nilai cookie SIMAKSPA=..."
                  className="w-full px-3.5 py-2.5 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-mono text-mono-sm focus:border-ai-violet focus-visible:ring-2 focus-visible:ring-ai-violet focus:outline-none transition-colors duration-state-change"
                />
                <span className="font-body text-[12px] text-on-surface-muted">
                  Digunakan hanya untuk satu permintaan sinkronisasi dan langsung dibuang oleh server.
                </span>
              </label>
            )}

            {autoError && (
              <div className="bg-critical-tint border border-critical/40 rounded p-3 flex items-start gap-2 text-critical font-body text-body-sm">
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  error
                </span>
                <span>{autoError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-1">
              <p className="font-body text-[12px] text-on-surface-muted">
                Catatan: jika Cloudflare memblokir koneksi, sinkronisasi otomatis akan berhenti
                aman dan berpindah ke JSON Importer.
              </p>

              <div className="flex items-center gap-2">
                {connectedStudent && (
                  <button
                    type="button"
                    disabled={syncingAuto || !canSyncNow}
                    onClick={() => void runAutomaticSync()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-surface-elevated border border-border hover:bg-border/60 disabled:opacity-60 text-on-surface font-label text-label-md transition-colors duration-state-change"
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] ${syncingAuto ? 'tw-spin' : ''}`}
                      aria-hidden="true"
                    >
                      refresh
                    </span>
                    <span>Sync Now</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={syncingAuto}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-crimson hover:bg-crimson-hover disabled:opacity-65 text-background font-label text-label-md font-semibold transition-colors duration-state-change"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${syncingAuto ? 'tw-spin' : ''}`}
                    aria-hidden="true"
                  >
                    {syncingAuto ? 'progress_activity' : 'link'}
                  </span>
                  <span>
                    {syncingAuto ? 'Menarik Data SIMAK...' : 'Hubungkan & Tarik Data'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Tab 2: JSON Importer */}
        {activeTab === 'json' && (
          <div className="p-gutter-lg flex flex-col gap-gutter-md">
            <div className="bg-ai-violet-tint/40 border border-ai-violet/30 rounded p-3.5 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span
                    className="material-symbols-outlined text-[18px] text-ai-violet-text shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    info
                  </span>
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    Direkomendasikan untuk pengguna <strong className="text-on-surface">Google SSO (@unikma.ac.id)</strong>{' '}
                    atau saat koneksi server diblokir Cloudflare. Data divalidasi secara lokal dan
                    ditampilkan sebagai preview sebelum disimpan ke akun Firestore-mu.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSnippet((prev) => !prev)}
                  className="px-2.5 py-1 rounded-sm bg-surface border border-ai-violet/40 text-ai-violet-text hover:bg-ai-violet/20 font-label text-[11px] shrink-0 transition-colors duration-state-change"
                >
                  {showSnippet ? 'Tutup Panduan' : 'Panduan Ekspor'}
                </button>
              </div>

              {showSnippet && (
                <div className="mt-1 pt-2 border-t border-ai-violet/25 flex flex-col gap-2">
                  <p className="font-body text-[12px] text-on-surface-secondary">
                    1. Login ke <span className="font-mono text-on-surface">simak.unikma.ac.id</span> di tab browser yang sama.
                    2. Buka DevTools Console, lalu jalankan skrip read-only berikut untuk menyalin daftar kelas &amp; tugas ke clipboard.
                  </p>
                  <div className="relative">
                    <pre className="bg-background border border-border rounded p-3 text-[11px] font-mono text-on-surface-secondary overflow-x-auto max-h-48">
                      {SIMAK_CONSOLE_EXPORT_SNIPPET}
                    </pre>
                    <button
                      type="button"
                      onClick={() => void handleCopySnippet()}
                      className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-sm bg-surface-elevated border border-border hover:bg-border text-on-surface font-label text-[11px]"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        content_copy
                      </span>
                      <span>Salin</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Tempel JSON hasil ekspor SIMAK atau unggah file <code className="font-mono">.json</code>
              </span>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-elevated border border-border hover:bg-border/60 text-on-surface font-label text-label-sm transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    folder_open
                  </span>
                  <span>Pilih File .json</span>
                </button>
              </div>
            </div>

            <textarea
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                if (jsonError) setJsonError('');
              }}
              rows={8}
              placeholder={'{\n  "mahasiswa": { "nama": "...", "nim": "..." },\n  "rows": [ ... ],\n  "details": { ... }\n}'}
              className="w-full px-3.5 py-3 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-mono text-[12px] focus:border-ai-violet focus-visible:ring-2 focus-visible:ring-ai-violet focus:outline-none transition-colors duration-state-change"
            />

            {jsonError && (
              <div className="bg-critical-tint border border-critical/40 rounded p-3 flex items-start gap-2 text-critical font-body text-body-sm">
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  error
                </span>
                <span>{jsonError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              {jsonText && (
                <button
                  type="button"
                  onClick={() => {
                    setJsonText('');
                    setJsonError('');
                  }}
                  className="px-3.5 py-2 rounded bg-surface-elevated border border-border text-on-surface-secondary hover:text-on-surface font-label text-label-sm"
                >
                  Bersihkan
                </button>
              )}
              <button
                type="button"
                onClick={handleValidateJson}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-ai-violet hover:opacity-90 text-background font-label text-label-md font-semibold transition-opacity duration-state-change"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  fact_check
                </span>
                <span>Validasi &amp; Preview</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Diff Preview Panel (Before Saving) */}
      {diffPreview && (
        <section className="tw-enter bg-surface border border-crimson/40 rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-border pb-gutter-md">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-headline-md text-on-surface">
                  Preview Sebelum Penyimpanan
                </h2>
                <span className="px-2 py-0.5 rounded-sm bg-ai-violet-tint border border-ai-violet/40 font-mono text-[11px] text-ai-violet-text">
                  {previewMode === 'auto_express' ? 'Auto HTTPS' : 'JSON Import'}
                </span>
              </div>
              <p className="font-body text-body-sm text-on-surface-secondary mt-1">
                Akun SIMAK: <strong className="text-on-surface">{diffPreview.studentLabel}</strong>{' '}
                • Waktu tarik: <span className="font-mono">{formatDateTimeWIB(diffPreview.syncedAt)}</span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={applying}
                onClick={() => {
                  setDiffPreview(null);
                  setPreviewMode(null);
                  setSyncWarnings([]);
                }}
                className="px-3.5 py-2 rounded bg-surface-elevated border border-border hover:bg-border/60 text-on-surface font-label text-label-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={applying}
                onClick={() => void handleApplyPreview()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-crimson hover:bg-crimson-hover disabled:opacity-65 text-background font-label text-label-sm font-semibold transition-colors duration-state-change"
              >
                <span
                  className={`material-symbols-outlined text-[16px] ${applying ? 'tw-spin' : ''}`}
                  aria-hidden="true"
                >
                  {applying ? 'progress_activity' : 'save'}
                </span>
                <span>
                  {applying
                    ? 'Menyimpan...'
                    : totalPendingChanges > 0
                      ? 'Terapkan Sinkronisasi ke Akun'
                      : 'Catat Log (Tidak Ada Perubahan)'}
                </span>
              </button>
            </div>
          </div>

          {syncWarnings.length > 0 && (
            <div className="bg-high/10 border border-high/40 rounded p-3 flex flex-col gap-1 text-high font-body text-[12px]">
              {syncWarnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
                    warning
                  </span>
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Diff Counts */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
            <div className="bg-background-secondary border border-border rounded p-3">
              <span className="font-label text-label-sm text-on-surface-muted block">Tugas Baru</span>
              <span className="font-mono text-mono-lg text-success tabular-nums">
                +{diffPreview.tasks.added.length}
              </span>
              <span className="font-mono text-[11px] text-on-surface-muted block">
                MK +{diffPreview.courses.added.length}
              </span>
            </div>
            <div className="bg-background-secondary border border-border rounded p-3">
              <span className="font-label text-label-sm text-on-surface-muted block">Diperbarui</span>
              <span className="font-mono text-mono-lg text-high tabular-nums">
                {diffPreview.tasks.updated.length}
              </span>
              <span className="font-mono text-[11px] text-on-surface-muted block">
                MK {diffPreview.courses.updated.length}
              </span>
            </div>
            <div className="bg-background-secondary border border-border rounded p-3">
              <span className="font-label text-label-sm text-on-surface-muted block">Tidak Berubah</span>
              <span className="font-mono text-mono-lg text-on-surface-secondary tabular-nums">
                {diffPreview.tasks.unchanged.length}
              </span>
              <span className="font-mono text-[11px] text-on-surface-muted block">
                MK {diffPreview.courses.unchanged.length}
              </span>
            </div>
            <div className="bg-background-secondary border border-border rounded p-3">
              <span className="font-label text-label-sm text-on-surface-muted block">Manual Aman</span>
              <span className="font-mono text-mono-lg text-medium tabular-nums">
                {diffPreview.manualTaskCount}
              </span>
              <span className="font-mono text-[11px] text-on-surface-muted block">
                Tidak ditimpa
              </span>
            </div>
          </div>

          {/* Courses Preview */}
          {(diffPreview.courses.added.length > 0 || diffPreview.courses.updated.length > 0) && (
            <div className="flex flex-col gap-2">
              <h3 className="font-title text-title-sm text-on-surface">
                Perubahan Mata Kuliah
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {[...diffPreview.courses.added, ...diffPreview.courses.updated].map((item) => (
                  <div
                    key={item.course.externalId ?? item.course.id}
                    className="bg-background-secondary border border-border rounded p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-mono-sm text-medium">
                          {item.course.code}
                        </span>
                        <span className="font-title text-title-sm text-on-surface truncate">
                          {item.course.name}
                        </span>
                      </div>
                      <p className="font-body text-[12px] text-on-surface-secondary truncate">
                        {item.course.lecturer} • {item.course.sks} SKS
                        {item.course.externalMeta?.hari ? ` • ${item.course.externalMeta.hari}` : ''}
                      </p>
                      {item.changes.length > 0 && (
                        <p className="font-mono text-[11px] text-on-surface-muted mt-1">
                          {item.changes.join(' • ')}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-sm font-label text-[11px] shrink-0 ${
                        item.action === 'new'
                          ? 'bg-success/15 text-success border border-success/30'
                          : 'bg-high/15 text-high border border-high/30'
                      }`}
                    >
                      {item.action === 'new' ? 'Baru' : 'Update'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tasks Preview */}
          <div className="flex flex-col gap-2">
            <h3 className="font-title text-title-sm text-on-surface">
              Ringkasan Perubahan Tugas ({diffPreview.tasks.added.length + diffPreview.tasks.updated.length + diffPreview.tasks.unchanged.length})
            </h3>
            {diffPreview.tasks.added.length === 0 &&
            diffPreview.tasks.updated.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-secondary bg-background-secondary border border-border rounded p-3">
                Seluruh tugas dari SIMAK sudah sama dengan data di akunmu. Tidak ada duplikasi yang
                akan dibuat.
              </p>
            ) : (
              <div className="overflow-x-auto border border-border rounded">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-background-secondary border-b border-border">
                      <th className="px-3 py-2 font-label text-label-sm text-on-surface-secondary">
                        Status
                      </th>
                      <th className="px-3 py-2 font-label text-label-sm text-on-surface-secondary">
                        Tugas &amp; MK
                      </th>
                      <th className="px-3 py-2 font-label text-label-sm text-on-surface-secondary">
                        Tenggat (WIB)
                      </th>
                      <th className="px-3 py-2 font-label text-label-sm text-on-surface-secondary">
                        Pengumpulan
                      </th>
                      <th className="px-3 py-2 font-label text-label-sm text-on-surface-secondary">
                        Perubahan Terdeteksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {[...diffPreview.tasks.added, ...diffPreview.tasks.updated].map((item) => {
                      const meta = item.task.externalMeta;
                      const refLinks = getTaskReferenceLinks(item.task);
                      return (
                        <tr key={item.task.externalId ?? item.task.id} className="bg-surface">
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-sm font-label text-[11px] ${
                                item.action === 'new'
                                  ? 'bg-success/15 text-success border border-success/30'
                                  : 'bg-high/15 text-high border border-high/30'
                              }`}
                            >
                              {item.action === 'new' ? 'Baru' : 'Update'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 min-w-[200px]">
                            <span className="font-mono text-[11px] text-medium block">
                              {item.task.courseCode}
                              {meta?.pertemuan ? ` • Pertemuan ${meta.pertemuan}` : ''}
                            </span>
                            <span className="font-title text-title-sm text-on-surface block">
                              {item.task.title}
                            </span>
                            {refLinks.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                {refLinks.map((lnk, idx) => {
                                  const visual = getReferenceLinkVisualMeta(lnk);
                                  return (
                                    <a
                                      key={`${lnk.url}-${idx}`}
                                      href={lnk.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-background-secondary border border-border hover:border-medium/50 font-mono text-[10px] text-on-surface-secondary hover:text-on-surface transition-colors duration-state-change"
                                    >
                                      <span
                                        className={`material-symbols-outlined text-[12px] ${visual.accentClass}`}
                                        aria-hidden="true"
                                      >
                                        {visual.icon}
                                      </span>
                                      <span>{lnk.label}</span>
                                    </a>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[12px] text-on-surface-secondary whitespace-nowrap">
                            {formatDateTimeWIB(item.task.dueDate)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className="font-label text-[12px] text-on-surface block">
                              {meta?.submissionStatus ?? '-'}
                            </span>
                            {meta?.grade !== null && meta?.grade !== undefined && (
                              <span className="font-mono text-[11px] text-success block">
                                Nilai: {meta.grade}
                              </span>
                            )}
                            {meta?.submissionUrl && (
                              <span className="font-mono text-[10px] text-ai-violet-text block">
                                Link jawaban tersedia
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-body text-[12px] text-on-surface-secondary">
                            {item.changes.join(' • ')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Sync History Log */}
      <section className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Riwayat Sinkronisasi
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Arsip sinkronisasi tersimpan khusus di akun Firebase-mu.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {syncLogs.length} catatan
          </span>
        </div>

        {syncLogs.length === 0 ? (
          <div className="bg-background-secondary border border-border rounded p-gutter-lg text-center">
            <span
              className="material-symbols-outlined text-[28px] text-on-surface-muted"
              aria-hidden="true"
            >
              history
            </span>
            <p className="font-body text-body-sm text-on-surface-secondary mt-1">
              Belum ada riwayat sinkronisasi SIMAK pada akun ini.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {syncLogs.map((log) => {
              const isOpen = expandedLogId === log.id;
              return (
                <div
                  key={log.id}
                  className="bg-background-secondary border border-border rounded overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedLogId((prev) => (prev === log.id ? null : log.id))}
                    className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-surface-elevated/50 transition-colors duration-state-change"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded-sm font-mono text-[11px] shrink-0 border ${
                          log.mode === 'auto_express'
                            ? 'bg-crimson-tint border-crimson/30 text-crimson-text'
                            : 'bg-ai-violet-tint border-ai-violet/30 text-ai-violet-text'
                        }`}
                      >
                        {log.mode === 'auto_express' ? 'Auto HTTPS' : 'JSON Import'}
                      </span>
                      <span className="font-title text-title-sm text-on-surface truncate">
                        {log.studentLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="hidden sm:inline font-mono text-[11px] text-on-surface-secondary tabular-nums">
                        +{log.tasksAdded} baru • {log.tasksUpdated} update • {log.tasksUnchanged} tetap
                      </span>
                      <span className="font-mono text-[11px] text-on-surface-muted">
                        {formatDateTimeWIB(log.timestamp)}
                      </span>
                      <span
                        className="material-symbols-outlined text-[18px] text-on-surface-muted"
                        aria-hidden="true"
                      >
                        {isOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 py-3 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <p className="font-body text-body-sm text-on-surface-secondary">
                          {log.summary}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-on-surface-muted tabular-nums">
                          <span>MK Baru: {log.coursesAdded}</span>
                          <span>MK Update: {log.coursesUpdated}</span>
                          <span>Tugas Baru: {log.tasksAdded}</span>
                          <span>Tugas Update: {log.tasksUpdated}</span>
                          <span>Tidak Berubah: {log.tasksUnchanged}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteSyncLog(log.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-surface-elevated border border-border hover:border-critical/50 hover:text-critical text-on-surface-secondary font-label text-[12px] transition-colors duration-state-change"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                        <span>Hapus</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
