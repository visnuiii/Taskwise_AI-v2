import { useEffect, useMemo, useState } from 'react';
import type { Course, PriorityLevel, SpkMethod, Task, TaskStatus } from '../types';
import {
  calculateSmartBreakdown,
  formatDateTimeWIB,
  formatDateWIB,
  getAccentClasses,
  getPriorityBadgeSimple,
  getPriorityStyles,
  getStatusBadge,
  SMART_CRITERIA,
} from '../utils/smart';
import { runTopsisEngine } from '../utils/spkEngine';
import {
  getReferenceLinkVisualMeta,
  getTaskReferenceLinks,
  sanitizeHttpUrl,
} from '../utils/simakSync';

interface TasksSmartPageProps {
  tasks: Task[];
  courses: Course[];
  viewMode: 'list' | 'loading' | 'empty';
  initialCourseFilter?: string;
  selectedTaskId: string | null;
  lastMutatedTaskId?: string | null;
  preferredMethod?: SpkMethod;
  onSelectTask: (taskId: string) => void;
  onAddTask: () => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onCycleStatus: (taskId: string) => void;
  onBreakdownWithAi: (taskId: string) => void;
  onResetViewMode: () => void;
  onClearCourseFilter: () => void;
  onOpenSpkComparison?: () => void;
}

type SortOption = 'smart' | 'topsis' | 'due' | 'created';

const PAGE_SIZE = 6;

const CRITERIA_BAR_COLORS = [
  { text: 'text-critical', bar: 'bg-critical' },
  { text: 'text-high', bar: 'bg-high' },
  { text: 'text-medium', bar: 'bg-medium' },
  { text: 'text-ai-violet-text', bar: 'bg-ai-violet' },
  { text: 'text-success', bar: 'bg-success' },
];

