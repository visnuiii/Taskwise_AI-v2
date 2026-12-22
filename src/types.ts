export type AppPage = 'dashboard' | 'tasks' | 'courses' | 'spk' | 'sync' | 'assistant';

export type TaskStatus = 'Belum Mulai' | 'Dikerjakan' | 'Selesai';

export type PriorityLevel = 'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah';

export type AccentColor =
  | 'medium'
  | 'ai-violet'
  | 'success'
  | 'high'
  | 'crimson'
  | 'low';

export interface UserProfile {
  name: string;
  email: string;
  initials: string;
  semester: string;
}

export interface CriterionScale {
  score: 1 | 2 | 3 | 4 | 5;
  label: string;
  description: string;
}

export interface SmartCriterion {
  code: 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
  name: string;
  description: string;
  type: 'benefit' | 'cost';
  weight: number; // sums to 1.0000
  color: 'critical' | 'high' | 'medium' | 'ai-violet' | 'success';
  scales: CriterionScale[];
}

export type DataSource = 'manual' | 'simak';

export interface SimakCourseMeta {
  idjadwal?: string;
  kelas?: string;
  hari?: string;
  jamMulai?: string;
  jamSelesai?: string;
  ruang?: string;
  syncedAt?: string;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  lecturer: string;
  sks: number;
  accentColor: AccentColor;
  hexColor: string;
  source?: DataSource;
  externalId?: string;
  externalMeta?: SimakCourseMeta;
}

// 1-5 integer scores matching visnuiii/Taskwise-AI_ SmartCalculator.php
export type SmartScoreValues = {
  C1: number;
  C2: number;
  C3: number;
  C4: number;
  C5: number;
};

export interface SmartCalculationItem {
  code: 'C1' | 'C2' | 'C3' | 'C4' | 'C5';
  name: string;
  weight: number;
  rawValue: number;
  utilityValue: number;
  weightedValue: number;
}

export interface ReferenceLink {
  label: string;
  url: string;
}

export type SimakTaskLink = ReferenceLink;

export type SimakSubmissionStatus =
  | 'Belum Dikerjakan'
  | 'Terlambat'
  | 'Sudah Dikumpulkan';

export interface SimakTaskMeta {
  pertemuan?: number | null;
  links?: ReferenceLink[];
  submissionStatus?: SimakSubmissionStatus;
  submissionUrl?: string | null;
  submissionNote?: string | null;
  grade?: string | number | null;
  remoteHash?: string;
  syncedAt?: string;
}

export interface Task {
  id: string;
  title: string;
  shortTitle?: string;
  description: string;
  courseCode: string;
  dueDate: string; // ISO string with +07:00 WIB offset or YYYY-MM-DDTHH:mm
  status: TaskStatus;
  progress: number; // 0-100
  estimatedHours: number | null;
  isTeamTask: boolean;
  gradeWeightPercent: number | null;
  scores: SmartScoreValues; // C1..C5 integer 1..5
  createdAt: string; // ISO timestamp
  completedAt?: string | null;
  completedDayIndex?: number; // 0=Sen..6=Min for weekly chart
  source?: DataSource;
  externalId?: string;
  referenceLinks?: ReferenceLink[];
  externalMeta?: SimakTaskMeta;
}

export interface SubtaskItem {
  id: string;
  step: number;
  title: string;
  description: string;
  estimatedMinutes: number;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
}

export interface TaskBreakdown {
  taskId: string;
  summary: string;
  estimatedTotalHours: number;
  tips: string[];
  updatedAt: string;
  model: string;
  items: SubtaskItem[];
}

export interface PriorityRecommendationItem {
  taskId: string;
  title: string;
  courseCode: string;
  score: number;
  reason: string;
  suggestedAction: string;
}

export interface PriorityAnalysisResult {
  overview: string;
  riskAlerts: string[];
  recommendedOrder: PriorityRecommendationItem[];
  weeklyFocus: string[];
  model: string;
  updatedAt: string;
}

export interface AiHistoryEntry {
  id: string;
  type: 'Analisis Prioritas' | 'Breakdown Subtugas';
  title: string;
  summary: string;
  model: string;
  timestamp: string;
}

export interface AiServiceStatus {
  configured: boolean;
  model: string;
  modelLabel?: string;
}

export interface PrioritySnapshot {
  id: string;
  timestamp: string; // ISO timestamp with +07:00 WIB offset
  avgScore: number;
  activeCount: number;
  completedCount: number;
  criticalCount: number;
  reason: string;
}

export type SpkMethod = 'smart' | 'topsis';

export type CriterionCode = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';

export type SpkWeights = Record<CriterionCode, number>;

export interface TopsisComparisonRankingItem {
  taskId: string;
  title: string;
  courseCode: string;
  score: number;
  closeness?: number;
  rank: number;
}

export interface TopsisComparisonRecord {
  id: string;
  timestamp: string; // ISO timestamp with +07:00 WIB offset
  summary: string;
  smartRankings: TopsisComparisonRankingItem[];
  topsisRankings: TopsisComparisonRankingItem[];
}

export type SyncMode = 'auto_express' | 'json_import';

export interface SyncLogEntry {
  id: string;
  mode: SyncMode;
  timestamp: string; // ISO WIB timestamp
  studentLabel: string;
  coursesAdded: number;
  coursesUpdated: number;
  tasksAdded: number;
  tasksUpdated: number;
  tasksUnchanged: number;
  summary: string;
}

export interface SimakReachabilityStatus {
  reachable: boolean;
  cloudflareBlocked: boolean;
  httpStatus: number;
  message: string;
  checkedAt: string;
}


