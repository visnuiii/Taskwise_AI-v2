import type { Course, PriorityLevel, PrioritySnapshot, Task } from '../types';
import {
  calculateSmartScore,
  formatWibClock,
  formatWibDayMonth,
  formatWibShortWeekday,
  getPriorityLevel,
  getWibDateKey,
  isTaskDueSoon,
  isTaskOverdue,
} from './smart';

export interface ActivityDatum {
  key: string;
  label: string;
  fullLabel: string;
  isCurrent: boolean;
  dibuat: number;
  selesai: number;
  jamSelesai: number;
}

export interface DonutDatum {
  name: string;
  value: number;
  color: string;
  pct: number;
}

export interface TrendDatum {
  label: string;
  fullLabel: string;
  dibuatKumulatif: number;
  selesaiKumulatif: number;
  aktif: number;
}

export interface ScoreHistoryDatum {
  label: string;
  fullLabel: string;
  rataRataSkor: number;
  tugasAktif: number;
  tugasKritis: number;
  reason: string;
}

export interface CourseWorkloadDatum {
  code: string;
  name: string;
  hexColor: string;
  aktif: number;
  selesai: number;
  jamAktif: number;
  avgSmart: number;
}

export interface DashboardInsightItem {
  id: string;
  icon: string;
  tone: 'critical' | 'high' | 'success' | 'medium' | 'violet';
  title: string;
  detail: string;
}

function addWibDays(base: Date, days: number): Date {
  const d = new Date(base.getTime() + days * 86_400_000);
  return d;
}

/**
 * Counts how many completed tasks lack a valid `completedAt` timestamp.
 * We strictly avoid fabricating dates for these tasks.
 */
export function countCompletedWithoutTimestamp(tasks: Task[]): number {
  return tasks.filter(
    (t) =>
      t.status === 'Selesai' &&
      (!t.completedAt || Number.isNaN(new Date(t.completedAt).getTime()))
  ).length;
}

/**
 * Builds last-7-days activity strictly from actual `createdAt` and `completedAt`
 * timestamps in Asia/Jakarta (WIB).
 */
export function buildWeeklyActivity(tasks: Task[]): ActivityDatum[] {
  const now = new Date();
  const todayKey = getWibDateKey(now.toISOString());

  const buckets: ActivityDatum[] = [];
  const indexByKey = new Map<string, number>();

  for (let offset = -6; offset <= 0; offset += 1) {
    const dayDate = addWibDays(now, offset);
    const key = getWibDateKey(dayDate.toISOString()) ?? `day-${offset}`;
    indexByKey.set(key, buckets.length);
    buckets.push({
      key,
      label: formatWibShortWeekday(dayDate),
      fullLabel: formatWibDayMonth(dayDate),
      isCurrent: key === todayKey,
      dibuat: 0,
      selesai: 0,
      jamSelesai: 0,
    });
  }

  for (const task of tasks) {
    const createdKey = getWibDateKey(task.createdAt);
    if (createdKey && indexByKey.has(createdKey)) {
      buckets[indexByKey.get(createdKey)!].dibuat += 1;
    }

    if (task.status === 'Selesai' && task.completedAt) {
      const doneKey = getWibDateKey(task.completedAt);
      if (doneKey && indexByKey.has(doneKey)) {
        const b = buckets[indexByKey.get(doneKey)!];
        b.selesai += 1;
        b.jamSelesai += Math.max(0, Number(task.estimatedHours ?? 0));
      }
    }
  }

  return buckets;
}

/**
 * Builds last-4-weeks (28 days) rolling activity strictly from actual timestamps in WIB.
 */
export function buildMonthlyActivity(tasks: Task[]): ActivityDatum[] {
  const now = new Date();
  const buckets: Array<ActivityDatum & { startKey: string; endKey: string }> = [];

  for (let w = 3; w >= 0; w -= 1) {
    const endDate = addWibDays(now, -w * 7);
    const startDate = addWibDays(endDate, -6);
    const startKey = getWibDateKey(startDate.toISOString()) ?? '';
    const endKey = getWibDateKey(endDate.toISOString()) ?? '';
    buckets.push({
      key: `w-${w}`,
      label: w === 0 ? 'Pekan Ini' : `M-${w}`,
      fullLabel: `${formatWibDayMonth(startDate)} – ${formatWibDayMonth(endDate)}`,
      isCurrent: w === 0,
      startKey,
      endKey,
      dibuat: 0,
      selesai: 0,
      jamSelesai: 0,
    });
  }

  for (const task of tasks) {
    const createdKey = getWibDateKey(task.createdAt);
    if (createdKey) {
      for (const b of buckets) {
        if (createdKey >= b.startKey && createdKey <= b.endKey) {
          b.dibuat += 1;
          break;
        }
      }
    }

    if (task.status === 'Selesai' && task.completedAt) {
      const doneKey = getWibDateKey(task.completedAt);
      if (doneKey) {
        for (const b of buckets) {
          if (doneKey >= b.startKey && doneKey <= b.endKey) {
            b.selesai += 1;
            b.jamSelesai += Math.max(0, Number(task.estimatedHours ?? 0));
            break;
          }
        }
      }
    }
  }

  return buckets.map(({ startKey: _s, endKey: _e, ...rest }) => rest);
}

