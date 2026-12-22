import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Course, ReferenceLink, SmartScoreValues, Task, TaskStatus } from '../types';
import {
  calculateSmartBreakdown,
  fromDateTimeLocalWib,
  getPriorityBadgeSimple,
  getPriorityStyles,
  nowWibIso,
  SMART_CRITERIA,
  suggestScoresFromMetadata,
  toDateTimeLocalWib,
} from '../utils/smart';
import { getTaskReferenceLinks, sanitizeHttpUrl } from '../utils/simakSync';
import { useAnimatedMount } from './MotionPrimitives';

interface TaskModalProps {
  open: boolean;
  editingTask: Task | null;
  courses: Course[];
  onClose: () => void;
  onSave: (payload: Omit<Task, 'id' | 'createdAt'>, existingId?: string) => void;
}

const DEFAULT_SCORES: SmartScoreValues = {
  C1: 3,
  C2: 3,
  C3: 3,
  C4: 3,
  C5: 1,
};

export function TaskModal({ open, editingTask, courses, onClose, onSave }: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseCode, setCourseCode] = useState('IF501');
  const [deadlineLocal, setDeadlineLocal] = useState('');
  const [status, setStatus] = useState<TaskStatus>('Belum Mulai');
  const [progress, setProgress] = useState(0);
  const [estimatedHours, setEstimatedHours] = useState('4');
  const [gradeWeightPercent, setGradeWeightPercent] = useState('15');
  const [isTeamTask, setIsTeamTask] = useState(false);
  const [scores, setScores] = useState<SmartScoreValues>(DEFAULT_SCORES);
  const [referenceLinks, setReferenceLinks] = useState<ReferenceLink[]>([]);
  const [error, setError] = useState('');
  const [suggestNote, setSuggestNote] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      setCourseCode(editingTask.courseCode);
      setDeadlineLocal(toDateTimeLocalWib(editingTask.dueDate));
      setStatus(editingTask.status);
      setProgress(editingTask.progress);
      setEstimatedHours(
        editingTask.estimatedHours !== null ? String(editingTask.estimatedHours) : ''
      );
      setGradeWeightPercent(
        editingTask.gradeWeightPercent !== null
          ? String(editingTask.gradeWeightPercent)
          : ''
      );
      setIsTeamTask(Boolean(editingTask.isTeamTask));
      setScores({ ...editingTask.scores });
      setReferenceLinks(getTaskReferenceLinks(editingTask));
    } else {
      const tomorrow = new Date(Date.now() + 2 * 86_400_000);
      tomorrow.setHours(23, 59, 0, 0);
      setTitle('');
      setDescription('');
      setCourseCode(courses[0]?.code ?? 'IF501');
      setDeadlineLocal(toDateTimeLocalWib(tomorrow.toISOString()));
      setStatus('Belum Mulai');
      setProgress(0);
      setEstimatedHours('4');
      setGradeWeightPercent('15');
      setIsTeamTask(false);
      setScores({ ...DEFAULT_SCORES });
      setReferenceLinks([]);
    }
    setError('');
    setSuggestNote('');
  }, [open, editingTask, courses]);

  const { shouldRender, isExiting } = useAnimatedMount(open, 170);

  if (!shouldRender) return null;

  const liveCalc = calculateSmartBreakdown(scores);
  const liveStyles = getPriorityStyles(liveCalc.priority);

  const handleScoreSelect = (code: keyof SmartScoreValues, val: number) => {
    setScores((prev) => ({ ...prev, [code]: val }));
    setSuggestNote('');
  };

  const handleAutoSuggest = () => {
    const suggested = suggestScoresFromMetadata({
      deadlineLocalWib: deadlineLocal,
      gradeWeightPercent,
      estimatedHours,
      isTeamTask,
    });
    setScores((prev) => ({
      ...prev,
      ...suggested,
    }));
    setSuggestNote('Skor C1, C2, C4, dan C5 disesuaikan otomatis dari metadata tugas.');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Judul tugas wajib diisi.');
      return;
    }

    const parsedHours = estimatedHours.trim() === '' ? null : Number(estimatedHours);
    const parsedWeight =
      gradeWeightPercent.trim() === '' ? null : Number(gradeWeightPercent);

    const resolvedCompletedAt =
      status === 'Selesai'
        ? editingTask?.status === 'Selesai'
          ? editingTask.completedAt ?? null
          : nowWibIso()
        : null;

    const cleanLinks: ReferenceLink[] = [];
    for (const item of referenceLinks) {
      const rawUrl = item.url.trim();
      const rawLabel = item.label.trim();
      if (!rawUrl && !rawLabel) continue;
      const safeUrl = sanitizeHttpUrl(rawUrl);
      if (!safeUrl) {
        setError(`URL link referensi "${rawLabel || rawUrl}" harus diawali http:// atau https://.`);
        return;
      }
      cleanLinks.push({
        label: rawLabel || safeUrl,
        url: safeUrl,
      });
    }

    onSave(
      {
        title: trimmed,
        shortTitle: trimmed.length > 32 ? `${trimmed.slice(0, 30)}…` : trimmed,
        description: description.trim(),
        courseCode,
        dueDate: fromDateTimeLocalWib(deadlineLocal),
        status,
        progress: status === 'Selesai' ? 100 : progress,
        estimatedHours:
          parsedHours !== null && !Number.isNaN(parsedHours) ? parsedHours : null,
        gradeWeightPercent:
          parsedWeight !== null && !Number.isNaN(parsedWeight) ? parsedWeight : null,
        isTeamTask,
        scores,
        completedAt: resolvedCompletedAt,
        referenceLinks: cleanLinks,
      },
      editingTask?.id
    );
    onClose();
  };

  return (
    <div
      className={`${
        isExiting ? 'tw-backdrop-out pointer-events-none' : 'tw-backdrop-in'
      } fixed inset-0 z-50 bg-background/80 flex items-center justify-center p-gutter-md overflow-y-auto`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        onClick={(e) => e.stopPropagation()}
        className={`${
          isExiting ? 'tw-scale-out' : 'tw-scale-in'
        } bg-surface border border-border rounded-md w-full max-w-2xl p-gutter-lg flex flex-col gap-gutter-md my-auto max-h-[92vh] overflow-y-auto`}
      >
        <div className="flex items-center justify-between border-b border-border pb-gutter-sm">
          <div>
            <h2 id="task-modal-title" className="font-headline text-headline-md text-on-surface">
              {editingTask ? 'Ubah Tugas & Penilaian SMART' : 'Tambah Tugas SMART'}
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Skala 1–5 per kriteria dengan normalisasi utility (raw - 1) / 4.
            </p>
          </div>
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

          {/* Basic Info */}
          <div className="flex flex-col gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Judul Tugas
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Laporan Akhir & Demo Proyek Web"
                className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-md focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Deskripsi Tugas
              </span>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ringkasan ruang lingkup, deliverable, atau catatan teknis..."
                className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Mata Kuliah
                </span>
                <select
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Tenggat Waktu (WIB)
                </span>
                <input
                  type="datetime-local"
                  value={deadlineLocal}
                  onChange={(e) => setDeadlineLocal(e.target.value)}
                  className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm items-end">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Estimasi Jam
                </span>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={estimatedHours}
                  onChange={(e) => setEstimatedHours(e.target.value)}
                  placeholder="4"
                  className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-mono text-mono-sm focus:border-crimson focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Bobot Nilai (%)
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={gradeWeightPercent}
                  onChange={(e) => setGradeWeightPercent(e.target.value)}
                  placeholder="15"
                  className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-mono text-mono-sm focus:border-crimson focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Status
                </span>
                <select
                  value={status}
                  onChange={(e) => {
                    const next = e.target.value as TaskStatus;
                    setStatus(next);
                    if (next === 'Selesai') setProgress(100);
                    else if (next === 'Belum Mulai' && progress === 100) setProgress(0);
                  }}
                  className="px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm focus:border-crimson focus:outline-none"
                >
                  <option value="Belum Mulai">Belum Mulai</option>
                  <option value="Dikerjakan">Dikerjakan</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </label>

              <label className="flex items-center gap-2 px-3 py-2 rounded bg-background-secondary border border-border cursor-pointer h-[38px]">
                <input
                  type="checkbox"
                  checked={isTeamTask}
                  onChange={(e) => setIsTeamTask(e.target.checked)}
                />
                <span className="font-label text-label-sm text-on-surface whitespace-nowrap">
                  Tugas Tim
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label className="flex-1 flex items-center gap-3">
                <span className="font-label text-label-sm text-on-surface-secondary shrink-0">
                  Progres ({status === 'Selesai' ? 100 : progress}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={status === 'Selesai' ? 100 : progress}
                  disabled={status === 'Selesai'}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="flex-1"
                />
              </label>
              <button
                type="button"
                onClick={handleAutoSuggest}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-ai-violet-tint border border-ai-violet/40 text-ai-violet-text hover:bg-ai-violet/20 font-label text-label-sm shrink-0 transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  auto_fix_high
                </span>
                <span>Saran Skor Otomatis</span>
              </button>
            </div>
            {suggestNote && (
              <p className="font-body text-body-sm text-ai-violet-text">{suggestNote}</p>
            )}

            {/* Reference Links Editor (compatible with manual & SIMAK tasks) */}
            <div className="bg-background-secondary border border-border rounded-md p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-on-surface inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-medium" aria-hidden="true">
                    bookmarks
                  </span>
                  Link Referensi ({referenceLinks.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setReferenceLinks((prev) => [...prev, { label: '', url: '' }])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface border border-border hover:border-medium/50 text-on-surface font-label text-[11px] transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    add_link
                  </span>
                  <span>Tambah Link</span>
                </button>
              </div>
              {referenceLinks.length === 0 ? (
                <p className="font-body text-[12px] text-on-surface-muted">
                  Tambahkan tautan template, dataset, modul, atau referensi pendukung tugas.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {referenceLinks.map((lnk, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={lnk.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          setReferenceLinks((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: val } : item))
                          );
                        }}
                        placeholder="Label (mis. TEMPLATE)"
                        className="sm:col-span-4 px-2.5 py-1.5 rounded bg-surface border border-border text-on-surface placeholder-on-surface-muted font-body text-[12px] focus:border-crimson focus:outline-none"
                      />
                      <input
                        type="url"
                        value={lnk.url}
                        onChange={(e) => {
                          const val = e.target.value;
                          setReferenceLinks((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, url: val } : item))
                          );
                        }}
                        placeholder="https://..."
                        className="sm:col-span-7 px-2.5 py-1.5 rounded bg-surface border border-border text-on-surface placeholder-on-surface-muted font-mono text-[12px] focus:border-crimson focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Hapus link referensi"
                        onClick={() =>
                          setReferenceLinks((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="sm:col-span-1 inline-flex items-center justify-center p-1.5 rounded text-on-surface-muted hover:text-critical hover:bg-critical-tint transition-colors duration-state-change"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SMART Criteria 1-5 Live Scoring Matrix */}
          <div className="bg-background-secondary border border-border rounded-md p-gutter-md flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div>
                <span className="font-label text-label-sm text-on-surface block">
                  Penilaian Kriteria SMART (C1–C5, Skala 1–5)
                </span>
                <span className="font-body text-body-sm text-on-surface-muted">
                  Kritis ≥ 75 • Tinggi ≥ 50 • Sedang ≥ 25 • Rendah &lt; 25
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${getPriorityBadgeSimple(
                    liveCalc.priority
                  )}`}
                >
                  {liveCalc.priority}
                </span>
                <span className={`font-mono text-mono-lg tabular-nums ${liveStyles.text}`}>
                  {liveCalc.smartScore.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {SMART_CRITERIA.map((criterion, idx) => {
                const selectedVal = scores[criterion.code];
                const calcItem = liveCalc.items[idx];
                const activeScale = criterion.scales.find((s) => s.score === selectedVal);

                return (
                  <div
                    key={criterion.code}
                    className="p-2.5 rounded bg-surface border border-border flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-label text-label-sm text-on-surface">
                        <strong className="font-mono text-crimson-text mr-1">
                          {criterion.code}
                        </strong>
                        {criterion.name}{' '}
                        <span className="text-on-surface-muted">
                          ({Math.round(criterion.weight * 100)}%)
                        </span>
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-secondary tabular-nums">
                        u={calcItem.utilityValue.toFixed(2)} • +
                        {(calcItem.weightedValue * 100).toFixed(1)}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {criterion.scales.map((scale) => {
                        const isActive = scale.score === selectedVal;
                        return (
                          <button
                            key={scale.score}
                            type="button"
                            onClick={() => handleScoreSelect(criterion.code, scale.score)}
                            className={`px-2 py-1.5 rounded-sm border text-center transition-all duration-state-change ${
                              isActive
                                ? 'bg-crimson-tint border-crimson text-crimson-text'
                                : 'bg-background-secondary border-border text-on-surface-secondary hover:border-on-surface-muted hover:text-on-surface'
                            }`}
                          >
                            <span className="font-mono text-mono-sm font-bold block">
                              {scale.score}
                            </span>
                            <span className="font-body text-[11px] leading-tight block truncate">
                              {scale.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {activeScale && (
                      <p className="font-body text-[12px] text-on-surface-muted">
                        {activeScale.label}: {activeScale.description}
                      </p>
                    )}
                  </div>
                );
              })}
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
              Simpan Tugas
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
