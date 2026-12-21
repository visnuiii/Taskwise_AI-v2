import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { UserProfile } from '../types';
import { getInitials, SMART_CRITERIA } from '../utils/smart';
import { useAnimatedMount } from './MotionPrimitives';

interface SettingsModalProps {
  open: boolean;
  user: UserProfile;
  hasLegacyLocalData: boolean;
  onClose: () => void;
  onUpdateUser: (profile: UserProfile) => void;
  onClearAccountData: () => Promise<void>;
  onDeleteLegacyLocalData: () => void;
}

export function SettingsModal({
  open,
  user,
  hasLegacyLocalData,
  onClose,
  onUpdateUser,
  onClearAccountData,
  onDeleteLegacyLocalData,
}: SettingsModalProps) {
  const [name, setName] = useState(user.name);
  const [semester, setSemester] = useState(user.semester);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteLocal, setConfirmDeleteLocal] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(user.name);
    setSemester(user.semester);
    setConfirmClear(false);
    setConfirmDeleteLocal(false);
    setClearing(false);
  }, [open, user]);

  const { shouldRender, isExiting } = useAnimatedMount(open, 170);

  if (!shouldRender) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || user.name;
    onUpdateUser({
      name: cleanName,
      email: user.email,
      semester: semester.trim() || 'Semester 1',
      initials: getInitials(cleanName),
    });
    onClose();
  };

  const handleConfirmClear = async () => {
    setClearing(true);
    try {
      await onClearAccountData();
      setConfirmClear(false);
      onClose();
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      className={`${
        isExiting ? 'tw-backdrop-out pointer-events-none' : 'tw-backdrop-in'
      } fixed inset-0 z-50 bg-background/80 flex items-center justify-center p-gutter-md`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className={`${
          isExiting ? 'tw-scale-out' : 'tw-scale-in'
        } bg-surface border border-border rounded-md w-full max-w-md max-h-[90vh] overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md`}
      >
        <div className="flex items-center justify-between border-b border-border pb-gutter-sm">
          <h2 id="settings-modal-title" className="font-headline text-headline-md text-on-surface">
            Pengaturan Profil &amp; SMART
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="p-1 text-on-surface-secondary hover:text-on-surface transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Nama Mahasiswa
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-md focus:border-crimson focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Email Akun (Login)
              </span>
              <input
                type="email"
                value={user.email}
                readOnly
                className="px-3 py-2 rounded bg-background-secondary/60 border border-border text-on-surface-muted font-body text-body-sm cursor-not-allowed"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Semester Aktif
              </span>
              <input
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm focus:border-crimson focus:outline-none"
              />
            </label>
          </div>

          <div className="bg-background-secondary border border-border rounded p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-on-surface">
                Bobot Kriteria Metode SMART
              </span>
              <span className="font-mono text-[11px] text-on-surface-muted">Skala 1–5</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {SMART_CRITERIA.map((c) => (
                <div key={c.code} className="flex items-center justify-between text-body-sm">
                  <span className="text-on-surface-secondary">
                    <strong className="font-mono text-crimson-text mr-1">{c.code}</strong>
                    {c.name}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface">
                    {Math.round(c.weight * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Account Data Controls */}
          <div className="bg-background-secondary border border-border rounded p-3 flex flex-col gap-2.5">
            <span className="font-label text-label-sm text-on-surface">
              Pengelolaan Data Akun
            </span>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full text-left px-3 py-2 rounded border border-critical/30 bg-critical-tint/50 hover:bg-critical-tint text-critical font-label text-label-sm transition-colors duration-state-change"
              >
                Hapus Semua Data Akun Ini
              </button>
            ) : (
              <div className="p-2.5 rounded border border-critical/50 bg-critical-tint flex flex-col gap-2">
                <p className="font-body text-[12px] text-on-surface">
                  Seluruh tugas, mata kuliah, riwayat AI, dan snapshot pada akun{' '}
                  <strong>{user.email}</strong> akan dihapus permanen. Lanjutkan?
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1 rounded bg-surface border border-border text-on-surface font-label text-[12px]"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={handleConfirmClear}
                    className="px-2.5 py-1 rounded bg-critical text-background font-label text-[12px] font-semibold disabled:opacity-60"
                  >
                    {clearing ? 'Menghapus...' : 'Ya, Hapus Semua'}
                  </button>
                </div>
              </div>
            )}

            {hasLegacyLocalData && (
              !confirmDeleteLocal ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteLocal(true)}
                  className="w-full text-left px-3 py-2 rounded border border-border bg-surface hover:border-high/50 text-on-surface-secondary hover:text-high font-label text-label-sm transition-colors duration-state-change"
                >
                  Hapus Data Lokal Lama (Browser)
                </button>
              ) : (
                <div className="p-2.5 rounded border border-high/50 bg-high-tint/40 flex flex-col gap-2">
                  <p className="font-body text-[12px] text-on-surface">
                    Arsip lokal browser (<span className="font-mono">taskwise_ai_state_v2</span>)
                    akan dihapus dari perangkat ini. Data di cloud akun ini tidak terpengaruh.
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLocal(false)}
                      className="px-2.5 py-1 rounded bg-surface border border-border text-on-surface font-label text-[12px]"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteLegacyLocalData();
                        setConfirmDeleteLocal(false);
                      }}
                      className="px-2.5 py-1 rounded bg-high text-background font-label text-[12px] font-semibold"
                    >
                      Hapus Arsip Lokal
                    </button>
                  </div>
                </div>
              )
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-gutter-sm border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-surface-elevated border border-border text-on-surface hover:bg-border font-label text-label-sm transition-colors duration-state-change"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-crimson hover:bg-crimson-hover text-background font-label text-label-sm font-semibold transition-colors duration-state-change"
            >
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