export function TasksSmartPage({
  tasks,
  courses,
  viewMode,
  initialCourseFilter = '',
  selectedTaskId,
  lastMutatedTaskId,
  preferredMethod = 'smart',
  onSelectTask,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onCycleStatus,
  onBreakdownWithAi,
  onResetViewMode,
  onClearCourseFilter,
  onOpenSpkComparison,
}: TasksSmartPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | TaskStatus>('');
  const [courseFilter, setCourseFilter] = useState(initialCourseFilter);
  const [priorityFilter, setPriorityFilter] = useState<'' | PriorityLevel>('');
  const [sortBy, setSortBy] = useState<SortOption>(preferredMethod === 'topsis' ? 'topsis' : 'smart');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCourseFilter(initialCourseFilter);
    setPage(1);
  }, [initialCourseFilter]);

  const courseColorMap = useMemo(
    () => new Map(courses.map((c) => [c.code, c.accentColor])),
    [courses]
  );

  const enrichedTasks = useMemo(() => {
    const topsisResult = runTopsisEngine(tasks);
    const topsisMap = new Map(topsisResult.rows.map((r) => [r.taskId, r]));
    return tasks.map((t) => {
      const calc = calculateSmartBreakdown(t.scores);
      const tRow = topsisMap.get(t.id);
      return {
        ...t,
        smartScore: calc.smartScore,
        priority: calc.priority,
        breakdown: calc.items,
        topsisScore: tRow?.topsisScore ?? 0,
        topsisCloseness: tRow?.closeness ?? 0,
      };
    });
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedTasks.filter((t) => {
      const matchQ =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.courseCode.toLowerCase().includes(q);
      const matchStatus = !statusFilter || t.status === statusFilter;
      const matchCourse = !courseFilter || t.courseCode === courseFilter;
      const matchPriority = !priorityFilter || t.priority === priorityFilter;
      return matchQ && matchStatus && matchCourse && matchPriority;
    });

    if (sortBy === 'due') {
      list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    } else if (sortBy === 'created') {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else if (sortBy === 'topsis') {
      list.sort((a, b) => b.topsisScore - a.topsisScore);
    } else {
      list.sort((a, b) => b.smartScore - a.smartScore);
    }

    return list;
  }, [enrichedTasks, search, statusFilter, courseFilter, priorityFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageTasks = filteredTasks.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const inspectedTask = useMemo(() => {
    if (selectedTaskId) {
      const found = enrichedTasks.find((t) => t.id === selectedTaskId);
      if (found) return found;
    }
    return pageTasks[0] ?? enrichedTasks[0] ?? null;
  }, [selectedTaskId, enrichedTasks, pageTasks]);

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setCourseFilter('');
    setPriorityFilter('');
    setPage(1);
    onClearCourseFilter();
    onResetViewMode();
  };

  const showLoading = viewMode === 'loading';
  const showEmpty = viewMode === 'empty' || (!showLoading && filteredTasks.length === 0);

  return (
    <>
      {/* Filter & Search Toolbar */}
      <section className="tw-enter bg-surface border border-border rounded-md p-gutter-md grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-center">
        <div className="md:col-span-4 relative flex items-center">
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul, deskripsi, atau kode MK..."
            className="w-full pl-9 pr-3 py-2 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
          />
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as '' | TaskStatus);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
          >
            <option value="">Semua Status</option>
            <option value="Belum Mulai">Belum Mulai</option>
            <option value="Dikerjakan">Dikerjakan</option>
            <option value="Selesai">Selesai</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter mata kuliah"
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
          >
            <option value="">Semua Mata Kuliah</option>
            {courses.map((c) => (
              <option key={c.id} value={c.code}>
                {c.code} {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter prioritas"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as '' | PriorityLevel);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
          >
            <option value="">Semua Prioritas</option>
            <option value="Kritis">Kritis</option>
            <option value="Tinggi">Tinggi</option>
            <option value="Sedang">Sedang</option>
            <option value="Rendah">Rendah</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Urutkan tugas"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortOption);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded bg-background-secondary border border-border text-on-surface font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
          >
            <option value="smart">Skor SMART ↓</option>
            <option value="topsis">Skor TOPSIS ↓</option>
            <option value="due">Tenggat Terdekat</option>
            <option value="created">Tanggal Dibuat</option>
          </select>
        </div>
      </section>

      {/* Workspace Grid: Table + SMART Breakdown Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Task Table (Desktop) & Cards (Mobile) */}
        <section className="xl:col-span-8 flex flex-col gap-gutter-md">
          {showLoading && (
            <div className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-3">
              <div className="h-4 w-40 rounded bg-surface-elevated tw-shimmer" />
              <div className="h-12 w-full rounded bg-background-secondary tw-shimmer" />
              <div
                className="h-12 w-full rounded bg-background-secondary tw-shimmer"
                style={{ animationDelay: '120ms' }}
              />
              <div
                className="h-12 w-full rounded bg-background-secondary tw-shimmer"
                style={{ animationDelay: '240ms' }}
              />
              <div
                className="h-12 w-full rounded bg-background-secondary tw-shimmer"
                style={{ animationDelay: '360ms' }}
              />
            </div>
          )}

          {!showLoading && showEmpty && (
            <div className="tw-enter bg-surface border border-border rounded-md p-gutter-xl text-center flex flex-col items-center gap-3">
              <span className="tw-float w-12 h-12 rounded-md bg-surface-elevated border border-border flex items-center justify-center text-on-surface-muted">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  inbox
                </span>
              </span>
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Tidak ada tugas yang cocok
                </h2>
                <p className="font-body text-body-sm text-on-surface-secondary mt-1">
                  Ubah filter pencarian atau tambahkan tugas akademik baru untuk dihitung skor
                  SMART-nya.
                </p>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-4 py-2 rounded bg-surface-elevated border border-border text-on-surface hover:bg-border font-label text-label-sm transition-colors duration-state-change"
                >
                  Reset Filter
                </button>
                <button
                  type="button"
                  onClick={onAddTask}
                  className="px-4 py-2 rounded bg-crimson hover:bg-crimson-hover text-background font-label text-label-sm font-semibold transition-colors duration-state-change"
                >
                  Tambah Tugas
                </button>
              </div>
            </div>
          )}

          {!showLoading && !showEmpty && (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block bg-surface border border-border rounded-md overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-background-secondary border-b border-border">
                        <th
                          scope="col"
                          className="px-4 py-3 font-label text-label-sm text-on-surface-secondary"
                        >
                          Tugas
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 font-label text-label-sm text-on-surface-secondary"
                        >
                          MK
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 font-label text-label-sm text-on-surface-secondary"
                        >
                          Tenggat
                        </th>
                        <th
                          scope="col"
                          aria-sort="descending"
                          className="px-4 py-3 font-label text-label-sm text-on-surface-secondary"
                        >
                          SMART
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 font-label text-label-sm text-on-surface-secondary"
                        >
                          Prioritas
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 font-label text-label-sm text-on-surface-secondary"
                        >
                          Status
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 font-label text-label-sm text-on-surface-secondary text-right"
                        >
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {pageTasks.map((task, idx) => {
                        const isSelected = inspectedTask?.id === task.id;
                        const mkColor = getAccentClasses(
                          courseColorMap.get(task.courseCode) ?? 'medium'
                        );
                        const scoreColor =
                          task.status === 'Selesai'
                            ? 'text-success'
                            : task.priority === 'Kritis'
                              ? 'text-crimson-text'
                              : task.priority === 'Tinggi'
                                ? 'text-high'
                                : task.priority === 'Sedang'
                                  ? 'text-medium'
                                  : 'text-low';

                        return (
                          <tr
                            key={task.id}
                            onClick={() => onSelectTask(task.id)}
                            className={`tw-row-enter group cursor-pointer transition-all duration-state-change ${
                              lastMutatedTaskId === task.id ? 'tw-row-flash' : ''
                            } ${
                              isSelected
                                ? 'bg-surface-elevated/50'
                                : 'hover:bg-surface-elevated/40'
                            }`}
                            style={{ animationDelay: `${40 + idx * 45}ms` }}
                          >
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-title text-title-sm text-on-surface truncate">
                                  {task.shortTitle ?? task.title}
                                </span>
                                {task.source === 'simak' && (
                                  <span className="px-1.5 py-0.5 rounded-sm bg-ai-violet-tint border border-ai-violet/30 font-mono text-[10px] text-ai-violet-text shrink-0">
                                    SIMAK
                                  </span>
                                )}
                                {(() => {
                                  const linkCount = getTaskReferenceLinks(task).length;
                                  if (linkCount === 0) return null;
                                  return (
                                    <span
                                      title={`${linkCount} link referensi`}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm bg-background-secondary border border-border font-mono text-[10px] text-on-surface-secondary shrink-0"
                                    >
                                      <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                                        link
                                      </span>
                                      {linkCount}
                                    </span>
                                  );
                                })()}
                              </div>
                            </td>
                            <td
                              className={`px-4 py-3.5 font-mono text-mono-sm whitespace-nowrap ${mkColor.text}`}
                            >
                              {task.courseCode}
                            </td>
                            <td className="px-4 py-3.5 font-body text-body-sm text-on-surface-secondary whitespace-nowrap">
                              {formatDateWIB(task.dueDate)}
                            </td>
                            <td
                              className={`px-4 py-3.5 font-mono text-mono-sm font-bold tabular-nums ${scoreColor}`}
                            >
                              {task.smartScore.toFixed(2)}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${getPriorityBadgeSimple(
                                  task.priority
                                )}`}
                              >
                                {task.priority}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onCycleStatus(task.id);
                                }}
                                title="Klik untuk mengubah status"
                                className={`px-2 py-0.5 rounded-sm font-label text-label-sm hover:opacity-85 transition-opacity ${getStatusBadge(
                                  task.status
                                )}`}
                              >
                                {task.status}
                              </button>
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap opacity-70 group-hover:opacity-100 transition-opacity duration-state-change">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onEditTask(task);
                                }}
                                aria-label="Edit tugas"
                                className="p-1 text-on-surface-secondary hover:text-on-surface"
                              >
                                <span className="material-symbols-outlined text-[18px]">
                                  edit
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteTask(task.id);
                                }}
                                aria-label="Hapus tugas"
                                className="p-1 text-on-surface-secondary hover:text-critical"
                              >
                                <span className="material-symbols-outlined text-[18px]">
                                  delete
                                </span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Compact Task Cards */}
              <div className="md:hidden flex flex-col gap-gutter-sm">
                {pageTasks.map((task, idx) => {
                  const isSelected = inspectedTask?.id === task.id;
                  const mkColor = getAccentClasses(
                    courseColorMap.get(task.courseCode) ?? 'medium'
                  );
                  const pStyles = getPriorityStyles(task.priority);

                  return (
                    <article
                      key={task.id}
                      onClick={() => onSelectTask(task.id)}
                      className={`tw-enter cursor-pointer bg-surface border rounded-md p-gutter-md flex flex-col gap-gutter-sm ${
                        isSelected ? 'border-crimson/50 bg-surface-elevated' : 'border-border'
                      }`}
                      style={{ animationDelay: `${idx * 45}ms` }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`font-mono text-mono-sm ${mkColor.text}`}>
                              {task.courseCode}
                            </span>
                            {task.source === 'simak' && (
                              <span className="px-1.5 py-0.5 rounded-sm bg-ai-violet-tint border border-ai-violet/30 font-mono text-[10px] text-ai-violet-text">
                                SIMAK
                              </span>
                            )}
                            {(() => {
                              const linkCount = getTaskReferenceLinks(task).length;
                              if (linkCount === 0) return null;
                              return (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm bg-background-secondary border border-border font-mono text-[10px] text-on-surface-secondary">
                                  <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                                    link
                                  </span>
                                  {linkCount}
                                </span>
                              );
                            })()}
                          </div>
                          <h3 className="font-title text-title-sm text-on-surface">
                            {task.shortTitle ?? task.title}
                          </h3>
                        </div>
                        <span className={`font-mono text-mono-lg tabular-nums ${pStyles.text}`}>
                          {task.smartScore.toFixed(1)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-label-sm">
                        <span className="text-on-surface-secondary">
                          {formatDateWIB(task.dueDate)}
                        </span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-sm ${getPriorityBadgeSimple(
                              task.priority
                            )}`}
                          >
                            {task.priority}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCycleStatus(task.id);
                            }}
                            className={`px-2 py-0.5 rounded-sm ${getStatusBadge(task.status)}`}
                          >
                            {task.status}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm px-1">
                <span className="font-body text-body-sm text-on-surface-secondary">
                  Menampilkan {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredTasks.length)} dari{' '}
                  {filteredTasks.length} tugas
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded bg-surface border border-border text-on-surface hover:bg-surface-elevated disabled:text-on-surface-muted disabled:opacity-50 font-label text-label-sm transition-colors duration-state-change"
                  >
                    Sebelumnya
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      className={`px-3 py-1.5 rounded font-mono text-mono-sm transition-colors duration-state-change ${
                        safePage === num
                          ? 'bg-crimson text-background font-bold'
                          : 'bg-surface border border-border text-on-surface hover:bg-surface-elevated'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 rounded bg-surface border border-border text-on-surface hover:bg-surface-elevated disabled:text-on-surface-muted disabled:opacity-50 font-label text-label-sm transition-colors duration-state-change"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right Inspector: Full SMART Criteria Breakdown (Imported from visnuiii/Taskwise-AI_) */}
        <aside
          className="tw-enter xl:col-span-4 bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          style={{ animationDelay: '100ms' }}
        >
          {inspectedTask ? (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-border pb-gutter-md">
                <div className="min-w-0">
                  <span
                    className={`font-mono text-mono-sm ${
                      getAccentClasses(courseColorMap.get(inspectedTask.courseCode) ?? 'medium')
                        .text
                    }`}
                  >
                    {inspectedTask.courseCode} • Inspeksi SMART
                  </span>
                  <h2 className="font-title text-title-sm text-on-surface mt-0.5">
                    {inspectedTask.title}
                  </h2>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={`font-mono text-mono-lg tabular-nums block ${
                      getPriorityStyles(inspectedTask.priority).text
                    }`}
                  >
                    {inspectedTask.smartScore.toFixed(2)}
                  </span>
                  <span
                    className={`font-label text-label-sm ${
                      getPriorityStyles(inspectedTask.priority).text
                    }`}
                  >
                    Prioritas {inspectedTask.priority}
                  </span>
                </div>
              </div>

              {inspectedTask.description && (
                <p className="font-body text-body-sm text-on-surface-secondary">
                  {inspectedTask.description}
                </p>
              )}

              {/* Metadata Summary Strip */}
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="bg-background-secondary border border-border rounded p-2">
                  <span className="text-on-surface-muted block">Tenggat (WIB)</span>
                  <span className="font-mono text-on-surface">
                    {formatDateTimeWIB(inspectedTask.dueDate)}
                  </span>
                </div>
                <div className="bg-background-secondary border border-border rounded p-2">
                  <span className="text-on-surface-muted block">Tipe &amp; Beban</span>
                  <span className="font-mono text-on-surface">
                    {inspectedTask.isTeamTask ? 'Tim' : 'Mandiri'} •{' '}
                    {inspectedTask.estimatedHours ?? '-'}j •{' '}
                    {inspectedTask.gradeWeightPercent ?? '-'}%
                  </span>
                </div>
              </div>

              {(() => {
                const refLinks = getTaskReferenceLinks(inspectedTask);
                if (refLinks.length === 0) return null;
                return (
                  <div className="bg-background-secondary border border-border rounded p-3 flex flex-col gap-2 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-on-surface inline-flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-medium" aria-hidden="true">
                          bookmarks
                        </span>
                        Link Referensi
                      </span>
                      <span className="font-mono text-[11px] text-on-surface-muted tabular-nums">
                        {refLinks.length} tautan
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {refLinks.map((lnk, idx) => {
                        const visual = getReferenceLinkVisualMeta(lnk);
                        return (
                          <a
                            key={`${lnk.url}-${idx}`}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-surface border border-border hover:border-medium/50 transition-colors duration-state-change"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`material-symbols-outlined text-[17px] shrink-0 ${visual.accentClass}`}
                                aria-hidden="true"
                              >
                                {visual.icon}
                              </span>
                              <div className="min-w-0">
                                <span className="font-label text-[12px] text-on-surface block break-words">
                                  {lnk.label}
                                </span>
                                <span className="font-mono text-[10px] text-on-surface-muted block truncate">
                                  {visual.typeLabel}
                                </span>
                              </div>
                            </div>
                            <span
                              className="material-symbols-outlined text-[15px] text-on-surface-muted group-hover:text-medium shrink-0 transition-colors duration-state-change"
                              aria-hidden="true"
                            >
                              open_in_new
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {inspectedTask.source === 'simak' && inspectedTask.externalMeta && (
                <div className="bg-background-secondary border border-ai-violet/30 rounded p-3 flex flex-col gap-2 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-ai-violet-text inline-flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        assignment_turned_in
                      </span>
                      Pengumpulan Mahasiswa
                    </span>
                    {inspectedTask.externalMeta.pertemuan && (
                      <span className="font-mono text-[11px] text-on-surface-muted">
                        Pertemuan {inspectedTask.externalMeta.pertemuan}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-on-surface-secondary">
                      Status:{' '}
                      <strong
                        className={
                          inspectedTask.externalMeta.submissionStatus === 'Sudah Dikumpulkan'
                            ? 'text-success'
                            : inspectedTask.externalMeta.submissionStatus === 'Terlambat'
                              ? 'text-critical'
                              : 'text-high'
                        }
                      >
                        {inspectedTask.externalMeta.submissionStatus ?? '-'}
                      </strong>
                    </span>
                    {inspectedTask.externalMeta.grade !== null &&
                      inspectedTask.externalMeta.grade !== undefined && (
                        <span className="px-2 py-0.5 rounded-sm bg-success/15 border border-success/30 font-mono text-[11px] text-success">
                          Nilai: {inspectedTask.externalMeta.grade}
                        </span>
                      )}
                  </div>
                  {inspectedTask.externalMeta.submissionNote && (
                    <p className="text-on-surface-secondary font-body text-[11px]">
                      Catatan: {inspectedTask.externalMeta.submissionNote}
                    </p>
                  )}
                  {sanitizeHttpUrl(inspectedTask.externalMeta.submissionUrl) ? (
                    <a
                      href={sanitizeHttpUrl(inspectedTask.externalMeta.submissionUrl) ?? '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-between gap-2 px-2.5 py-2 rounded bg-surface border border-ai-violet/30 hover:border-ai-violet/60 text-ai-violet-text transition-colors duration-state-change"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span className="material-symbols-outlined text-[16px] shrink-0" aria-hidden="true">
                          upload_file
                        </span>
                        <span className="font-label text-[12px] truncate">
                          Link Jawaban Mahasiswa
                        </span>
                      </span>
                      <span className="material-symbols-outlined text-[15px] shrink-0" aria-hidden="true">
                        open_in_new
                      </span>
                    </a>
                  ) : (
                    <p className="font-body text-[11px] text-on-surface-muted">
                      Belum ada link jawaban pengumpulan mahasiswa.
                    </p>
                  )}
                </div>
              )}

              {/* Smooth Task Progress Bar */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-on-surface-muted">Progres Pengerjaan</span>
                  <span className="text-success tabular-nums">{inspectedTask.progress}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-background-secondary overflow-hidden">
                  <div
                    className="h-full rounded-full bg-success transition-all duration-500 ease-out"
                    style={{ width: `${inspectedTask.progress}%` }}
                  />
                </div>
              </div>

              {/* TOPSIS Cross-Check Badge */}
              <div className="bg-ai-violet-tint/40 border border-ai-violet/30 rounded p-2.5 flex items-center justify-between gap-2 text-[12px]">
                <div className="flex flex-col">
                  <span className="font-label text-ai-violet-text">Pembanding TOPSIS</span>
                  <span className="font-mono text-[11px] text-on-surface-muted tabular-nums">
                    Cᵢ = {inspectedTask.topsisCloseness.toFixed(4)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-mono-sm font-bold text-ai-violet-text tabular-nums">
                    {inspectedTask.topsisScore.toFixed(2)}
                  </span>
                  {onOpenSpkComparison && (
                    <button
                      type="button"
                      onClick={onOpenSpkComparison}
                      className="px-2 py-1 rounded-sm bg-surface border border-ai-violet/40 text-ai-violet-text hover:bg-ai-violet/20 font-label text-[11px] transition-colors duration-state-change"
                    >
                      Bandingkan
                    </button>
                  )}
                </div>
              </div>

              <div key={inspectedTask.id} className="flex flex-col gap-3">
                {SMART_CRITERIA.map((criterion, idx) => {
                  const calc = inspectedTask.breakdown[idx];
                  const color = CRITERIA_BAR_COLORS[idx];
                  const scaleLabel =
                    criterion.scales.find((s) => s.score === calc.rawValue)?.label ?? '';
                  const barWidth = Math.round(calc.utilityValue * 100);

                  return (
                    <div key={criterion.code} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2 text-label-sm">
                        <span className="text-on-surface truncate">
                          {criterion.code}: {criterion.name} (
                          {Math.round(criterion.weight * 100)}%)
                        </span>
                        <span className={`font-mono tabular-nums shrink-0 ${color.text}`}>
                          {calc.rawValue} / 5
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-background-secondary overflow-hidden">
                        <div
                          className={`tw-bar-x h-full rounded-full ${color.bar}`}
                          style={{
                            width: `${barWidth}%`,
                            animationDelay: `${80 + idx * 60}ms`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-on-surface-muted font-mono">
                        <span>{scaleLabel}</span>
                        <span>
                          u={calc.utilityValue.toFixed(2)} • +
                          {(calc.weightedValue * 100).toFixed(1)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-gutter-sm border-t border-border flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => onBreakdownWithAi(inspectedTask.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-ai-violet-tint border border-ai-violet/40 text-ai-violet-text hover:bg-ai-violet/20 font-label text-label-sm transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    auto_awesome
                  </span>
                  <span>Breakdown AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEditTask(inspectedTask)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-surface-elevated border border-border text-on-surface hover:bg-border font-label text-label-sm transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    tune
                  </span>
                  <span>Ubah Nilai</span>
                </button>
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-body-sm text-on-surface-secondary">
              Pilih sebuah tugas untuk melihat rincian kriteria SMART.
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