/**
 * Cumulative created vs completed vs active trend strictly from real task timestamps.
 */
export function buildCompletionTrend(tasks: Task[]): TrendDatum[] {
  const createdByDay = new Map<string, number>();
  const completedByDay = new Map<string, number>();
  const dayKeys = new Set<string>();

  for (const task of tasks) {
    const cKey = getWibDateKey(task.createdAt);
    if (cKey) {
      dayKeys.add(cKey);
      createdByDay.set(cKey, (createdByDay.get(cKey) ?? 0) + 1);
    }
    if (task.status === 'Selesai' && task.completedAt) {
      const dKey = getWibDateKey(task.completedAt);
      if (dKey) {
        dayKeys.add(dKey);
        completedByDay.set(dKey, (completedByDay.get(dKey) ?? 0) + 1);
      }
    }
  }

  const todayKey = getWibDateKey(new Date().toISOString());
  if (todayKey) dayKeys.add(todayKey);

  const sortedKeys = Array.from(dayKeys).sort();
  let cumCreated = 0;
  let cumCompleted = 0;

  return sortedKeys.map((key) => {
    cumCreated += createdByDay.get(key) ?? 0;
    cumCompleted += completedByDay.get(key) ?? 0;
    const isoNoon = `${key}T12:00:00+07:00`;
    return {
      label: formatWibDayMonth(isoNoon),
      fullLabel: key === todayKey ? `Hari ini (${formatWibDayMonth(isoNoon)})` : formatWibDayMonth(isoNoon),
      dibuatKumulatif: cumCreated,
      selesaiKumulatif: cumCompleted,
      aktif: Math.max(0, cumCreated - cumCompleted),
    };
  });
}

export function buildStatusDistribution(tasks: Task[]): DonutDatum[] {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'Selesai').length;
  const active = tasks.filter((t) => t.status === 'Dikerjakan').length;
  const pending = tasks.filter((t) => t.status === 'Belum Mulai').length;

  const make = (name: string, value: number, color: string): DonutDatum => ({
    name,
    value,
    color,
    pct: total > 0 ? Math.round((value / total) * 100) : 0,
  });

  return [
    make('Selesai', done, '#10B981'),
    make('Dikerjakan', active, '#38BDF8'),
    make('Belum Mulai', pending, '#64748B'),
  ];
}

export function buildPriorityDistribution(tasks: Task[]): DonutDatum[] {
  const total = tasks.length;
  const counts: Record<PriorityLevel, number> = {
    Kritis: 0,
    Tinggi: 0,
    Sedang: 0,
    Rendah: 0,
  };
  for (const t of tasks) {
    counts[getPriorityLevel(calculateSmartScore(t.scores))] += 1;
  }

  const make = (name: PriorityLevel, color: string): DonutDatum => ({
    name,
    value: counts[name],
    color,
    pct: total > 0 ? Math.round((counts[name] / total) * 100) : 0,
  });

  return [
    make('Kritis', '#F43F5E'),
    make('Tinggi', '#F59E0B'),
    make('Sedang', '#38BDF8'),
    make('Rendah', '#94A3B8'),
  ];
}

export function buildCourseWorkload(
  tasks: Task[],
  courses: Course[]
): CourseWorkloadDatum[] {
  return courses
    .map((course) => {
      const courseTasks = tasks.filter((t) => t.courseCode === course.code);
      const activeTasks = courseTasks.filter((t) => t.status !== 'Selesai');
      const doneTasks = courseTasks.filter((t) => t.status === 'Selesai');
      const jamAktif = activeTasks.reduce(
        (sum, t) => sum + Math.max(0, Number(t.estimatedHours ?? 0)),
        0
      );
      const avgSmart =
        activeTasks.length > 0
          ? Math.round(
              (activeTasks.reduce(
                (sum, t) => sum + calculateSmartScore(t.scores),
                0
              ) /
                activeTasks.length) *
                100
            ) / 100
          : 0;

      return {
        code: course.code,
        name: course.name,
        hexColor: course.hexColor || '#38BDF8',
        aktif: activeTasks.length,
        selesai: doneTasks.length,
        jamAktif: Math.round(jamAktif * 10) / 10,
        avgSmart,
      };
    })
    .sort((a, b) => b.jamAktif - a.jamAktif || b.aktif - a.aktif);
}

/**
 * Builds Priority Score history strictly from real recorded snapshots.
 * If no snapshots exist yet, returns a single real-time baseline point.
 */
