import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  Course,
  CriterionCode,
  SpkMethod,
  SpkWeights,
  Task,
  TopsisComparisonRecord,
} from '../types';
import {
  formatDateTimeWIB,
  getAccentClasses,
  getPriorityBadgeSimple,
  SMART_CRITERIA,
} from '../utils/smart';
import {
  buildComparisonRecord,
  compareSmartAndTopsis,
  CRITERIA_CODES,
  DEFAULT_SPK_WEIGHTS,
  normalizeWeights,
  SPK_METHODS,
} from '../utils/spkEngine';
import { AnimatedCounter } from '../components/MotionPrimitives';

interface SpkComparisonPageProps {
  tasks: Task[];
  courses: Course[];
  preferredMethod: SpkMethod;
  comparisons: TopsisComparisonRecord[];
  onChangePreferredMethod: (method: SpkMethod) => void;
  onSaveComparison: (record: TopsisComparisonRecord) => Promise<void>;
  onDeleteComparison: (comparisonId: string) => void;
  onInspectTask: (taskId: string) => void;
  onAddTask: () => void;
}

interface ComparisonTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
    payload?: { fullTitle?: string; courseCode?: string; closeness?: number };
  }>;
}

function SpkChartTooltip({ active, payload }: ComparisonTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const meta = payload[0]?.payload;
  return (
    <div className="bg-surface-elevated border border-border rounded p-2.5 shadow-lg text-[12px] min-w-[180px]">
      <p className="font-title text-on-surface font-medium mb-1">
        {meta?.courseCode ? `${meta.courseCode} — ` : ''}
        {meta?.fullTitle ?? ''}
      </p>
      <div className="flex flex-col gap-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-on-surface-secondary">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono text-on-surface tabular-nums">
              {Number(entry.value ?? 0).toFixed(2)}
            </span>
          </div>
        ))}
        {typeof meta?.closeness === 'number' && (
          <div className="pt-1 mt-0.5 border-t border-border flex items-center justify-between text-[11px] font-mono text-on-surface-muted">
            <span>Koefisien Cᵢ</span>
            <span className="text-ai-violet-text tabular-nums">{meta.closeness.toFixed(4)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

const STEP_LABELS: Record<string, string> = {
  matrix: '1. Matriks Keputusan Awal (X)',
  smart: '2. Normalisasi Utilitas SMART (uᵢⱼ & wⱼ·uᵢⱼ)',
  topsisNorm: '3. Normalisasi Vektor TOPSIS (rᵢⱼ)',
  topsisWeighted: '4. Matriks Terbobot TOPSIS (vᵢⱼ) & Solusi Ideal (A⁺ / A⁻)',
  topsisDist: '5. Jarak Euclidean (D⁺, D⁻) & Koefisien Kedekatan (Cᵢ)',
};

export function SpkComparisonPage({
  tasks,
  courses,
  preferredMethod,
  comparisons,
  onChangePreferredMethod,
  onSaveComparison,
  onDeleteComparison,
  onInspectTask,
  onAddTask,
}: SpkComparisonPageProps) {
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [weights, setWeights] = useState<SpkWeights>({ ...DEFAULT_SPK_WEIGHTS });
  const [saving, setSaving] = useState(false);
  const [openStep, setOpenStep] = useState<string>('topsisDist');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<string[]>(() =>
    comparisons[0] ? [comparisons[0].id] : []
  );

  const courseColorMap = useMemo(
    () => new Map(courses.map((c) => [c.code, c.accentColor])),
    [courses]
  );

  const scopedTasks = useMemo(
    () => (scope === 'active' ? tasks.filter((t) => t.status !== 'Selesai') : tasks),
    [tasks, scope]
  );

  const comparison = useMemo(
    () => compareSmartAndTopsis(scopedTasks, weights),
    [scopedTasks, weights]
  );

  const chartData = useMemo(
    () =>
      comparison.items.slice(0, 10).map((item) => ({
        label: item.courseCode,
        fullTitle: item.shortTitle,
        courseCode: item.courseCode,
        SMART: item.smartScore,
        TOPSIS: item.topsisScore,
        closeness: item.topsisCloseness,
      })),
    [comparison.items]
  );

  const handleWeightPercentChange = (code: CriterionCode, pctValue: number) => {
    const safePct = Math.max(0, Math.min(100, Number.isNaN(pctValue) ? 0 : pctValue));
    setWeights((prev) => ({
      ...prev,
      [code]: Math.round((safePct / 100) * 10000) / 10000,
    }));
  };

  const handleNormalizeWeights = () => {
    setWeights((prev) => normalizeWeights(prev));
  };

  const handleResetWeights = () => {
    setWeights({ ...DEFAULT_SPK_WEIGHTS });
  };

  const handleSaveSnapshot = async () => {
    if (scopedTasks.length === 0) return;
    setSaving(true);
    try {
      const record = buildComparisonRecord(comparison);
      await onSaveComparison(record);
      setExpandedHistoryIds((prev) => [record.id, ...prev]);
    } finally {
      setSaving(false);
    }
  };

  const toggleHistory = (id: string) => {
    setExpandedHistoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const activeWeightSumPct = comparison.weightValidation.sumPercent;
  const weightIsBalanced = Math.abs(activeWeightSumPct - 100) <= 0.5;

  return (
    <>
      {/* 1. Method Cards: SMART (Utama) vs TOPSIS (Pembanding) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        {SPK_METHODS.map((method, idx) => {
          const isSelected = preferredMethod === method.id;
          const isTopsis = method.id === 'topsis';

          return (
            <article
              key={method.id}
              className={`tw-enter bg-surface border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ${
                isSelected
                  ? isTopsis
                    ? 'border-ai-violet/60'
                    : 'border-crimson/60'
                  : 'border-border'
              }`}
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-9 h-9 rounded flex items-center justify-center shrink-0 ${
                        isTopsis
                          ? 'bg-ai-violet-tint border border-ai-violet/40 text-ai-violet-text'
                          : 'bg-crimson-tint border border-crimson/40 text-crimson-text'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {isTopsis ? 'compare_arrows' : 'analytics'}
                      </span>
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-headline text-headline-md text-on-surface truncate">
                        {method.shortName}
                      </h2>
                      <p className="font-label text-[11px] text-on-surface-muted truncate">
                        {method.role} • {method.tagline}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangePreferredMethod(method.id)}
                    className={`px-3 py-1 rounded-sm font-label text-label-sm shrink-0 transition-colors duration-state-change ${
                      isSelected
                        ? isTopsis
                          ? 'bg-ai-violet text-background font-semibold'
                          : 'bg-crimson text-background font-semibold'
                        : 'bg-surface-elevated border border-border text-on-surface-secondary hover:text-on-surface'
                    }`}
                  >
                    {isSelected ? 'Metode Aktif' : 'Jadikan Utama'}
                  </button>
                </div>

                <p className="font-body text-body-sm text-on-surface-secondary">
                  {method.description}
                </p>

                <div className="bg-background-secondary border border-border rounded px-3 py-2 font-mono text-mono-sm text-on-surface">
                  {method.formulaLabel}
                </div>
              </div>

              <ul className="flex flex-col gap-1 text-[12px] text-on-surface-secondary pt-2 border-t border-border">
                {method.strengths.map((point, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span
                      className={`material-symbols-outlined text-[15px] shrink-0 mt-0.5 ${
                        isTopsis ? 'text-ai-violet-text' : 'text-crimson-text'
                      }`}
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>

      {/* 2. Scope Toolbar + Editable Criteria Weights */}
      <section className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Pengelolaan Bobot Kriteria (C1–C5)
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Uji sensitivitas peringkat SMART dan TOPSIS tanpa mengubah nilai tugas tersimpan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center rounded bg-background-secondary border border-border p-0.5"
              role="group"
              aria-label="Cakupan tugas"
            >
              <button
                type="button"
                onClick={() => setScope('active')}
                className={`px-3 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                  scope === 'active'
                    ? 'bg-surface-elevated text-on-surface'
                    : 'text-on-surface-secondary hover:text-on-surface'
                }`}
              >
                Aktif ({tasks.filter((t) => t.status !== 'Selesai').length})
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                  scope === 'all'
                    ? 'bg-surface-elevated text-on-surface'
                    : 'text-on-surface-secondary hover:text-on-surface'
                }`}
              >
                Semua ({tasks.length})
              </button>
            </div>
            <button
              type="button"
              onClick={handleNormalizeWeights}
              className="px-3 py-1.5 rounded bg-surface-elevated border border-border text-on-surface hover:bg-border/60 font-label text-label-sm transition-colors duration-state-change"
            >
              Normalisasi ke 100%
            </button>
            <button
              type="button"
              onClick={handleResetWeights}
              className="px-3 py-1.5 rounded bg-surface-elevated border border-border text-on-surface-secondary hover:text-on-surface font-label text-label-sm transition-colors duration-state-change"
            >
              Reset Default
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm">
          {SMART_CRITERIA.map((criterion) => {
            const pct = Math.round(weights[criterion.code] * 1000) / 10;
            const usedPct = Math.round(comparison.weightsUsed[criterion.code] * 1000) / 10;
            return (
              <div
                key={criterion.code}
                className="bg-background-secondary border border-border rounded p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-crimson-text font-bold">
                    {criterion.code}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-muted uppercase">
                    {criterion.type}
                  </span>
                </div>
                <span className="font-title text-[13px] text-on-surface truncate">
                  {criterion.name}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    aria-label={`Bobot ${criterion.code}`}
                    value={pct}
                    onChange={(e) =>
                      handleWeightPercentChange(criterion.code, Number(e.target.value))
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-surface border border-border text-on-surface font-mono text-mono-sm tabular-nums focus:border-crimson focus:outline-none"
                  />
                  <span className="font-mono text-mono-sm text-on-surface-secondary">%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={1}
                  aria-label={`Slider bobot ${criterion.code}`}
                  value={Math.min(60, pct)}
                  onChange={(e) =>
                    handleWeightPercentChange(criterion.code, Number(e.target.value))
                  }
                  className="w-full accent-crimson cursor-pointer"
                />
                {!weightIsBalanced && (
                  <span className="font-mono text-[11px] text-high tabular-nums">
                    Efektif: {usedPct.toFixed(1)}%
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div className="flex items-center gap-2">
            <span className="text-on-surface-secondary">Total bobot input:</span>
            <span
              className={`font-mono font-bold tabular-nums px-2 py-0.5 rounded-sm ${
                weightIsBalanced
                  ? 'bg-success-tint text-success'
                  : 'bg-high-tint text-high'
              }`}
            >
              {activeWeightSumPct.toFixed(1)}%
            </span>
          </div>
          {comparison.weightValidation.warnings.length > 0 && (
            <span className="text-high font-body">
              {comparison.weightValidation.warnings[0]}
            </span>
          )}
        </div>
      </section>

      {/* Empty State */}
      {scopedTasks.length === 0 ? (
        <section className="tw-enter bg-surface border border-border rounded-md p-gutter-xl text-center flex flex-col items-center gap-3">
          <span className="tw-float w-12 h-12 rounded-md bg-surface-elevated border border-border flex items-center justify-center text-on-surface-muted">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              compare_arrows
            </span>
          </span>
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Belum ada tugas untuk dibandingkan
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary mt-1 max-w-md">
              Tambahkan tugas akademik terlebih dahulu agar sistem dapat membandingkan peringkat
              metode SMART dan TOPSIS secara langsung.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddTask}
            className="px-4 py-2 rounded bg-crimson hover:bg-crimson-hover text-background font-label text-label-sm font-semibold transition-colors duration-state-change"
          >
            Tambah Tugas
          </button>
        </section>
      ) : (
        <>
          {/* Validation Warning if TOPSIS degenerate (<2 tasks or identical scores) */}
          {comparison.topsis.validationMessage && (
            <div
              role="status"
              className="p-3.5 rounded-md bg-high-tint/40 border border-high/40 flex items-start gap-2.5"
            >
              <span
                className="material-symbols-outlined text-[18px] text-high shrink-0 mt-0.5"
                aria-hidden="true"
              >
                info
              </span>
              <p className="font-body text-body-sm text-on-surface">
                {comparison.topsis.validationMessage}
              </p>
            </div>
          )}

          {/* 3. Summary Metrics */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <div className="tw-enter bg-surface border border-border rounded-md p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Tugas Dibandingkan
              </span>
              <span className="font-mono text-display-md text-on-surface tabular-nums">
                <AnimatedCounter value={comparison.items.length} />
              </span>
              <span className="font-body text-[12px] text-on-surface-muted">
                {scope === 'active' ? 'Status aktif' : 'Semua status'}
              </span>
            </div>

            <div className="tw-enter bg-surface border border-border rounded-md p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Kesepakatan Rank #1
              </span>
              <span
                className={`font-headline text-headline-lg ${
                  comparison.topAgreement ? 'text-success' : 'text-high'
                }`}
              >
                {comparison.items.length < 2
                  ? 'N/A'
                  : comparison.topAgreement
                    ? 'Sepakat'
                    : 'Berbeda'}
              </span>
              <span className="font-body text-[12px] text-on-surface-muted truncate">
                {comparison.smart.rankedRows[0]?.courseCode ?? '-'} vs{' '}
                {comparison.topsis.rankedRows[0]?.courseCode ?? '-'}
              </span>
            </div>

            <div className="tw-enter bg-surface border border-border rounded-md p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Korelasi Spearman (ρ)
              </span>
              <span className="font-mono text-display-md text-ai-violet-text tabular-nums">
                {comparison.spearmanRho !== null ? comparison.spearmanRho.toFixed(2) : '—'}
              </span>
              <span className="font-body text-[12px] text-on-surface-muted">
                {comparison.spearmanRho === null
                  ? 'Perlu variasi skor ≥2 tugas'
                  : comparison.spearmanRho >= 0.8
                    ? 'Sangat konsisten'
                    : comparison.spearmanRho >= 0.5
                      ? 'Cukup konsisten'
                      : 'Berbeda signifikan'}
              </span>
            </div>

            <div className="tw-enter bg-surface border border-border rounded-md p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-secondary">
                Rata-rata Selisih Rank
              </span>
              <span className="font-mono text-display-md text-crimson-text tabular-nums">
                {comparison.avgRankShift.toFixed(2)}
              </span>
              <span className="font-body text-[12px] text-on-surface-muted">
                |Rank SMART − TOPSIS|
              </span>
            </div>
          </section>

          {/* 4. Summary Explanation + Save Snapshot Action */}
          <section className="tw-enter bg-surface border border-ai-violet/40 rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-start gap-2.5 max-w-3xl">
              <span
                className="material-symbols-outlined text-[20px] text-ai-violet-text shrink-0 mt-0.5"
                aria-hidden="true"
              >
                insights
              </span>
              <p className="font-body text-body-sm text-on-surface">{comparison.summary}</p>
            </div>
            <button
              type="button"
              disabled={saving || scopedTasks.length === 0}
              onClick={() => void handleSaveSnapshot()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-crimson hover:bg-crimson-hover active:scale-[0.98] disabled:opacity-60 text-background font-label text-label-sm font-semibold transition-all duration-state-change shrink-0"
            >
              <span
                className={`material-symbols-outlined text-[16px] ${saving ? 'tw-spin' : ''}`}
                aria-hidden="true"
              >
                {saving ? 'progress_activity' : 'save'}
              </span>
              <span>{saving ? 'Menyimpan...' : 'Simpan Evaluasi Perbandingan'}</span>
            </button>
          </section>

          {/* 5. Side-by-side Bar Chart + Comparison Table */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
            <section className="tw-enter xl:col-span-5 bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Visualisasi Skor SMART vs TOPSIS
                </h2>
                <p className="font-body text-body-sm text-on-surface-secondary">
                  Perbandingan skala 0–100 (maksimal 10 tugas teratas).
                </p>
              </div>
              <div className="w-full h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                    barGap={4}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#222d44" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      axisLine={{ stroke: '#222d44' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<SpkChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
                    <Legend
                      wrapperStyle={{ fontSize: 12, color: '#cbd5e1', paddingTop: 8 }}
                    />
                    <Bar
                      dataKey="SMART"
                      fill="#ef4444"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive
                      animationDuration={700}
                    />
                    <Bar
                      dataKey="TOPSIS"
                      fill="#6366f1"
                      radius={[4, 4, 0, 0]}
                      isAnimationActive
                      animationDuration={850}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="tw-enter xl:col-span-7 bg-surface border border-border rounded-md overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-border flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Tabel Peringkat &amp; Pergeseran Rank
                  </h2>
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    Δ positif berarti TOPSIS menempatkan tugas lebih prioritas dibanding SMART.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-background-secondary border-b border-border">
                      <th className="px-3.5 py-2.5 font-label text-label-sm text-on-surface-secondary">
                        Tugas
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-on-surface-secondary text-right">
                        SMART
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-on-surface-secondary text-center">
                        Rank S
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-on-surface-secondary text-right">
                        TOPSIS (Cᵢ)
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-on-surface-secondary text-center">
                        Rank T
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-on-surface-secondary text-center">
                        Δ
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {comparison.items.map((item) => {
                      const accent = getAccentClasses(
                        courseColorMap.get(item.courseCode) ?? 'medium'
                      );
                      const deltaLabel =
                        item.rankDelta > 0
                          ? `+${item.rankDelta}`
                          : item.rankDelta < 0
                            ? String(item.rankDelta)
                            : '0';
                      const deltaCls =
                        item.rankDelta > 0
                          ? 'bg-ai-violet-tint text-ai-violet-text'
                          : item.rankDelta < 0
                            ? 'bg-high-tint text-high'
                            : 'bg-surface-elevated text-on-surface-muted';

                      return (
                        <tr
                          key={item.taskId}
                          onClick={() => onInspectTask(item.taskId)}
                          className="cursor-pointer hover:bg-surface-elevated/40 transition-colors duration-state-change"
                        >
                          <td className="px-3.5 py-3">
                            <span className={`font-mono text-[11px] block ${accent.text}`}>
                              {item.courseCode}
                            </span>
                            <span className="font-title text-title-sm text-on-surface">
                              {item.shortTitle}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <span className="font-mono text-mono-sm font-bold text-crimson-text tabular-nums block">
                              {item.smartScore.toFixed(2)}
                            </span>
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-sm font-label text-[10px] ${getPriorityBadgeSimple(
                                item.smartPriority
                              )}`}
                            >
                              {item.smartPriority}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-mono-sm text-on-surface tabular-nums">
                            #{item.smartRank}
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <span className="font-mono text-mono-sm font-bold text-ai-violet-text tabular-nums block">
                              {item.topsisScore.toFixed(2)}
                            </span>
                            <span className="font-mono text-[10px] text-on-surface-muted tabular-nums">
                              Cᵢ={item.topsisCloseness.toFixed(4)}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-mono-sm text-on-surface tabular-nums">
                            #{item.topsisRank}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-sm font-mono text-[11px] tabular-nums ${deltaCls}`}
                            >
                              {deltaLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* 6. Verifiable Step-by-Step Calculation Accordion */}
          <section className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="mb-1">
              <h2 className="font-headline text-headline-md text-on-surface">
                Rincian Langkah Perhitungan (Dapat Diverifikasi)
              </h2>
              <p className="font-body text-body-sm text-on-surface-secondary">
                Buka setiap tahap untuk memeriksa matriks keputusan, normalisasi, solusi ideal,
                dan jarak Euclidean.
              </p>
            </div>

            {Object.entries(STEP_LABELS).map(([key, label]) => {
              const isOpen = openStep === key;
              return (
                <div
                  key={key}
                  className="bg-background-secondary border border-border rounded-md overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenStep((prev) => (prev === key ? '' : key))}
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-elevated/40 transition-colors duration-state-change"
                  >
                    <span className="font-title text-title-sm text-on-surface">{label}</span>
                    <span
                      className={`material-symbols-outlined text-[18px] text-on-surface-muted transition-transform duration-state-change ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </button>

                  <div className="tw-accordion-grid" data-open={isOpen ? 'true' : 'false'}>
                    <div className="tw-accordion-inner">
                      <div className="px-4 pb-4 overflow-x-auto border-t border-border/60 pt-3">
                        {key === 'matrix' && (
                          <table className="w-full text-left text-[12px] font-mono">
                            <thead>
                              <tr className="text-on-surface-muted border-b border-border">
                                <th className="py-1.5 pr-3 font-sans">Tugas</th>
                                {CRITERIA_CODES.map((c) => (
                                  <th key={c} className="py-1.5 px-2 text-right">
                                    {c} ({(comparison.weightsUsed[c] * 100).toFixed(0)}%)
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {comparison.smart.rows.map((r) => (
                                <tr key={r.taskId}>
                                  <td className="py-1.5 pr-3 font-sans text-on-surface">
                                    {r.courseCode} — {r.shortTitle}
                                  </td>
                                  {CRITERIA_CODES.map((c) => (
                                    <td key={c} className="py-1.5 px-2 text-right tabular-nums">
                                      {r.rawScores[c]}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}

                        {key === 'smart' && (
                          <table className="w-full text-left text-[12px] font-mono">
                            <thead>
                              <tr className="text-on-surface-muted border-b border-border">
                                <th className="py-1.5 pr-3 font-sans">Tugas</th>
                                {CRITERIA_CODES.map((c) => (
                                  <th key={c} className="py-1.5 px-2 text-right">
                                    {c} (u / w·u)
                                  </th>
                                ))}
                                <th className="py-1.5 pl-3 text-right text-crimson-text">
                                  Skor
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {comparison.smart.rankedRows.map((r) => (
                                <tr key={r.taskId}>
                                  <td className="py-1.5 pr-3 font-sans text-on-surface">
                                    {r.courseCode} — {r.shortTitle}
                                  </td>
                                  {CRITERIA_CODES.map((c) => (
                                    <td key={c} className="py-1.5 px-2 text-right tabular-nums">
                                      {r.utilities[c].toFixed(2)} / {r.weighted[c].toFixed(4)}
                                    </td>
                                  ))}
                                  <td className="py-1.5 pl-3 text-right font-bold text-crimson-text tabular-nums">
                                    {r.smartScore.toFixed(2)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}

                        {key === 'topsisNorm' && (
                          <table className="w-full text-left text-[12px] font-mono">
                            <thead>
                              <tr className="text-on-surface-muted border-b border-border">
                                <th className="py-1.5 pr-3 font-sans">Tugas</th>
                                {CRITERIA_CODES.map((c) => (
                                  <th key={c} className="py-1.5 px-2 text-right">
                                    {c}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {comparison.topsis.rows.map((r) => (
                                <tr key={r.taskId}>
                                  <td className="py-1.5 pr-3 font-sans text-on-surface">
                                    {r.courseCode} — {r.shortTitle}
                                  </td>
                                  {CRITERIA_CODES.map((c) => (
                                    <td key={c} className="py-1.5 px-2 text-right tabular-nums">
                                      {r.normalized[c].toFixed(4)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                              <tr className="bg-surface/60 text-ai-violet-text">
                                <td className="py-1.5 pr-3 font-sans font-medium">
                                  Pembagi √(Σx²)
                                </td>
                                {CRITERIA_CODES.map((c) => (
                                  <td key={c} className="py-1.5 px-2 text-right tabular-nums">
                                    {comparison.topsis.divisors[c].toFixed(4)}
                                  </td>
                                ))}
                              </tr>
                            </tbody>
                          </table>
                        )}

                        {key === 'topsisWeighted' && (
                          <table className="w-full text-left text-[12px] font-mono">
                            <thead>
                              <tr className="text-on-surface-muted border-b border-border">
                                <th className="py-1.5 pr-3 font-sans">Tugas</th>
                                {CRITERIA_CODES.map((c) => (
                                  <th key={c} className="py-1.5 px-2 text-right">
                                    {c}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {comparison.topsis.rows.map((r) => (
                                <tr key={r.taskId}>
                                  <td className="py-1.5 pr-3 font-sans text-on-surface">
                                    {r.courseCode} — {r.shortTitle}
                                  </td>
                                  {CRITERIA_CODES.map((c) => (
                                    <td key={c} className="py-1.5 px-2 text-right tabular-nums">
                                      {r.weighted[c].toFixed(4)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                              <tr className="bg-success-tint/30 text-success">
                                <td className="py-1.5 pr-3 font-sans font-medium">
                                  Solusi Ideal Positif (A⁺)
                                </td>
                                {CRITERIA_CODES.map((c) => (
                                  <td key={c} className="py-1.5 px-2 text-right tabular-nums">
                                    {comparison.topsis.idealPositive[c].toFixed(4)}
                                  </td>
                                ))}
                              </tr>
                              <tr className="bg-critical-tint/30 text-critical">
                                <td className="py-1.5 pr-3 font-sans font-medium">
                                  Solusi Ideal Negatif (A⁻)
                                </td>
                                {CRITERIA_CODES.map((c) => (
                                  <td key={c} className="py-1.5 px-2 text-right tabular-nums">
                                    {comparison.topsis.idealNegative[c].toFixed(4)}
                                  </td>
                                ))}
                              </tr>
                            </tbody>
                          </table>
                        )}

                        {key === 'topsisDist' && (
                          <table className="w-full text-left text-[12px] font-mono">
                            <thead>
                              <tr className="text-on-surface-muted border-b border-border">
                                <th className="py-1.5 pr-3 font-sans">Tugas</th>
                                <th className="py-1.5 px-2 text-right">D⁺ (ke Ideal +)</th>
                                <th className="py-1.5 px-2 text-right">D⁻ (ke Ideal −)</th>
                                <th className="py-1.5 px-2 text-right">Cᵢ</th>
                                <th className="py-1.5 px-2 text-right text-ai-violet-text">
                                  Skor (0–100)
                                </th>
                                <th className="py-1.5 pl-2 text-center">Rank</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {comparison.topsis.rankedRows.map((r) => (
                                <tr key={r.taskId}>
                                  <td className="py-1.5 pr-3 font-sans text-on-surface">
                                    {r.courseCode} — {r.shortTitle}
                                  </td>
                                  <td className="py-1.5 px-2 text-right tabular-nums">
                                    {r.dPlus.toFixed(4)}
                                  </td>
                                  <td className="py-1.5 px-2 text-right tabular-nums">
                                    {r.dMinus.toFixed(4)}
                                  </td>
                                  <td className="py-1.5 px-2 text-right tabular-nums">
                                    {r.closeness.toFixed(4)}
                                  </td>
                                  <td className="py-1.5 px-2 text-right font-bold text-ai-violet-text tabular-nums">
                                    {r.topsisScore.toFixed(2)}
                                  </td>
                                  <td className="py-1.5 pl-2 text-center tabular-nums">
                                    #{r.rank}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        </>
      )}

      {/* 7. Comparison History (Persisted in Firestore per UID) */}
      <section className="tw-enter bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Riwayat Evaluasi SMART vs TOPSIS
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary">
              Snapshot perbandingan yang disimpan secara pribadi di akunmu.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
            {comparisons.length} evaluasi
          </span>
        </div>

        {comparisons.length === 0 ? (
          <div className="p-gutter-lg rounded-md bg-background-secondary border border-border text-center text-body-sm text-on-surface-secondary">
            Belum ada riwayat evaluasi tersimpan. Klik{' '}
            <strong className="text-on-surface">Simpan Evaluasi Perbandingan</strong> untuk
            mendokumentasikan hasil saat ini.
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {comparisons.map((record) => {
              const isOpen = expandedHistoryIds.includes(record.id);
              return (
                <article
                  key={record.id}
                  className="bg-background-secondary border border-border rounded-md p-gutter-md flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleHistory(record.id)}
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
                      <span className="px-2 py-0.5 rounded-sm bg-ai-violet-tint text-ai-violet-text font-label text-label-sm shrink-0">
                        SMART vs TOPSIS
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-muted truncate">
                        {formatDateTimeWIB(record.timestamp)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteComparison(record.id)}
                      aria-label="Hapus riwayat evaluasi"
                      className="p-1 text-on-surface-muted hover:text-critical transition-colors duration-state-change"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>

                  <p className="font-body text-body-sm text-on-surface-secondary pl-6">
                    {record.summary}
                  </p>

                  <div className="tw-accordion-grid" data-open={isOpen ? 'true' : 'false'}>
                    <div className="tw-accordion-inner">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-6 pt-2">
                        <div className="bg-surface border border-border rounded p-2.5">
                          <span className="font-label text-[11px] text-crimson-text block mb-1.5">
                            Top 5 SMART
                          </span>
                          <ol className="flex flex-col gap-1 text-[12px] font-mono">
                            {record.smartRankings.slice(0, 5).map((r) => (
                              <li key={r.taskId} className="flex items-center justify-between gap-2">
                                <span className="truncate font-sans text-on-surface">
                                  #{r.rank} {r.courseCode} — {r.title}
                                </span>
                                <span className="text-crimson-text tabular-nums shrink-0">
                                  {Number(r.score).toFixed(2)}
                                </span>
                              </li>
                            ))}
                          </ol>
                        </div>
                        <div className="bg-surface border border-border rounded p-2.5">
                          <span className="font-label text-[11px] text-ai-violet-text block mb-1.5">
                            Top 5 TOPSIS
                          </span>
                          <ol className="flex flex-col gap-1 text-[12px] font-mono">
                            {record.topsisRankings.slice(0, 5).map((r) => (
                              <li key={r.taskId} className="flex items-center justify-between gap-2">
                                <span className="truncate font-sans text-on-surface">
                                  #{r.rank} {r.courseCode} — {r.title}
                                </span>
                                <span className="text-ai-violet-text tabular-nums shrink-0">
                                  {Number(r.score).toFixed(2)}
                                </span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>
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
