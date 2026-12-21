import { useMemo, useState } from 'react';
import type { Course, Task } from '../types';
import {
  calculateSmartScore,
  getAccentClasses,
  getPriorityBadgeSimple,
  getPriorityLevel,
} from '../utils/smart';

interface CoursesPageProps {
  courses: Course[];
  tasks: Task[];
  onEditCourse: (course: Course) => void;
  onDeleteCourse: (courseId: string) => void;
  onViewCourseTasks: (courseCode: string) => void;
}

export function CoursesPage({
  courses,
  tasks,
  onEditCourse,
  onDeleteCourse,
  onViewCourseTasks,
}: CoursesPageProps) {
  const [search, setSearch] = useState('');

  const summary = useMemo(() => {
    const totalSks = courses.reduce((sum, c) => sum + c.sks, 0);
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'Selesai').length;
    const avgCompletion =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    return { totalSks, avgCompletion };
  }, [courses, tasks]);

  const enrichedCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses
      .filter((c) => {
        if (!q) return true;
        return (
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.lecturer.toLowerCase().includes(q)
        );
      })
      .map((course) => {
        const courseTasks = tasks.filter((t) => t.courseCode === course.code);
        const done = courseTasks.filter((t) => t.status === 'Selesai').length;
        const pct =
          courseTasks.length > 0 ? Math.round((done / courseTasks.length) * 100) : 0;

        const activeTasks = courseTasks.filter((t) => t.status !== 'Selesai');
        const criticalCount = activeTasks.filter(
          (t) => getPriorityLevel(calculateSmartScore(t.scores)) === 'Kritis'
        ).length;
        const highCount = activeTasks.filter(
          (t) => getPriorityLevel(calculateSmartScore(t.scores)) === 'Tinggi'
        ).length;
        const mediumCount = activeTasks.filter(
          (t) => getPriorityLevel(calculateSmartScore(t.scores)) === 'Sedang'
        ).length;

        let statusBadge = { label: 'Baru', cls: 'bg-low-tint text-on-surface-secondary' };
        if (courseTasks.length > 0 && done === courseTasks.length) {
          statusBadge = { label: 'Tuntas', cls: 'bg-success-tint text-success' };
        } else if (criticalCount > 0) {
          statusBadge = {
            label: `${criticalCount} Kritis`,
            cls: getPriorityBadgeSimple('Kritis'),
          };
        } else if (highCount > 0) {
          statusBadge = {
            label: `${highCount} Tinggi`,
            cls: getPriorityBadgeSimple('Tinggi'),
          };
        } else if (mediumCount > 0) {
          statusBadge = {
            label: `${mediumCount} Sedang`,
            cls: getPriorityBadgeSimple('Sedang'),
          };
        } else if (activeTasks.length > 0) {
          statusBadge = {
            label: `${activeTasks.length} Rendah`,
            cls: getPriorityBadgeSimple('Rendah'),
          };
        }

        return {
          ...course,
          totalTasks: courseTasks.length,
          completedTasks: done,
          completionPct: pct,
          statusBadge,
        };
      });
  }, [courses, tasks, search]);

  return (
    <>
      {/* Summary Strip */}
      <div className="tw-enter flex flex-wrap items-center justify-between gap-gutter-sm bg-surface border border-border rounded-md px-gutter-lg py-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-lg">
          <div>
            <span className="font-label text-label-sm text-on-surface-secondary block">
              Total Mata Kuliah
            </span>
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {enrichedCourses.length} Aktif
            </span>
          </div>
          <div className="h-8 w-px bg-border hidden sm:block" />
          <div>
            <span className="font-label text-label-sm text-on-surface-secondary block">
              Total SKS Semester 5
            </span>
            <span className="font-mono text-mono-lg text-on-surface tabular-nums">
              {summary.totalSks} SKS
            </span>
          </div>
          <div className="h-8 w-px bg-border hidden sm:block" />
          <div>
            <span className="font-label text-label-sm text-on-surface-secondary block">
              Rata-rata Penyelesaian
            </span>
            <span className="font-mono text-mono-lg text-success tabular-nums">
              {summary.avgCompletion}%
            </span>
          </div>
        </div>

        <div className="relative flex items-center w-full sm:w-64">
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-muted absolute left-3 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari mata kuliah atau dosen..."
            className="w-full pl-9 pr-3 py-2 rounded bg-background-secondary border border-border text-on-surface placeholder-on-surface-muted font-body text-body-sm focus:border-crimson focus-visible:ring-2 focus-visible:ring-crimson focus:outline-none transition-colors duration-state-change"
          />
        </div>
      </div>

      {/* Empty State */}
      {enrichedCourses.length === 0 ? (
        <div className="tw-enter bg-surface border border-border rounded-md p-gutter-xl text-center flex flex-col items-center gap-3">
          <span className="w-12 h-12 rounded-md bg-surface-elevated border border-border flex items-center justify-center text-on-surface-muted">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              menu_book
            </span>
          </span>
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              Mata kuliah tidak ditemukan
            </h2>
            <p className="font-body text-body-sm text-on-surface-secondary mt-1">
              Coba kata kunci lain atau tambahkan mata kuliah baru.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="px-4 py-2 rounded bg-surface-elevated border border-border text-on-surface hover:bg-border font-label text-label-sm transition-colors duration-state-change"
          >
            Reset Pencarian
          </button>
        </div>
      ) : (
        /* Course Cards Grid */
        <section
          aria-label="Daftar mata kuliah"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md"
        >
          {enrichedCourses.map((course, idx) => {
            const accent = getAccentClasses(course.accentColor);
            const isComplete = course.totalTasks > 0 && course.completionPct === 100;

            return (
              <article
                key={course.id}
                className={`tw-enter bg-surface border border-border ${accent.hoverBorder} hover:-translate-y-0.5 rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md transition-all duration-state-change`}
                style={{ animationDelay: `${40 + idx * 45}ms` }}
              >
                <header className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${accent.dot}`}
                        aria-hidden="true"
                      />
                      <span className={`font-mono text-mono-sm ${accent.text}`}>
                        {course.code} • {course.sks} SKS
                      </span>
                    </div>
                    <h2 className="font-title text-title-sm text-on-surface">
                      {course.name}
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-secondary truncate">
                      {course.lecturer}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditCourse(course)}
                      aria-label="Edit mata kuliah"
                      className="p-1.5 rounded text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface transition-colors duration-state-change"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCourse(course.id)}
                      aria-label="Hapus mata kuliah"
                      className="p-1.5 rounded text-on-surface-muted hover:bg-critical-tint hover:text-critical transition-colors duration-state-change"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                </header>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-on-surface-secondary">
                      {course.totalTasks === 0
                        ? '0 Tugas'
                        : `${course.totalTasks} Tugas (${course.completedTasks} selesai)`}
                    </span>
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        isComplete ? 'text-success' : 'text-on-surface'
                      }`}
                    >
                      {course.completionPct}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-background-secondary overflow-hidden">
                    <div
                      className={`tw-bar-x h-full rounded-full ${
                        isComplete ? 'bg-success' : accent.bar
                      }`}
                      style={{
                        width: `${course.completionPct}%`,
                        animationDelay: `${120 + idx * 45}ms`,
                      }}
                    />
                  </div>
                </div>

                <footer className="pt-gutter-sm border-t border-border flex items-center justify-between">
                  <span
                    className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${course.statusBadge.cls}`}
                  >
                    {course.statusBadge.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onViewCourseTasks(course.code)}
                    className="font-label text-label-sm text-on-surface hover:text-crimson-text transition-colors duration-state-change"
                  >
                    Lihat Tugas →
                  </button>
                </footer>
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}
