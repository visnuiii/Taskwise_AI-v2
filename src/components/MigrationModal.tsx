import type { LegacyLocalState } from '../utils/userStore';
import { useAnimatedMount } from './MotionPrimitives';

interface MigrationModalProps {
  open: boolean;
  legacyData: LegacyLocalState | null;
  userEmail: string;
  migrating: boolean;
  onImport: () => void;
  onSkip: () => void;
}

export function MigrationModal({
  open,
  legacyData,
  userEmail,
  migrating,
  onImport,
  onSkip,
}: MigrationModalProps) {
  const { shouldRender, isExiting } = useAnimatedMount(open && Boolean(legacyData), 170);

  if (!shouldRender || !legacyData) return null;

  return (
    <div
      className={`${
        isExiting ? 'tw-backdrop-out pointer-events-none' : 'tw-backdrop-in'
      } fixed inset-0 z-50 bg-background/85 flex items-center justify-center p-gutter-md`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="migration-modal-title"
        className={`${
          isExiting ? 'tw-scale-out' : 'tw-scale-in'
        } bg-surface border border-border rounded-md w-full max-w-md p-gutter-lg flex flex-col gap-gutter-md`}
      >
        <div className="flex items-start gap-3 border-b border-border pb-gutter-sm">
          <span className="w-10 h-10 rounded bg-ai-violet-tint border border-ai-violet/40 text-ai-violet-text flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              cloud_upload
            </span>
          </span>
          <div>
            <h2
              id="migration-modal-title"
              className="font-headline text-headline-md text-on-surface"
            >
              Data Lokal Ditemukan
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary mt-0.5">
              Tersedia arsip penyimpanan browser sebelumnya. Pilih apakah ingin mengimpornya ke
              akun <strong className="text-on-surface">{userEmail}</strong>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-background-secondary border border-border rounded p-2.5 text-center">
            <span className="font-mono text-mono-lg text-on-surface block">
              {legacyData.tasks.length}
            </span>
            <span className="font-label text-[11px] text-on-surface-muted">Tugas</span>
          </div>
          <div className="bg-background-secondary border border-border rounded p-2.5 text-center">
            <span className="font-mono text-mono-lg text-on-surface block">
              {legacyData.courses.length}
            </span>
            <span className="font-label text-[11px] text-on-surface-muted">Mata Kuliah</span>
          </div>
          <div className="bg-background-secondary border border-border rounded p-2.5 text-center">
            <span className="font-mono text-mono-lg text-on-surface block">
              {legacyData.history?.length ?? 0}
            </span>
            <span className="font-label text-[11px] text-on-surface-muted">Riwayat AI</span>
          </div>
        </div>

        <p className="font-body text-[12px] text-on-surface-muted leading-relaxed">
          Data lokal asli tidak akan dihapus secara otomatis. Akun baru tetap dimulai kosong
          jika kamu memilih <strong className="text-on-surface">Mulai Kosong</strong>.
        </p>

        <div className="flex items-center justify-end gap-2 pt-gutter-sm border-t border-border">
          <button
            type="button"
            disabled={migrating}
            onClick={onSkip}
            className="px-4 py-2 rounded bg-surface-elevated border border-border text-on-surface hover:bg-border disabled:opacity-60 font-label text-label-sm transition-colors duration-state-change"
          >
            Mulai Kosong
          </button>
          <button
            type="button"
            disabled={migrating}
            onClick={onImport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-crimson hover:bg-crimson-hover disabled:opacity-70 text-background font-label text-label-sm font-semibold transition-colors duration-state-change"
          >
            {migrating && (
              <span className="material-symbols-outlined text-[16px] tw-spin" aria-hidden="true">
                progress_activity
              </span>
            )}
            <span>{migrating ? 'Mengimpor...' : 'Impor ke Akun Ini'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
