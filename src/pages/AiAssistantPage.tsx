import { useEffect, useMemo, useState } from 'react';
import type {
  AiHistoryEntry,
  Course,
  PriorityAnalysisResult,
  Task,
  TaskBreakdown,
} from '../types';
import {
  calculateSmartScore,
  formatDateTimeWIB,
  formatTimestampNow,
  getAccentClasses,
  getPriorityLevel,
} from '../utils/smart';
import { ProgressiveText } from '../components/MotionPrimitives';
import { auth } from '../firebase';

interface AiAssistantPageProps {
  tasks: Task[];
  courses: Course[];
  analysis: PriorityAnalysisResult | null;
  breakdowns: Record<string, TaskBreakdown>;
  history: AiHistoryEntry[];
  preselectedTaskId?: string | null;
  onAnalysisStatusChange: (busy: boolean) => void;
  onUpdateAnalysis: (result: PriorityAnalysisResult, historyEntry: AiHistoryEntry) => void;
  onSaveBreakdown: (breakdown: TaskBreakdown, historyEntry: AiHistoryEntry) => void;
  onToggleSubtask: (taskId: string, itemId: string) => void;
  onDeleteHistory: (historyId: string) => void;
  onShowToast: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

const SUBTASK_PRIORITY_META = {
  high: { label: 'Tinggi', cls: 'bg-critical-tint text-critical' },
  medium: { label: 'Sedang', cls: 'bg-high-tint text-high' },
  low: { label: 'Rendah', cls: 'bg-low-tint text-low' },
};

export function AiAssistantPage({
  tasks,
  courses,
  analysis,
  breakdowns,
  history,
  preselectedTaskId,
  onAnalysisStatusChange,
  onUpdateAnalysis,
  onSaveBreakdown,
  onToggleSubtask,
  onDeleteHistory,
  onShowToast,
}: AiAssistantPageProps) {
  const courseMap = useMemo(
    () => new Map(courses.map((c) => [c.code, c])),
    [courses]
  );

  const activeTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'Selesai')
        .map((t) => {
          const smartScore = calculateSmartScore(t.scores);
          return {
            ...t,
            smartScore,
            priority: getPriorityLevel(smartScore),
            courseName: courseMap.get(t.courseCode)?.name ?? t.courseCode,
          };
        })
        .sort((a, b) => b.smartScore - a.smartScore),
    [tasks, courseMap]
  );

  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    preselectedTaskId ?? activeTasks[0]?.id ?? tasks[0]?.id ?? ''
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [generatingBreakdown, setGeneratingBreakdown] = useState(false);
  const [breakdownError, setBreakdownError] = useState('');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<string[]>(() =>
    history[0] ? [history[0].id] : []
  );
  const [freshAnalysisKey, setFreshAnalysisKey] = useState<string | null>(null);
  const [freshBreakdownKey, setFreshBreakdownKey] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedTaskId && activeTasks.some((t) => t.id === preselectedTaskId)) {
      setSelectedTaskId(preselectedTaskId);
    } else if (!selectedTaskId && activeTasks.length > 0) {
      setSelectedTaskId(activeTasks[0].id);
    }
  }, [preselectedTaskId, activeTasks, selectedTaskId]);

  useEffect(() => {
    onAnalysisStatusChange(analyzing || generatingBreakdown);
  }, [analyzing, generatingBreakdown, onAnalysisStatusChange]);

  const currentTask = useMemo(
    () => activeTasks.find((t) => t.id === selectedTaskId) ?? activeTasks[0] ?? null,
    [activeTasks, selectedTaskId]
  );

  const currentBreakdown = currentTask ? breakdowns[currentTask.id] : undefined;
  const completedSteps = currentBreakdown
    ? currentBreakdown.items.filter((i) => i.completed).length
    : 0;
  const totalSteps = currentBreakdown?.items.length ?? 0;

  const handleRunPriorityAnalysis = async () => {
    if (activeTasks.length === 0) {
      setAnalysisError('Belum ada tugas aktif untuk dianalisis.');
      return;
    }

    setAnalyzing(true);
    setAnalysisError('');

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Sesi autentikasi tidak ditemukan. Silakan masuk kembali.');
      }

      const response = await fetch('/api/ai/priority-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          tasks: activeTasks.map((t) => ({
            id: t.id,
            title: t.title,
            description: t.description,
            courseCode: t.courseCode,
            courseName: t.courseName,
            dueDate: t.dueDate,
            status: t.status,
            progress: t.progress,
            estimatedHours: t.estimatedHours,
            isTeamTask: t.isTeamTask,
            gradeWeightPercent: t.gradeWeightPercent,
            smartScore: t.smartScore,
            priority: t.priority,
            scores: t.scores,
          })),
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        model?: string;
        overview?: string;
        risk_alerts?: string[];
        recommended_order?: Array<{
          task_id: string;
          title: string;
          course_code: string;
          score: number;
          reason: string;
          suggested_action: string;
        }>;
        weekly_focus?: string[];
        history_title?: string;
        history_summary?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'Gagal menjalankan analisis Gemini AI.');
      }

      const timestamp = formatTimestampNow();
      const result: PriorityAnalysisResult = {
        overview: data.overview || 'Analisis prioritas selesai.',
        riskAlerts: Array.isArray(data.risk_alerts) ? data.risk_alerts : [],
        recommendedOrder: Array.isArray(data.recommended_order)
          ? data.recommended_order.map((entry) => ({
              taskId: entry.task_id,
              title: entry.title,
              courseCode: entry.course_code,
              score: Number(entry.score) || 0,
              reason: entry.reason,
              suggestedAction: entry.suggested_action,
            }))
          : [],
        weeklyFocus: Array.isArray(data.weekly_focus) ? data.weekly_focus : [],
        model: data.model || 'gemini-3.5-flash-lite',
        updatedAt: 'Diperbarui barusan',
      };

      const entry: AiHistoryEntry = {
        id: `hist-${Date.now()}`,
        type: 'Analisis Prioritas',
        title: data.history_title || `Insight prioritas untuk ${activeTasks.length} tugas aktif`,
        summary: data.history_summary || result.overview,
        model: result.model,
        timestamp,
      };

      onUpdateAnalysis(result, entry);
      setFreshAnalysisKey(entry.id);
      setExpandedHistoryIds((prev) => [entry.id, ...prev]);
      onShowToast('Insight prioritas Gemini AI berhasil dibuat.', 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghubungi server Gemini AI.';
      setAnalysisError(msg);
      onShowToast(msg, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateBreakdown = async () => {
    if (!currentTask) {
      setBreakdownError('Pilih tugas aktif terlebih dahulu.');
      return;
    }

    setGeneratingBreakdown(true);
    setBreakdownError('');

    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Sesi autentikasi tidak ditemukan. Silakan masuk kembali.');
      }

      const response = await fetch('/api/ai/breakdown', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          task: {
            id: currentTask.id,
            title: currentTask.title,
            description: currentTask.description,
            courseCode: currentTask.courseCode,
            courseName: currentTask.courseName,
            dueDate: currentTask.dueDate,
            status: currentTask.status,
            progress: currentTask.progress,
            estimatedHours: currentTask.estimatedHours,
            isTeamTask: currentTask.isTeamTask,
            gradeWeightPercent: currentTask.gradeWeightPercent,
            smartScore: currentTask.smartScore,
            priority: currentTask.priority,
            scores: currentTask.scores,
          },
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        model?: string;
        summary?: string;
        estimated_total_hours?: number;
        tips?: string[];
        history_summary?: string;
        subtasks?: Array<{
          id: string;
          step: number;
          title: string;
          description: string;
          estimatedMinutes: number;
          priority: 'high' | 'medium' | 'low';
          completed: boolean;
        }>;
      };

      if (!response.ok) {
        throw new Error(data.error || 'Gagal membuat breakdown subtugas.');
      }

      const timestamp = formatTimestampNow();
      const breakdown: TaskBreakdown = {
        taskId: currentTask.id,
        summary: data.summary || '',
        estimatedTotalHours: Number(data.estimated_total_hours) || 3,
        tips: Array.isArray(data.tips) ? data.tips : [],
        updatedAt: timestamp,
        model: data.model || 'gemini-3.5-flash-lite',
        items: Array.isArray(data.subtasks) ? data.subtasks : [],
      };

      const entry: AiHistoryEntry = {
        id: `hist-${Date.now()}`,
        type: 'Breakdown Subtugas',
        title: `${currentTask.shortTitle ?? currentTask.title} (${currentTask.courseCode})`,
        summary:
          data.history_summary ||
          `Dipecah menjadi ${breakdown.items.length} langkah kerja terukur.`,
        model: breakdown.model,
        timestamp,
      };

      onSaveBreakdown(breakdown, entry);
      setFreshBreakdownKey(entry.id);
      setExpandedHistoryIds((prev) => [entry.id, ...prev]);
      onShowToast(`Breakdown subtugas diperbarui untuk ${currentTask.courseCode}.`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghubungi server Gemini AI.';
      setBreakdownError(msg);
      onShowToast(msg, 'error');
    } finally {
      setGeneratingBreakdown(false);
    }
  };

  const toggleHistoryExpand = (id: string) => {
    setExpandedHistoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <>
      {/* Two Distinct AI Sections */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* LEFT SECTION: ANALISIS PRIORITAS SMART */}
        <section className="tw-enter xl:col-span-5 bg-surface border border-ai-violet/40 rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-md bg-ai-violet-tint border border-ai-violet/40 text-ai-violet-text flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                psychology
              </span>
            </span>
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Analisis Prioritas SMART
              </h2>
              <p className="font-body text-body-sm text-on-surface-secondary mt-0.5">
                Gemini mengevaluasi tenggat WIB, skor SMART (1–5), bobot nilai, dan dampak tim.
              </p>
            </div>
          </div>

          <div className="bg-background-secondary border border-border rounded p-3 flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-secondary">
              Tugas aktif siap dianalisis
            </span>
            <span className="font-mono text-mono-sm text-ai-violet-text font-bold tabular-nums">
              {activeTasks.length} tugas aktif
            </span>
          </div>

          <button
            type="button"
            disabled={analyzing}
            onClick={handleRunPriorityAnalysis}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-ai-violet hover:bg-ai-violet/90 active:scale-[0.98] disabled:opacity-75 text-background font-label text-label-lg font-semibold transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ai-violet"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${
                analyzing ? 'tw-spin' : ''
              }`}
              aria-hidden="true"
            >
              {analyzing ? 'progress_activity' : 'auto_awesome'}
            </span>
            <span>
              {analyzing ? 'Menganalisis...' : 'Analisis Prioritas Sekarang'}
            </span>
          </button>

          {analysisError && (
            <div
              role="alert"
              className="p-3 rounded bg-critical-tint border border-critical/40 flex items-start gap-2.5"
            >
              <span
                className="material-symbols-outlined text-[18px] text-critical shrink-0 mt-0.5"
                aria-hidden="true"
              >
                error
              </span>
              <p className="font-body text-body-sm text-on-surface">{analysisError}</p>
            </div>
          )}

          {analyzing ? (
            <div className="bg-background-secondary border border-ai-violet/40 rounded-md p-gutter-md flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-label text-label-sm text-ai-violet-text">
                    Gemini sedang menganalisis
                  </span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="tw-dot w-1.5 h-1.5 rounded-full bg-ai-violet-text" />
                    <span
                      className="tw-dot w-1.5 h-1.5 rounded-full bg-ai-violet-text"
                      style={{ animationDelay: '160ms' }}
                    />
                    <span
                      className="tw-dot w-1.5 h-1.5 rounded-full bg-ai-violet-text"
                      style={{ animationDelay: '320ms' }}
                    />
                  </span>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-muted">
                  SMART C1–C5
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-surface overflow-hidden">
                <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-ai-violet via-ai-violet-text to-ai-violet tw-progress-indeterminate" />
              </div>
              <div className="h-10 rounded bg-surface tw-shimmer" />
              <div
                className="h-10 rounded bg-surface tw-shimmer"
                style={{ animationDelay: '140ms' }}
              />
              <div
                className="h-10 rounded bg-surface tw-shimmer"
                style={{ animationDelay: '280ms' }}
              />
            </div>
          ) : !analysis ? (
            <div className="bg-background-secondary border border-border rounded-md p-gutter-lg text-center flex flex-col items-center gap-2">
              <span
                className="material-symbols-outlined text-[28px] text-ai-violet-text tw-float"
                aria-hidden="true"
              >
                psychology
              </span>
              <p className="font-title text-title-sm text-on-surface">
                Belum ada analisis prioritas
              </p>
              <p className="font-body text-body-sm text-on-surface-secondary max-w-xs">
                Tambahkan minimal satu tugas aktif lalu klik{' '}
                <strong className="text-on-surface">Analisis Prioritas Sekarang</strong> untuk
                mendapatkan rekomendasi Gemini AI.
              </p>
            </div>
          ) : (
            <div className="bg-background-secondary border border-border rounded-md p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="font-label text-label-sm text-ai-violet-text">
                  Insight Gemini AI
                </span>
                <span className="font-mono text-mono-sm text-on-surface-muted">
                  {analysis.updatedAt}
                </span>
              </div>

              <p className="font-body text-body-sm text-on-surface-secondary">
                <ProgressiveText
                  key={freshAnalysisKey ?? 'saved-analysis'}
                  text={analysis.overview}
                  active={Boolean(freshAnalysisKey)}
                  speedMs={12}
                  chunkSize={3}
                />
              </p>

              {/* Risk Alerts */}
              {analysis.riskAlerts.length > 0 && (
                <div className="p-2.5 rounded bg-critical-tint border border-critical/30 flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5 text-critical font-label text-label-sm">
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      warning
                    </span>
                    <span>Peringatan Risiko Tenggat</span>
                  </div>
                  <ul className="flex flex-col gap-1 text-body-sm text-on-surface pl-5 list-disc">
                    {analysis.riskAlerts.map((alert, i) => (
                      <li key={i}>{alert}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Recommended Order */}
              <div className="flex flex-col gap-2">
                <span className="font-label text-label-sm text-on-surface-secondary">
                  Urutan Eksekusi Disarankan:
                </span>
                <ol className="flex flex-col gap-2">
                  {analysis.recommendedOrder.map((item, idx) => {
                    const scoreClass =
                      item.score >= 75
                        ? 'text-critical'
                        : item.score >= 50
                          ? 'text-high'
                          : 'text-medium';
                    return (
                      <li
                        key={`${item.taskId}-${idx}`}
                        className="tw-enter p-2.5 rounded bg-surface border border-border flex flex-col gap-1"
                        style={{ animationDelay: `${40 + idx * 50}ms` }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-title text-body-sm font-medium text-on-surface truncate">
                            {idx + 1}. {item.title} ({item.courseCode})
                          </span>
                          <span
                            className={`font-mono text-mono-sm tabular-nums shrink-0 ${scoreClass}`}
                          >
                            {Number(item.score).toFixed(1)}
                          </span>
                        </div>
                        {item.reason && (
                          <p className="font-body text-[12px] text-on-surface-secondary">
                            {item.reason}
                          </p>
                        )}
                        {item.suggestedAction && (
                          <p className="font-body text-[12px] text-ai-violet-text">
                            → {item.suggestedAction}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Weekly Focus */}
              {analysis.weeklyFocus.length > 0 && (
                <div className="pt-2 border-t border-border">
                  <span className="font-label text-label-sm text-on-surface-secondary block mb-1.5">
                    Fokus Mingguan:
                  </span>
                  <ul className="flex flex-col gap-1 font-body text-body-sm text-on-surface-secondary pl-4 list-disc">
                    {analysis.weeklyFocus.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        {/* RIGHT SECTION: BREAKDOWN SUBTUGAS */}
        <section
          className="tw-enter xl:col-span-7 bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          style={{ animationDelay: '80ms' }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-border pb-gutter-md">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Breakdown Subtugas
              </h2>
              <p className="font-body text-body-sm text-on-surface-secondary">
                Pecah tugas kompleks menjadi langkah eksekusi terukur.
              </p>
            </div>
            <span className="font-mono text-mono-sm text-success bg-success-tint px-2.5 py-1 rounded-sm tabular-nums shrink-0">
              {completedSteps} / {totalSteps} selesai
            </span>
          </div>

          {totalSteps > 0 && (
            <div className="flex flex-col gap-1 -mt-1">
              <div className="w-full h-1.5 rounded-full bg-background-secondary overflow-hidden">
                <div
                  className="h-full rounded-full bg-success transition-all duration-500 ease-out"
                  style={{
                    width: `${Math.round((completedSteps / totalSteps) * 100)}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-on-surface-muted">
                <span>Progres checklist subtugas</span>
                <span className="text-success tabular-nums">
                  {Math.round((completedSteps / totalSteps) * 100)}%
                </span>
              </div>
            </div>
          )}

          {/* Task Selector & Trigger */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-end">
            <label className="md:col-span-8 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Pilih Tugas untuk Dipecah
              </span>
              <select
                value={currentTask?.id ?? ''}
                onChange={(e) => {
                  setSelectedTaskId(e.target.value);
                  setBreakdownError('');
                }}
                disabled={activeTasks.length === 0}
                className="w-full px-3 py-2.5 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm disabled:opacity-60 focus:border-ai-violet focus-visible:ring-2 focus-visible:ring-ai-violet focus:outline-none transition-colors duration-state-change"
              >
                {activeTasks.length === 0 ? (
                  <option value="">Belum ada tugas aktif</option>
                ) : (
                  activeTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.smartScore.toFixed(1)}] {t.courseCode} — {t.title}
                    </option>
                  ))
                )}
              </select>
            </label>
            <div className="md:col-span-4">
              <button
                type="button"
                disabled={generatingBreakdown || !currentTask}
                onClick={handleGenerateBreakdown}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-crimson hover:bg-crimson-hover active:scale-[0.98] disabled:opacity-75 text-background font-label text-label-sm font-semibold transition-all duration-state-change"
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${
                    generatingBreakdown ? 'tw-spin' : ''
                  }`}
                  aria-hidden="true"
                >
                  {generatingBreakdown ? 'progress_activity' : 'checklist'}
                </span>
                <span>
                  {generatingBreakdown ? 'Menyusun...' : 'Buat Breakdown Subtugas'}
                </span>
              </button>
            </div>
          </div>

          {breakdownError && (
            <div
              role="alert"
              className="p-3 rounded bg-critical-tint border border-critical/40 flex items-start gap-2.5"
            >
              <span
                className="material-symbols-outlined text-[18px] text-critical shrink-0 mt-0.5"
                aria-hidden="true"
              >
                error
              </span>
              <p className="font-body text-body-sm text-on-surface">{breakdownError}</p>
            </div>
          )}

          {/* Selected Task Metadata */}
          {currentTask && (
            <div className="bg-background-secondary border border-border rounded p-3 flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <span
                className={`font-mono text-mono-sm ${
                  getAccentClasses(
                    courseMap.get(currentTask.courseCode)?.accentColor ?? 'medium'
                  ).text
                }`}
              >
                {currentTask.courseCode} • {currentTask.courseName}
              </span>
              <span className="text-on-surface-secondary">
                Estimasi Total:{' '}
                <strong className="text-on-surface">
                  {currentBreakdown
                    ? `${currentBreakdown.estimatedTotalHours} jam`
                    : `${currentTask.estimatedHours ?? '-'} jam`}
                </strong>{' '}
                • Tenggat:{' '}
                <strong className="text-critical">
                  {formatDateTimeWIB(currentTask.dueDate)}
                </strong>
              </span>
            </div>
          )}

          {/* Summary */}
          {!generatingBreakdown && currentBreakdown?.summary && (
            <p className="font-body text-body-sm text-on-surface-secondary">
              <ProgressiveText
                key={freshBreakdownKey ?? currentBreakdown.taskId}
                text={currentBreakdown.summary}
                active={Boolean(freshBreakdownKey)}
                speedMs={12}
                chunkSize={3}
              />
            </p>
          )}

          {/* Interactive Breakdown Checklist */}
          {generatingBreakdown ? (
            <div className="flex flex-col gap-gutter-sm">
              <div className="w-full h-1.5 rounded-full bg-background-secondary overflow-hidden">
                <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-crimson via-crimson-text to-crimson tw-progress-indeterminate" />
              </div>
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-md bg-background-secondary border border-border tw-shimmer"
                  style={{ animationDelay: `${i * 110}ms` }}
                />
              ))}
            </div>
          ) : currentBreakdown && currentBreakdown.items.length > 0 ? (
            <>
              <div className="flex flex-col gap-gutter-sm">
                {currentBreakdown.items.map((item, idx) => {
                  const pMeta = SUBTASK_PRIORITY_META[item.priority] ?? SUBTASK_PRIORITY_META.medium;
                  const durColor = item.completed
                    ? 'text-on-surface-muted'
                    : item.estimatedMinutes >= 90
                      ? 'text-high'
                      : 'text-medium';

                  return (
                    <label
                      key={item.id}
                      className="tw-enter bg-background-secondary border border-border rounded-md p-3.5 flex items-start gap-3 cursor-pointer hover:border-on-surface-muted transition-all duration-state-change"
                      style={{ animationDelay: `${40 + idx * 50}ms` }}
                    >
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() =>
                          currentTask && onToggleSubtask(currentTask.id, item.id)
                        }
                        className="tw-check-pop mt-1 rounded border-border bg-surface text-success focus:ring-success transition-colors duration-state-change shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`font-title text-title-sm text-on-surface transition-all duration-state-change ${
                              item.completed ? 'line-through opacity-75' : ''
                            }`}
                          >
                            {item.step}. {item.title}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-1.5 py-0.5 rounded-sm font-label text-[11px] ${pMeta.cls}`}
                            >
                              {pMeta.label}
                            </span>
                            <span className={`font-mono text-mono-sm ${durColor}`}>
                              {item.estimatedMinutes} mnt
                            </span>
                          </div>
                        </div>
                        <p className="font-body text-body-sm text-on-surface-secondary mt-1">
                          {item.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {currentBreakdown.tips.length > 0 && (
                <div className="bg-ai-violet-tint/40 border border-ai-violet/30 rounded-md p-3.5 flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-ai-violet-text">
                    Tips Eksekusi
                  </span>
                  <ul className="font-body text-body-sm text-on-surface-secondary pl-4 list-disc flex flex-col gap-1">
                    {currentBreakdown.tips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="bg-background-secondary border border-border rounded-md p-gutter-xl text-center flex flex-col items-center gap-2">
              <span
                className="material-symbols-outlined text-[28px] text-ai-violet-text tw-float"
                aria-hidden="true"
              >
                auto_awesome
              </span>
              <p className="font-body text-body-sm text-on-surface-secondary max-w-md">
                Belum ada breakdown subtugas untuk tugas ini. Klik{' '}
                <strong className="text-on-surface">Buat Breakdown Subtugas</strong> agar
                Gemini AI menyusun langkah kerja terukur.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* AI HISTORY SECTION */}
      <section
        className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        style={{ animationDelay: '140ms' }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Riwayat Analisis &amp; Breakdown AI
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Arsip sesi konsultasi Gemini AI sebelumnya.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {history.length} riwayat tersimpan
          </span>
        </div>

        {history.length === 0 ? (
          <div className="p-gutter-lg rounded-md bg-background-secondary border border-border text-center text-body-sm text-on-surface-secondary">
            Belum ada riwayat tersimpan. Jalankan analisis prioritas atau breakdown subtugas
            untuk menyimpannya di sini.
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {history.map((entry) => {
              const isOpen = expandedHistoryIds.includes(entry.id);
              const badgeCls =
                entry.type === 'Analisis Prioritas'
                  ? 'bg-ai-violet-tint text-ai-violet-text'
                  : 'bg-crimson-tint text-crimson-text';

              return (
                <article
                  key={entry.id}
                  className="bg-background-secondary border border-border rounded-md p-gutter-md flex flex-col gap-2 transition-all duration-state-change"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleHistoryExpand(entry.id)}
                      className="flex items-center gap-2 text-left min-w-0"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] text-on-surface-muted transition-transform duration-state-change shrink-0 ${
                          isOpen ? 'rotate-90' : ''
                        }`}
                        aria-hidden="true"
                      >
                        chevron_right
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-sm font-label text-label-sm shrink-0 ${badgeCls}`}
                      >
                        {entry.type}
                      </span>
                      <span className="font-title text-title-sm text-on-surface truncate">
                        {entry.title}
                      </span>
                    </button>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-mono-sm text-on-surface-muted">
                        {entry.model === 'gemini-3.5-flash-lite'
                          ? 'Gemini Flash Lite'
                          : entry.model === 'gemini-helium'
                            ? 'Gemini Flash'
                            : entry.model}{' '}
                        • {entry.timestamp}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteHistory(entry.id)}
                        aria-label="Hapus riwayat"
                        className="p-1 text-on-surface-muted hover:text-critical transition-colors duration-state-change"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </div>
                  <div className="tw-accordion-grid" data-open={isOpen ? 'true' : 'false'}>
                    <div className="tw-accordion-inner">
                      <p className="font-body text-body-sm text-on-surface-secondary pl-6 pt-1.5">
                        {entry.summary}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
