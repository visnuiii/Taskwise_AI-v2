import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { AccentColor, Course } from '../types';
import { useAnimatedMount } from './MotionPrimitives';

interface CourseModalProps {
  open: boolean;
  editingCourse: Course | null;
  onClose: () => void;
  onSave: (payload: Omit<Course, 'id'>, existingId?: string) => void;
}

const ACCENT_OPTIONS: Array<{ value: AccentColor; label: string; swatch: string; hex: string }> = [
  { value: 'ai-violet', label: 'Indigo', swatch: 'bg-ai-violet', hex: '#6366f1' },
  { value: 'crimson', label: 'Merah', swatch: 'bg-crimson', hex: '#ef4444' },
  { value: 'success', label: 'Hijau', swatch: 'bg-success', hex: '#10b981' },
  { value: 'high', label: 'Amber', swatch: 'bg-high', hex: '#f59e0b' },
  { value: 'medium', label: 'Biru', swatch: 'bg-medium', hex: '#38bdf8' },
  { value: 'low', label: 'Slate', swatch: 'bg-on-surface-secondary', hex: '#94a3b8' },
];

export function CourseModal({ open, editingCourse, onClose, onSave }: CourseModalProps) {
  const [code, setCode] = useState('IF505');
  const [name, setName] = useState('');
  const [lecturer, setLecturer] = useState('');
  const [sks, setSks] = useState(3);
  const [accentColor, setAccentColor] = useState<AccentColor>('ai-violet');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingCourse) {
      setCode(editingCourse.code);
      setName(editingCourse.name);
      setLecturer(editingCourse.lecturer);
      setSks(editingCourse.sks);
      setAccentColor(editingCourse.accentColor);
    } else {
      setCode('IF505');
      setName('');
      setLecturer('');
      setSks(3);
      setAccentColor('ai-violet');
    }
    setError('');
  }, [open, editingCourse]);

  const { shouldRender, isExiting } = useAnimatedMount(open, 170);

  if (!shouldRender) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();
    const cleanLecturer = lecturer.trim();
    if (!cleanCode || !cleanName) {
      setError('Kode dan nama mata kuliah wajib diisi.');
      return;
    }
    const chosenHex =
      ACCENT_OPTIONS.find((opt) => opt.value === accentColor)?.hex ?? '#6366f1';

    onSave(
      {
        code: cleanCode,
        name: cleanName,
        lecturer: cleanLecturer || 'Dosen Pengampu',
        sks: Math.max(1, Math.min(6, Number(sks) || 3)),
        accentColor,
        hexColor: chosenHex,
      },
      editingCourse?.id
    );
    onClose();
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
        aria-labelledby="course-modal-title"
        onClick={(e) => e.stopPropagation()}
        className={`${
          isExiting ? 'tw-scale-out' : 'tw-scale-in'
        } bg-surface border border-border rounded-md w-full max-w-md p-gutter-lg flex flex-col gap-gutter-md`}
      >
        <div className="flex items-center justify-between border-b border-border pb-gutter-sm">
          <h2 id="course-modal-title" className="font-headline text-headline-md text-on-surface">
            {editingCourse ? 'Ubah Mata Kuliah' : 'Tambah Mata Kuliah'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1 text-on-surface-secondary hover:text-on-surface transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          {error && (
            <div className="p-2.5 rounded bg-critical-tint border border-critical/40 text-body-sm text-on-surface">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-gutter-sm">
            <div className="grid grid-cols-3 gap-gutter-sm">
              <label className="col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Kode Mata Kuliah
                </span>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="IF505"
                  className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-mono text-mono-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-secondary">SKS</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={sks}
                  onChange={(e) => setSks(Number(e.target.value))}
                  className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-mono text-mono-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Nama Mata Kuliah
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sistem Terdistribusi"
                className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-md focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Dosen Pengampu
              </span>
              <input
                type="text"
                value={lecturer}
                onChange={(e) => setLecturer(e.target.value)}
                placeholder="Dosen Pengampu"
                className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-md focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
              />
            </label>

            <div className="flex flex-col gap-1.5 pt-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Warna Label
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAccentColor(opt.value)}
                    aria-label={opt.label}
                    className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all duration-state-change ${
                      accentColor === opt.value
                        ? 'border-on-surface scale-110'
                        : 'border-border opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded-full ${opt.swatch}`} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-surface-elevated border border-border text-on-surface hover:bg-border font-label text-label-sm transition-colors duration-state-change"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-crimson hover:bg-crimson-hover active:scale-[0.98] text-background font-label text-label-sm font-semibold transition-all duration-state-change"
            >
              Simpan Mata Kuliah
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
