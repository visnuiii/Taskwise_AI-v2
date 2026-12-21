import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Course, PrioritySnapshot, Task, UserProfile } from '../types';
import {
  calculateSmartScore,
  formatDateTimeWIB,
  getAccentClasses,
  getPriorityLevel,
  getPriorityStyles,
  getStatusBadge,
  isTaskDueSoon,
  isTaskOverdue,
} from '../utils/smart';
import {
  buildCompletionTrend,
  buildCourseWorkload,
  buildDashboardInsights,
  buildMonthlyActivity,
  buildPriorityDistribution,
  buildScoreHistorySeries,
  buildStatusDistribution,
  buildWeeklyActivity,
  countCompletedWithoutTimestamp,
} from '../utils/analytics';
import type { DashboardInsightItem } from '../utils/analytics';
import { AnimatedCounter, CircularProgress } from '../components/MotionPrimitives';

interface DashboardPageProps {
  user: UserProfile;
  tasks: Task[];
  courses: Course[];
  prioritySnapshots: PrioritySnapshot[];
  onOpenAiAssistant: () => void;
  onViewAllTasks: () => void;
  onInspectTask: (taskId: string) => void;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown>;
}

function StitchTooltip({
  active,
  payload,
  label,
  unit = '',
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  unit?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const fullLabel = (payload[0]?.payload?.fullLabel as string | undefined) ?? label;
  const extraReason = payload[0]?.payload?.reason as string | undefined;

  return (
    <div className="bg-surface-elevated border border-border rounded-md px-3 py-2 shadow-lg max-w-[240px]">
      {fullLabel && (
        <p className="font-mono text-[11px] text-on-surface-secondary mb-1 border-b border-border/70 pb-1">
          {fullLabel}
        </p>
      )}
      <div className="flex flex-col gap-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 text-[12px]">
            <span className="flex items-center gap-1.5 text-on-surface-secondary">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || '#E53945' }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-on-surface tabular-nums">
              {entry.value}
              {unit}
            </span>
          </div>
        ))}
      </div>
      {extraReason && (
        <p className="font-body text-[11px] text-on-surface-muted mt-1.5 pt-1 border-t border-border/60">
          {extraReason}
        </p>
      )}
    </div>
  );
}

const INSIGHT_TONE_CLASSES: Record<
  DashboardInsightItem['tone'],
  { bg: string; text: string; border: string }
> = {
  critical: {
    bg: 'bg-critical-tint',
    text: 'text-critical',
    border: 'border-critical/30',
  },
  high: {
    bg: 'bg-high-tint',
    text: 'text-high',
    border: 'border-high/30',
  },
  success: {
    bg: 'bg-success-tint',
    text: 'text-success',
    border: 'border-success/30',
  },
  medium: {
    bg: 'bg-medium-tint',
    text: 'text-medium',
    border: 'border-medium/30',
  },
  violet: {
    bg: 'bg-ai-violet-tint',
    text: 'text-ai-violet-text',
    border: 'border-ai-violet/30',
  },
};