export function buildScoreHistorySeries(
  tasks: Task[],
  snapshots: PrioritySnapshot[]
): ScoreHistoryDatum[] {
  if (snapshots.length > 0) {
    return snapshots.slice(-14).map((snap) => ({
      label: formatWibClock(snap.timestamp) || formatWibDayMonth(snap.timestamp),
      fullLabel: `${formatWibDayMonth(snap.timestamp)}, ${formatWibClock(snap.timestamp)}`,
      rataRataSkor: snap.avgScore,
      tugasAktif: snap.activeCount,
      tugasKritis: snap.criticalCount,
      reason: snap.reason,
    }));
  }

  const activeTasks = tasks.filter((t) => t.status !== 'Selesai');
  const avgScore =
    activeTasks.length > 0
      ? Math.round(
          (activeTasks.reduce((sum, t) => sum + calculateSmartScore(t.scores), 0) /
            activeTasks.length) *
            100
        ) / 100
      : 0;
  const criticalCount = activeTasks.filter(
    (t) => getPriorityLevel(calculateSmartScore(t.scores)) === 'Kritis'
  ).length;
  const nowIso = new Date().toISOString();

  return [
    {
      label: 'Saat ini',
      fullLabel: `Baseline saat ini (${formatWibDayMonth(nowIso)})`,
      rataRataSkor: avgScore,
      tugasAktif: activeTasks.length,
      tugasKritis: criticalCount,
      reason: 'Baseline aktual dari tugas aktif saat ini',
    },
  ];
}

export function createSnapshotFromTasks(
  tasks: Task[],
  timestampIso: string,
  reason: string
): PrioritySnapshot {
  const activeTasks = tasks.filter((t) => t.status !== 'Selesai');
  const completedCount = tasks.filter((t) => t.status === 'Selesai').length;
  const avgScore =
    activeTasks.length > 0
      ? Math.round(
          (activeTasks.reduce((sum, t) => sum + calculateSmartScore(t.scores), 0) /
            activeTasks.length) *
            100
        ) / 100
      : 0;
  const criticalCount = activeTasks.filter(
    (t) => getPriorityLevel(calculateSmartScore(t.scores)) === 'Kritis'
  ).length;

  return {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: timestampIso,
    avgScore,
    activeCount: activeTasks.length,
    completedCount,
    criticalCount,
    reason,
  };
}

export function buildDashboardInsights(
  tasks: Task[],
  courses: Course[]
): DashboardInsightItem[] {
  const insights: DashboardInsightItem[] = [];
  const activeTasks = tasks.filter((t) => t.status !== 'Selesai');
  const completedTasks = tasks.filter((t) => t.status === 'Selesai');
  const overdueCount = tasks.filter((t) => isTaskOverdue(t)).length;
  const dueSoonCount = tasks.filter((t) => isTaskDueSoon(t)).length;

  const totalActiveHours = activeTasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.estimatedHours ?? 0)),
    0
  );
  const workload = buildCourseWorkload(tasks, courses);
  const heaviest = workload[0];

  if (overdueCount > 0) {
    insights.push({
      id: 'ins-overdue',
      icon: 'warning',
      tone: 'critical',
      title: `${overdueCount} tugas telah melewati tenggat WIB`,
      detail: 'Tinjau ulang prioritas atau selesaikan segera agar tidak menghambat progres semester.',
    });
  } else if (dueSoonCount > 0) {
    const soonHours = tasks
      .filter((t) => isTaskDueSoon(t))
      .reduce((sum, t) => sum + Math.max(0, Number(t.estimatedHours ?? 0)), 0);
    insights.push({
      id: 'ins-duesoon',
      icon: 'schedule',
      tone: 'high',
      title: `${dueSoonCount} tugas jatuh tempo ≤ 72 jam`,
      detail: `Estimasi total fokus ${Math.round(soonHours * 10) / 10} jam untuk mengamankan tenggat terdekat.`,
    });
  } else {
    insights.push({
      id: 'ins-safe',
      icon: 'verified',
      tone: 'success',
      title: 'Tidak ada tenggat mendesak 72 jam',
      detail: 'Gunakan momentum ini untuk mencicil tugas berestimasi jam besar atau proyek tim.',
    });
  }

  if (heaviest && heaviest.aktif > 0) {
    insights.push({
      id: 'ins-heaviest',
      icon: 'menu_book',
      tone: 'violet',
      title: `Beban tertinggi di ${heaviest.code}`,
      detail: `${heaviest.aktif} tugas aktif (${heaviest.jamAktif} jam) dengan rata-rata skor SMART ${heaviest.avgSmart.toFixed(1)}.`,
    });
  }

  const teamActive = activeTasks.filter((t) => t.isTeamTask).length;
  const doneHours = completedTasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.estimatedHours ?? 0)),
    0
  );

  if (teamActive > 0) {
    insights.push({
      id: 'ins-team',
      icon: 'groups',
      tone: 'medium',
      title: `${teamActive} tugas tim dari ${activeTasks.length} tugas aktif`,
      detail: `Total ${Math.round(totalActiveHours * 10) / 10} jam tersisa • ${Math.round(doneHours * 10) / 10} jam estimasi telah tuntas.`,
    });
  } else {
    insights.push({
      id: 'ins-hours',
      icon: 'timer',
      tone: 'success',
      title: `${Math.round(doneHours * 10) / 10} jam estimasi telah selesai`,
      detail: `Sisa beban aktif saat ini ${Math.round(totalActiveHours * 10) / 10} jam dari ${activeTasks.length} tugas.`,
    });
  }

  return insights.slice(0, 3);
}