export function DashboardPage({
  user,
  tasks,
  courses,
  prioritySnapshots,
  onOpenAiAssistant,
  onViewAllTasks,
  onInspectTask,
}: DashboardPageProps) {
  const firstName = user.name.trim().split(/\s+/)[0] || 'Mahasiswa';
  const [activityRange, setActivityRange] = useState<'weekly' | 'monthly'>('weekly');
  const [donutMode, setDonutMode] = useState<'status' | 'priority'>('status');
  const [trendMode, setTrendMode] = useState<'completion' | 'score'>('completion');

  const analytics = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Selesai').length;
    const inProgress = tasks.filter((t) => t.status === 'Dikerjakan').length;
    const dueSoon = tasks.filter((t) => isTaskDueSoon(t)).length;
    const overdue = tasks.filter((t) => isTaskOverdue(t)).length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const activePct = total > 0 ? Math.round((inProgress / total) * 100) : 0;

    const criticalActive = tasks.filter(
      (t) =>
        t.status !== 'Selesai' &&
        getPriorityLevel(calculateSmartScore(t.scores)) === 'Kritis' &&
        (isTaskDueSoon(t) || isTaskOverdue(t))
    ).length;

    const topTasks = [...tasks]
      .filter((t) => t.status !== 'Selesai')
      .map((t) => {
        const smartScore = calculateSmartScore(t.scores);
        return {
          ...t,
          smartScore,
          priority: getPriorityLevel(smartScore),
        };
      })
      .sort((a, b) => b.smartScore - a.smartScore)
      .slice(0, 5);

    const courseColorMap = new Map(courses.map((c) => [c.code, c.accentColor]));
    const weeklyActivity = buildWeeklyActivity(tasks);
    const monthlyActivity = buildMonthlyActivity(tasks);
    const missingCompletedTs = countCompletedWithoutTimestamp(tasks);
    const statusDist = buildStatusDistribution(tasks);
    const priorityDist = buildPriorityDistribution(tasks);
    const completionTrend = buildCompletionTrend(tasks);
    const scoreHistory = buildScoreHistorySeries(tasks, prioritySnapshots);
    const courseWorkload = buildCourseWorkload(tasks, courses);
    const insights = buildDashboardInsights(tasks, courses);

    const totalActiveHours = tasks
      .filter((t) => t.status !== 'Selesai')
      .reduce((sum, t) => sum + Math.max(0, Number(t.estimatedHours ?? 0)), 0);

    return {
      total,
      completed,
      inProgress,
      dueSoon,
      overdue,
      completionPct,
      activePct,
      criticalActive,
      topTasks,
      courseColorMap,
      weeklyActivity,
      monthlyActivity,
      missingCompletedTs,
      statusDist,
      priorityDist,
      completionTrend,
      scoreHistory,
      courseWorkload,
      insights,
      totalActiveHours: Math.round(totalActiveHours * 10) / 10,
    };
  }, [tasks, courses, prioritySnapshots]);

  const activeActivityData =
    activityRange === 'weekly' ? analytics.weeklyActivity : analytics.monthlyActivity;
  const activeDonutData =
    donutMode === 'status' ? analytics.statusDist : analytics.priorityDist;
  const nonZeroDonutData = activeDonutData.filter((d) => d.value > 0);
  const completedInRange = activeActivityData.reduce((s, d) => s + d.selesai, 0);
  const createdInRange = activeActivityData.reduce((s, d) => s + d.dibuat, 0);

  return (
    <>
      {/* Welcome Banner with Real Circular Progress */}
      <section className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md min-w-0">
          <CircularProgress
            percent={analytics.completionPct}
            size={60}
            strokeWidth={5}
            color="#10B981"
            trackColor="#0E1422"
            label={`Realisasi selesai ${analytics.completionPct}%`}
          />
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <h2 className="font-headline text-headline-md text-on-surface">
              Selamat datang kembali, {firstName}!
            </h2>
            <p className="font-body text-body-md text-on-surface-secondary">
              {analytics.criticalActive > 0 ? (
                <>
                  Kamu memiliki{' '}
                  <strong className="text-critical font-medium">
                    {analytics.criticalActive} tugas prioritas Kritis
                  </strong>{' '}
                  dengan tenggat dalam 72 jam ke depan. Realisasi saat ini{' '}
                  <span className="font-mono text-on-surface tabular-nums">
                    {analytics.completed}/{analytics.total}
                  </span>{' '}
                  tugas selesai.
                </>
              ) : (
                <>
                  Tidak ada tugas Kritis mendesak saat ini. Realisasi progres:{' '}
                  <span className="font-mono text-on-surface tabular-nums">
                    {analytics.completed}/{analytics.total}
                  </span>{' '}
                  tugas selesai ({analytics.completionPct}%).
                </>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenAiAssistant}
          className="inline-flex items-center justify-center gap-2 px-gutter-md py-2 rounded bg-ai-violet-tint border border-ai-violet/40 text-ai-violet-text hover:bg-ai-violet/20 active:scale-[0.98] font-label text-label-sm shrink-0 transition-all duration-state-change"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            auto_awesome
          </span>
          <span>Minta Rekomendasi AI</span>
        </button>
      </section>

      {/* KPI Overview (6 Cards) */}
      <section
        aria-label="Ringkasan statistik tugas"
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-gutter-md"
      >
        <article
          className="tw-enter bg-surface border border-border hover:border-on-surface-muted hover:-translate-y-0.5 rounded-md p-gutter-md flex flex-col gap-gutter-sm transition-all duration-state-change"
          style={{ animationDelay: '35ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-secondary">
              Total Tugas
            </span>
            <span className="w-7 h-7 rounded bg-crimson-tint text-crimson-text flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                assignment
              </span>
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              <AnimatedCounter value={analytics.total} />
            </span>
            <span className="font-label text-label-sm text-on-surface-muted">
              {analytics.totalActiveHours}j sisa
            </span>
          </div>
        </article>

        <article
          className="tw-enter bg-surface border border-border hover:border-on-surface-muted hover:-translate-y-0.5 rounded-md p-gutter-md flex flex-col gap-gutter-sm transition-all duration-state-change"
          style={{ animationDelay: '70ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-secondary">
              Dikerjakan
            </span>
            <span className="w-7 h-7 rounded bg-medium-tint text-medium flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                pending_actions
              </span>
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              <AnimatedCounter value={analytics.inProgress} />
            </span>
            <span className="font-label text-label-sm text-on-surface-muted">
              <AnimatedCounter value={analytics.activePct} suffix="%" />
            </span>
          </div>
        </article>

        <article
          className="tw-enter bg-surface border border-border hover:border-on-surface-muted hover:-translate-y-0.5 rounded-md p-gutter-md flex flex-col gap-gutter-sm transition-all duration-state-change"
          style={{ animationDelay: '105ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-secondary">
              Tempo Dekat
            </span>
            <span className="w-7 h-7 rounded bg-high-tint text-high flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                schedule
              </span>
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-mono-lg text-high tabular-nums">
              <AnimatedCounter value={analytics.dueSoon} />
            </span>
            <span className="font-label text-label-sm text-on-surface-muted">≤ 72 jam</span>
          </div>
        </article>

        <article
          className="tw-enter bg-surface border border-critical/40 hover:-translate-y-0.5 rounded-md p-gutter-md flex flex-col gap-gutter-sm transition-all duration-state-change"
          style={{ animationDelay: '140ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-secondary">
              Terlambat
            </span>
            <span className="w-7 h-7 rounded bg-critical-tint text-critical flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                warning
              </span>
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-mono-lg text-critical tabular-nums">
              <AnimatedCounter value={analytics.overdue} />
            </span>
            <span className="font-label text-label-sm text-critical">
              {analytics.overdue > 0 ? 'Segera' : 'Aman'}
            </span>
          </div>
        </article>

        <article
          className="tw-enter bg-surface border border-border hover:border-on-surface-muted hover:-translate-y-0.5 rounded-md p-gutter-md flex flex-col gap-gutter-sm transition-all duration-state-change"
          style={{ animationDelay: '175ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-secondary">
              Mata Kuliah
            </span>
            <span className="w-7 h-7 rounded bg-ai-violet-tint text-ai-violet-text flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                menu_book
              </span>
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              <AnimatedCounter value={courses.length} />
            </span>
            <span className="font-label text-label-sm text-on-surface-muted">
              {user.semester}
            </span>
          </div>
        </article>

        <article
          className="tw-enter bg-surface border border-border hover:border-on-surface-muted hover:-translate-y-0.5 rounded-md p-gutter-md flex flex-col gap-gutter-sm transition-all duration-state-change"
          style={{ animationDelay: '210ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-secondary">
              Selesai
            </span>
            <span className="w-7 h-7 rounded bg-success-tint text-success flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                check_circle
              </span>
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-mono-lg text-success tabular-nums">
              <AnimatedCounter value={analytics.completed} />
            </span>
            <span className="font-label text-label-sm text-success">
              <AnimatedCounter value={analytics.completionPct} suffix="%" />
            </span>
          </div>
        </article>
      </section>

      {/* Main Two-Column Composition */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* LEFT COLUMN: Real Activity Bar Chart & Donut Distribution */}
        <div className="xl:col-span-5 flex flex-col gap-gutter-lg">
          {/* Interactive Bar Chart: Actual Weekly/Monthly Activity */}
          <section
            className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
            style={{ animationDelay: '150ms' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-title text-title-sm text-on-surface">
                  Aktivitas Tugas Aktual
                </h3>
                <p className="font-body text-body-sm text-on-surface-secondary">
                  Berdasarkan timestamp WIB ({createdInRange} dibuat • {completedInRange} selesai)
                </p>
              </div>
              <div
                className="inline-flex items-center rounded bg-background-secondary border border-border p-0.5 shrink-0"
                role="tablist"
                aria-label="Rentang aktivitas"
              >
                {(
                  [
                    { id: 'weekly', label: '7 Hari' },
                    { id: 'monthly', label: '4 Pekan' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activityRange === tab.id}
                    onClick={() => setActivityRange(tab.id)}
                    className={`px-2.5 py-1 rounded-sm font-label text-[11px] transition-all duration-state-change ${
                      activityRange === tab.id
                        ? 'bg-crimson text-background font-semibold'
                        : 'text-on-surface-secondary hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeActivityData}
                  margin={{ top: 8, right: 6, left: -24, bottom: 0 }}
                  barGap={4}
                >
                  <CartesianGrid
                    stroke="#26354B"
                    strokeDasharray="3 3"
                    vertical={false}
                    opacity={0.55}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#77859A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#26354B' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#77859A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(23, 36, 58, 0.55)' }}
                    content={<StitchTooltip unit=" tugas" />}
                  />
                  <Bar
                    dataKey="dibuat"
                    name="Dibuat"
                    fill="#38BDF8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={20}
                    animationDuration={650}
                    animationEasing="ease-out"
                  />
                  <Bar
                    dataKey="selesai"
                    name="Selesai"
                    fill="#10B981"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={20}
                    animationDuration={750}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-on-surface-secondary">
                  <span className="w-2.5 h-2.5 rounded-sm bg-medium" />
                  Dibuat
                </span>
                <span className="inline-flex items-center gap-1.5 text-on-surface-secondary">
                  <span className="w-2.5 h-2.5 rounded-sm bg-success" />
                  Selesai
                </span>
              </div>
              <span className="font-mono text-[11px] text-on-surface-muted tabular-nums">
                Zona waktu Asia/Jakarta
              </span>
            </div>

            {analytics.missingCompletedTs > 0 && (
              <p className="font-body text-[11px] text-high bg-high-tint border border-high/30 rounded px-2.5 py-1.5">
                {analytics.missingCompletedTs} tugas selesai belum memiliki timestamp{' '}
                <code className="font-mono">completedAt</code> sehingga tidak dipetakan ke
                tanggal agar data tetap akurat.
              </p>
            )}
          </section>

          {/* Interactive Donut Chart: Status / Priority Distribution */}
          <section
            className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
            style={{ animationDelay: '200ms' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-title text-title-sm text-on-surface">
                {donutMode === 'status' ? 'Distribusi Status' : 'Distribusi Prioritas SMART'}
              </h3>
              <div
                className="inline-flex items-center rounded bg-background-secondary border border-border p-0.5 shrink-0"
                role="tablist"
                aria-label="Mode distribusi"
              >
                {(
                  [
                    { id: 'status', label: 'Status' },
                    { id: 'priority', label: 'SMART' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={donutMode === tab.id}
                    onClick={() => setDonutMode(tab.id)}
                    className={`px-2.5 py-1 rounded-sm font-label text-[11px] transition-all duration-state-change ${
                      donutMode === tab.id
                        ? 'bg-ai-violet text-background font-semibold'
                        : 'text-on-surface-secondary hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-5 relative h-44 flex items-center justify-center">
                {analytics.total === 0 ? (
                  <div className="tw-float text-center text-on-surface-muted font-body text-body-sm">
                    Belum ada data tugas
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          key={donutMode}
                          data={nonZeroDonutData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={72}
                          paddingAngle={3}
                          stroke="none"
                          animationBegin={80}
                          animationDuration={700}
                        >
                          {nonZeroDonutData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip content={<StitchTooltip unit=" tugas" />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-mono-lg text-on-surface tabular-nums leading-none">
                        <AnimatedCounter value={analytics.total} />
                      </span>
                      <span className="font-label text-[11px] text-on-surface-muted mt-0.5">
                        total tugas
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="sm:col-span-7 flex flex-col gap-2.5">
                {activeDonutData.map((item) => (
                  <div key={item.name} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="inline-flex items-center gap-2 text-on-surface-secondary">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                        {item.value} ({item.pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-background-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700 ease-out"
                        style={{
                          width: `${item.pct}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Top 5 Tasks + Trend / Score History Line Chart */}
        <div className="xl:col-span-7 flex flex-col gap-gutter-lg">
          {/* Top 5 Highest-Priority Tasks */}
          <section
            className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
            style={{ animationDelay: '160ms' }}
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div>
                <h3 className="font-title text-title-sm text-on-surface">
                  Top 5 Tugas Prioritas Tertinggi
                </h3>
                <p className="font-body text-body-sm text-on-surface-secondary">
                  Diurutkan otomatis berdasarkan skor akhir SMART (C1–C5, skala 1–5)
                </p>
              </div>
              <button
                type="button"
                onClick={onViewAllTasks}
                className="font-label text-label-sm text-crimson-text hover:underline shrink-0"
              >
                Lihat Semua →
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {analytics.topTasks.length === 0 ? (
                <div className="p-gutter-lg rounded-md bg-background-secondary border border-border text-center flex flex-col items-center gap-2">
                  <span
                    className="material-symbols-outlined text-[28px] text-success tw-float"
                    aria-hidden="true"
                  >
                    task_alt
                  </span>
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    Semua tugas telah diselesaikan. Kerja bagus!
                  </p>
                </div>
              ) : (
                analytics.topTasks.map((task, idx) => {
                  const isFirst = idx === 0;
                  const pStyles = getPriorityStyles(task.priority);
                  const courseAccent = getAccentClasses(
                    analytics.courseColorMap.get(task.courseCode) ?? 'medium'
                  );

                  return (
                    <article
                      key={task.id}
                      onClick={() => onInspectTask(task.id)}
                      className={`tw-enter cursor-pointer hover:-translate-y-0.5 rounded-md p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md transition-all duration-state-change border ${
                        isFirst
                          ? 'bg-surface-elevated border-crimson/40'
                          : 'bg-background-secondary border-border hover:border-on-surface-muted'
                      }`}
                      style={{ animationDelay: `${180 + idx * 45}ms` }}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded font-mono text-mono-sm flex items-center justify-center shrink-0 mt-0.5 ${
                            isFirst
                              ? 'bg-crimson text-background font-bold'
                              : 'bg-surface border border-border text-on-surface-secondary'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0 flex flex-col gap-1">
                          <h4 className="font-title text-title-sm text-on-surface">
                            {task.title}
                          </h4>
                          <div className="flex flex-wrap items-center gap-2 text-body-sm text-on-surface-secondary">
                            <span className={`font-mono text-mono-sm ${courseAccent.text}`}>
                              {task.courseCode}
                            </span>
                            <span>•</span>
                            <span>{formatDateTimeWIB(task.dueDate)}</span>
                            {task.isTeamTask && (
                              <>
                                <span>•</span>
                                <span className="text-ai-violet-text">Tim</span>
                              </>
                            )}
                            {task.gradeWeightPercent !== null && (
                              <>
                                <span>•</span>
                                <span className="text-on-surface-muted">
                                  Bobot {task.gradeWeightPercent}%
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded-sm font-label text-label-sm ${pStyles.badge}`}
                        >
                          {task.priority}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-sm font-label text-label-sm ${getStatusBadge(
                            task.status
                          )}`}
                        >
                          {task.status}
                        </span>
                        <span
                          className={`font-mono text-mono-lg tabular-nums ${pStyles.text}`}
                        >
                          {task.smartScore.toFixed(1)}
                        </span>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          {/* Interactive Line/Area Chart: Completion Trend / Priority Score History */}
          <section
            className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
            style={{ animationDelay: '220ms' }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-title text-title-sm text-on-surface">
                  {trendMode === 'completion'
                    ? 'Tren Penyelesaian & Beban Kumulatif'
                    : 'Riwayat Rata-rata Skor Prioritas SMART'}
                </h3>
                <p className="font-body text-body-sm text-on-surface-secondary">
                  {trendMode === 'completion'
                    ? 'Dihitung langsung dari riwayat pembuatan & penyelesaian aktual'
                    : prioritySnapshots.length > 0
                      ? `${prioritySnapshots.length} snapshot evaluasi tercatat dari perubahan tugas`
                      : 'Menampilkan baseline aktual; snapshot otomatis bertambah saat tugas diubah'}
                </p>
              </div>
              <div
                className="inline-flex items-center rounded bg-background-secondary border border-border p-0.5 shrink-0"
                role="tablist"
                aria-label="Mode tren"
              >
                {(
                  [
                    { id: 'completion', label: 'Tren Selesai' },
                    { id: 'score', label: 'Skor SMART' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={trendMode === tab.id}
                    onClick={() => setTrendMode(tab.id)}
                    className={`px-2.5 py-1 rounded-sm font-label text-[11px] transition-all duration-state-change ${
                      trendMode === tab.id
                        ? 'bg-crimson text-background font-semibold'
                        : 'text-on-surface-secondary hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-52 w-full">
              {trendMode === 'completion' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.completionTrend}
                    margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="twGradCreated" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="twGradDone" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke="#26354B"
                      strokeDasharray="3 3"
                      vertical={false}
                      opacity={0.55}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#77859A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: '#26354B' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#77859A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<StitchTooltip unit=" tugas" />} />
                    <Area
                      type="monotone"
                      dataKey="dibuatKumulatif"
                      name="Total Dibuat"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      fill="url(#twGradCreated)"
                      animationDuration={800}
                    />
                    <Area
                      type="monotone"
                      dataKey="selesaiKumulatif"
                      name="Total Selesai"
                      stroke="#10B981"
                      strokeWidth={2}
                      fill="url(#twGradDone)"
                      animationDuration={900}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={analytics.scoreHistory}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="#26354B"
                      strokeDasharray="3 3"
                      vertical={false}
                      opacity={0.55}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#77859A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: '#26354B' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: '#77859A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<StitchTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="rataRataSkor"
                      name="Rata-rata SMART"
                      stroke="#8B5CF6"
                      strokeWidth={2.5}
                      dot={{ fill: '#8B5CF6', stroke: '#090D16', strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, fill: '#B89BFF' }}
                      animationDuration={800}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Analytics Row: Course Workload Chart & Real-Data Insights */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
        <section
          className="tw-enter xl:col-span-7 bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          style={{ animationDelay: '250ms' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-sm text-on-surface">
                Beban Jam Aktif per Mata Kuliah
              </h3>
              <p className="font-body text-body-sm text-on-surface-secondary">
                Akumulasi estimasi jam kerja dari tugas yang belum selesai
              </p>
            </div>
            <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
              {analytics.totalActiveHours} jam total
            </span>
          </div>

          {analytics.courseWorkload.length === 0 ? (
            <div className="p-gutter-lg text-center text-on-surface-muted font-body text-body-sm">
              Belum ada mata kuliah terdaftar.
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.courseWorkload}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke="#26354B"
                    strokeDasharray="3 3"
                    horizontal={false}
                    opacity={0.5}
                  />
                  <XAxis
                    type="number"
                    tick={{ fill: '#77859A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#26354B' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="code"
                    width={54}
                    tick={{ fill: '#F1F5F9', fontSize: 12, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(23, 36, 58, 0.55)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const d = payload[0].payload as {
                        code: string;
                        name: string;
                        aktif: number;
                        selesai: number;
                        jamAktif: number;
                        avgSmart: number;
                      };
                      return (
                        <div className="bg-surface-elevated border border-border rounded-md px-3 py-2 shadow-lg">
                          <p className="font-mono text-[11px] text-on-surface font-semibold">
                            {d.code} — {d.name}
                          </p>
                          <div className="flex flex-col gap-0.5 mt-1 text-[12px] text-on-surface-secondary">
                            <span>
                              Beban aktif:{' '}
                              <strong className="font-mono text-on-surface">
                                {d.jamAktif} jam
                              </strong>
                            </span>
                            <span>
                              Tugas:{' '}
                              <strong className="font-mono text-on-surface">
                                {d.aktif} aktif / {d.selesai} selesai
                              </strong>
                            </span>
                            <span>
                              Rata-rata SMART:{' '}
                              <strong className="font-mono text-crimson-text">
                                {d.avgSmart.toFixed(1)}
                              </strong>
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="jamAktif"
                    name="Jam Aktif"
                    radius={[0, 4, 4, 0]}
                    maxBarSize={20}
                    animationDuration={750}
                  >
                    {analytics.courseWorkload.map((entry) => (
                      <Cell key={entry.code} fill={entry.hexColor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section
          className="tw-enter xl:col-span-5 bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          style={{ animationDelay: '290ms' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-sm text-on-surface">
                Insight Produktivitas Aktual
              </h3>
              <p className="font-body text-body-sm text-on-surface-secondary">
                Ringkasan deterministik dari data tugas saat ini
              </p>
            </div>
            <span
              className="material-symbols-outlined text-[20px] text-ai-violet-text"
              aria-hidden="true"
            >
              insights
            </span>
          </div>

          <div className="flex flex-col gap-2.5 flex-1 justify-center">
            {analytics.insights.map((ins) => {
              const tone = INSIGHT_TONE_CLASSES[ins.tone];
              return (
                <div
                  key={ins.id}
                  className="bg-background-secondary border border-border hover:border-on-surface-muted rounded-md p-3 flex items-start gap-3 transition-colors duration-state-change"
                >
                  <span
                    className={`w-8 h-8 rounded ${tone.bg} border ${tone.border} ${tone.text} flex items-center justify-center shrink-0 mt-0.5`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {ins.icon}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-[13px] font-semibold text-on-surface leading-snug">
                      {ins.title}
                    </p>
                    <p className="font-body text-[12px] text-on-surface-secondary mt-0.5 leading-relaxed">
                      {ins.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </>
  );
}
