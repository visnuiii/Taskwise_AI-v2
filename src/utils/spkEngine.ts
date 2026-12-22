import type {
  CriterionCode,
  PriorityLevel,
  SpkMethod,
  SpkWeights,
  Task,
  TopsisComparisonRecord,
} from '../types';
import {
  getPriorityLevel,
  MAX_SMART_SCORE,
  MIN_SMART_SCORE,
  nowWibIso,
  SMART_CRITERIA,
} from './smart';

export interface SpkMethodMeta {
  id: SpkMethod;
  name: string;
  shortName: string;
  role: 'Utama' | 'Pembanding';
  tagline: string;
  description: string;
  formulaLabel: string;
  strengths: string[];
}

export const CRITERIA_CODES: CriterionCode[] = ['C1', 'C2', 'C3', 'C4', 'C5'];

export const DEFAULT_SPK_WEIGHTS: SpkWeights = {
  C1: 0.35,
  C2: 0.25,
  C3: 0.15,
  C4: 0.15,
  C5: 0.1,
};

// Phase 3 scope: strictly SMART (primary) + TOPSIS (comparison) only
export const SPK_METHODS: SpkMethodMeta[] = [
  {
    id: 'smart',
    name: 'Simple Multi-Attribute Rating Technique (SMART)',
    shortName: 'SMART',
    role: 'Utama',
    tagline: 'Skor utilitas linier berbobot (skala 0–100).',
    description:
      'Mengubah nilai kriteria 1–5 menjadi nilai utilitas linier independen per tugas, lalu menjumlahkan hasil kali dengan bobot kriteria. Skor satu tugas tidak berubah ketika tugas lain ditambah atau dihapus.',
    formulaLabel: 'Sᵢ = Σ wⱼ · u(xᵢⱼ),  u = (x − 1) / (5 − 1)',
    strengths: [
      'Skor absolut stabil terhadap perubahan daftar tugas',
      'Sangat mudah ditelusuri per kriteria (0–100)',
      'Cocok untuk klasifikasi Kritis / Tinggi / Sedang / Rendah',
    ],
  },
  {
    id: 'topsis',
    name: 'Technique for Order Preference by Similarity to Ideal Solution (TOPSIS)',
    shortName: 'TOPSIS',
    role: 'Pembanding',
    tagline: 'Jarak Euclidean relatif ke solusi ideal positif & negatif.',
    description:
      'Menormalisasi matriks keputusan dengan normalisasi vektor, lalu menghitung jarak setiap tugas ke solusi ideal terbaik (A⁺) dan terburuk (A⁻). Cocok untuk membandingkan urutan prioritas antar tugas secara relatif.',
    formulaLabel: 'Cᵢ = Dᵢ⁻ / (Dᵢ⁺ + Dᵢ⁻)',
    strengths: [
      'Memperhitungkan posisi relatif terbaik & terburuk sekaligus',
      'Peka terhadap perbedaan ekstrem antar tugas aktif',
      'Memberi perspektif pembanding terhadap ranking SMART',
    ],
  },
];

export interface WeightValidationResult {
  valid: boolean;
  sumRaw: number;
  sumPercent: number;
  normalized: SpkWeights;
  warnings: string[];
}

export function clampScoreInt(val: number | undefined): number {
  const n = Math.round(Number(val));
  if (Number.isNaN(n)) return MIN_SMART_SCORE;
  return Math.max(MIN_SMART_SCORE, Math.min(MAX_SMART_SCORE, n));
}

export function roundTo(num: number, decimals = 4): number {
  if (!Number.isFinite(num)) return 0;
  const factor = 10 ** decimals;
  return Math.round(num * factor) / factor;
}

export function normalizeWeights(raw: SpkWeights): SpkWeights {
  const safe: SpkWeights = {
    C1: Math.max(0, Number.isFinite(raw.C1) ? raw.C1 : 0),
    C2: Math.max(0, Number.isFinite(raw.C2) ? raw.C2 : 0),
    C3: Math.max(0, Number.isFinite(raw.C3) ? raw.C3 : 0),
    C4: Math.max(0, Number.isFinite(raw.C4) ? raw.C4 : 0),
    C5: Math.max(0, Number.isFinite(raw.C5) ? raw.C5 : 0),
  };

  const sum = CRITERIA_CODES.reduce((acc, code) => acc + safe[code], 0);
  if (sum <= 0) {
    return { ...DEFAULT_SPK_WEIGHTS };
  }

  return {
    C1: roundTo(safe.C1 / sum, 4),
    C2: roundTo(safe.C2 / sum, 4),
    C3: roundTo(safe.C3 / sum, 4),
    C4: roundTo(safe.C4 / sum, 4),
    C5: roundTo(safe.C5 / sum, 4),
  };
}

export function validateWeights(weights: SpkWeights): WeightValidationResult {
  const warnings: string[] = [];
  let sumRaw = 0;

  for (const code of CRITERIA_CODES) {
    const val = Number(weights[code]);
    if (!Number.isFinite(val) || val < 0) {
      warnings.push(`Bobot ${code} tidak boleh negatif atau kosong.`);
    } else {
      sumRaw += val;
    }
  }

  const sumPercent = roundTo(sumRaw * 100, 1);
  if (sumRaw <= 0) {
    warnings.push('Total bobot harus lebih dari 0%. Sistem menggunakan bobot default.');
    return {
      valid: false,
      sumRaw: 0,
      sumPercent: 0,
      normalized: { ...DEFAULT_SPK_WEIGHTS },
      warnings,
    };
  }

  if (Math.abs(sumRaw - 1) > 0.005) {
    warnings.push(
      `Total bobot saat ini ${sumPercent.toFixed(1)}% (belum 100%). Perhitungan memakai bobot ternormalisasi.`
    );
  }

  return {
    valid: Math.abs(sumRaw - 1) <= 0.005 && warnings.length === 0,
    sumRaw: roundTo(sumRaw, 4),
    sumPercent,
    normalized: normalizeWeights(weights),
    warnings,
  };
}

export interface SmartTaskRow {
  taskId: string;
  title: string;
  shortTitle: string;
  courseCode: string;
  rawScores: SpkWeights;
  utilities: SpkWeights;
  weighted: SpkWeights;
  smartScore: number; // 0-100
  priority: PriorityLevel;
  rank: number;
}

export interface SmartEngineResult {
  weightsUsed: SpkWeights;
  rows: SmartTaskRow[];
  rankedRows: SmartTaskRow[];
  isExactDefaultWeights: boolean;
}

function isDefaultWeightVector(weights: SpkWeights): boolean {
  return CRITERIA_CODES.every(
    (code) => Math.abs(weights[code] - DEFAULT_SPK_WEIGHTS[code]) < 1e-6
  );
}

/**
 * Assigns deterministic 1-based ordinal ranks sorted by score desc, then title asc.
 */
function assignRanks<T extends { score: number; title: string }>(items: T[]): Map<T, number> {
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1e-9) return b.score - a.score;
    return a.title.localeCompare(b.title, 'id');
  });
  const rankMap = new Map<T, number>();
  sorted.forEach((item, idx) => {
    rankMap.set(item, idx + 1);
  });
  return rankMap;
}

/**
 * Assigns fractional average ranks for Spearman correlation with tie handling.
 */
function computeAverageRanks(values: number[]): number[] {
  const indexed = values.map((v, idx) => ({ v, idx })).sort((a, b) => b.v - a.v);
  const ranks = new Array<number>(values.length).fill(1);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && Math.abs(indexed[j + 1].v - indexed[i].v) <= 1e-9) {
      j += 1;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) {
      ranks[indexed[k].idx] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

export function computeSpearmanCorrelation(scoresA: number[], scoresB: number[]): number | null {
  const n = scoresA.length;
  if (n < 2 || scoresB.length !== n) return null;

  const rA = computeAverageRanks(scoresA);
  const rB = computeAverageRanks(scoresB);

  const meanA = rA.reduce((acc, v) => acc + v, 0) / n;
  const meanB = rB.reduce((acc, v) => acc + v, 0) / n;

  let cov = 0;
  let varA = 0;
  let varB = 0;

  for (let i = 0; i < n; i += 1) {
    const da = rA[i] - meanA;
    const db = rB[i] - meanB;
    cov += da * db;
    varA += da * da;
    varB += db * db;
  }

  const denom = Math.sqrt(varA * varB);
  if (denom === 0) return null;
  return roundTo(cov / denom, 4);
}

/**
 * SMART engine — identical rounding & formula to calculateSmartBreakdown in smart.ts
 * when using DEFAULT_SPK_WEIGHTS.
 */
export function runSmartEngine(
  tasks: Task[],
  rawWeights: SpkWeights = DEFAULT_SPK_WEIGHTS
): SmartEngineResult {
  const validation = validateWeights(rawWeights);
  const w = isDefaultWeightVector(rawWeights) ? { ...DEFAULT_SPK_WEIGHTS } : validation.normalized;
  const range = MAX_SMART_SCORE - MIN_SMART_SCORE;

  const baseRows = tasks.map((task) => {
    const rawScores: SpkWeights = { C1: 1, C2: 1, C3: 1, C4: 1, C5: 1 };
    const utilities: SpkWeights = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };
    const weighted: SpkWeights = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };
    let totalWeighted = 0;

    for (const criterion of SMART_CRITERIA) {
      const code = criterion.code;
      const raw = clampScoreInt(task.scores[code]);
      const utility =
        criterion.type === 'cost'
          ? (MAX_SMART_SCORE - raw) / range
          : (raw - MIN_SMART_SCORE) / range;
      const utilityRounded = Math.round(utility * 10000) / 10000;
      const weightedRounded = Math.round(w[code] * utilityRounded * 10000) / 10000;

      rawScores[code] = raw;
      utilities[code] = utilityRounded;
      weighted[code] = weightedRounded;
      totalWeighted += weightedRounded;
    }

    const smartScore = Math.round(totalWeighted * 100 * 100) / 100;
    return {
      taskId: task.id,
      title: task.title,
      shortTitle: task.shortTitle ?? task.title,
      courseCode: task.courseCode,
      rawScores,
      utilities,
      weighted,
      smartScore,
      priority: getPriorityLevel(smartScore),
      score: smartScore,
    };
  });

  const rankMap = assignRanks(baseRows);
  const rows: SmartTaskRow[] = baseRows.map(({ score: _score, ...row }, idx) => ({
    ...row,
    rank: rankMap.get(baseRows[idx]) ?? idx + 1,
  }));

  const rankedRows = [...rows].sort((a, b) => a.rank - b.rank);
  return {
    weightsUsed: w,
    rows,
    rankedRows,
    isExactDefaultWeights: isDefaultWeightVector(w),
  };
}

export interface TopsisTaskRow {
  taskId: string;
  title: string;
  shortTitle: string;
  courseCode: string;
  rawScores: SpkWeights;
  normalized: SpkWeights; // r_ij
  weighted: SpkWeights; // v_ij
  dPlus: number;
  dMinus: number;
  closeness: number; // 0-1
  topsisScore: number; // 0-100
  rank: number;
}

export interface TopsisEngineResult {
  weightsUsed: SpkWeights;
  divisors: SpkWeights; // sqrt(sum(x_ij^2))
  idealPositive: SpkWeights; // A+
  idealNegative: SpkWeights; // A-
  rows: TopsisTaskRow[];
  rankedRows: TopsisTaskRow[];
  degenerate: boolean;
  validationMessage: string | null;
}

/**
 * Independent TOPSIS implementation using Euclidean vector normalization.
 */
export function runTopsisEngine(
  tasks: Task[],
  rawWeights: SpkWeights = DEFAULT_SPK_WEIGHTS
): TopsisEngineResult {
  const validation = validateWeights(rawWeights);
  const w = isDefaultWeightVector(rawWeights) ? { ...DEFAULT_SPK_WEIGHTS } : validation.normalized;
  const zeroVec: SpkWeights = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };

  if (tasks.length === 0) {
    return {
      weightsUsed: w,
      divisors: { ...zeroVec },
      idealPositive: { ...zeroVec },
      idealNegative: { ...zeroVec },
      rows: [],
      rankedRows: [],
      degenerate: true,
      validationMessage: 'Tambahkan tugas terlebih dahulu untuk menghitung peringkat TOPSIS.',
    };
  }

  // Step 1: Decision matrix X
  const rawList = tasks.map((task) => ({
    task,
    raw: {
      C1: clampScoreInt(task.scores.C1),
      C2: clampScoreInt(task.scores.C2),
      C3: clampScoreInt(task.scores.C3),
      C4: clampScoreInt(task.scores.C4),
      C5: clampScoreInt(task.scores.C5),
    } as SpkWeights,
  }));

  // Step 2: Vector divisors sqrt(sum(x_ij^2))
  const divisors: SpkWeights = { ...zeroVec };
  for (const code of CRITERIA_CODES) {
    const sumSq = rawList.reduce((acc, item) => acc + item.raw[code] * item.raw[code], 0);
    divisors[code] = roundTo(Math.sqrt(sumSq), 4);
  }

  // Step 3 & 4: Normalized matrix R and Weighted Normalized matrix V
  const weightedList = rawList.map(({ task, raw }) => {
    const normalized: SpkWeights = { ...zeroVec };
    const weighted: SpkWeights = { ...zeroVec };
    for (const code of CRITERIA_CODES) {
      const denom = divisors[code];
      const r = denom > 0 ? raw[code] / denom : 0;
      const v = w[code] * r;
      normalized[code] = r;
      weighted[code] = v;
    }
    return { task, raw, normalized, weighted };
  });

  // Step 5: Ideal Positive (A+) and Ideal Negative (A-)
  const idealPositive: SpkWeights = { ...zeroVec };
  const idealNegative: SpkWeights = { ...zeroVec };

  for (const criterion of SMART_CRITERIA) {
    const code = criterion.code;
    const colValues = weightedList.map((item) => item.weighted[code]);
    const maxVal = Math.max(...colValues);
    const minVal = Math.min(...colValues);

    if (criterion.type === 'cost') {
      idealPositive[code] = minVal;
      idealNegative[code] = maxVal;
    } else {
      idealPositive[code] = maxVal;
      idealNegative[code] = minVal;
    }
  }

  // Step 6 & 7: Distances D+, D- and Closeness Coefficient C_i
  let allZeroSpan = true;
  const baseRows = weightedList.map(({ task, raw, normalized, weighted }) => {
    let sumPlusSq = 0;
    let sumMinusSq = 0;

    for (const code of CRITERIA_CODES) {
      const diffPlus = weighted[code] - idealPositive[code];
      const diffMinus = weighted[code] - idealNegative[code];
      sumPlusSq += diffPlus * diffPlus;
      sumMinusSq += diffMinus * diffMinus;
    }

    const dPlus = Math.sqrt(sumPlusSq);
    const dMinus = Math.sqrt(sumMinusSq);
    const denom = dPlus + dMinus;

    if (denom > 1e-12) {
      allZeroSpan = false;
    }

    const closeness =
      denom > 1e-12
        ? dMinus / denom
        : tasks.length === 1
          ? 0
          : 0.5;

    const topsisScore = roundTo(closeness * 100, 2);

    return {
      taskId: task.id,
      title: task.title,
      shortTitle: task.shortTitle ?? task.title,
      courseCode: task.courseCode,
      rawScores: raw,
      normalized: {
        C1: roundTo(normalized.C1, 4),
        C2: roundTo(normalized.C2, 4),
        C3: roundTo(normalized.C3, 4),
        C4: roundTo(normalized.C4, 4),
        C5: roundTo(normalized.C5, 4),
      },
      weighted: {
        C1: roundTo(weighted.C1, 4),
        C2: roundTo(weighted.C2, 4),
        C3: roundTo(weighted.C3, 4),
        C4: roundTo(weighted.C4, 4),
        C5: roundTo(weighted.C5, 4),
      },
      dPlus: roundTo(dPlus, 4),
      dMinus: roundTo(dMinus, 4),
      closeness: roundTo(closeness, 4),
      topsisScore,
      score: topsisScore,
    };
  });

  const roundedIdealPos: SpkWeights = {
    C1: roundTo(idealPositive.C1, 4),
    C2: roundTo(idealPositive.C2, 4),
    C3: roundTo(idealPositive.C3, 4),
    C4: roundTo(idealPositive.C4, 4),
    C5: roundTo(idealPositive.C5, 4),
  };
  const roundedIdealNeg: SpkWeights = {
    C1: roundTo(idealNegative.C1, 4),
    C2: roundTo(idealNegative.C2, 4),
    C3: roundTo(idealNegative.C3, 4),
    C4: roundTo(idealNegative.C4, 4),
    C5: roundTo(idealNegative.C5, 4),
  };

  const rankMap = assignRanks(baseRows);
  const rows: TopsisTaskRow[] = baseRows.map(({ score: _score, ...row }, idx) => ({
    ...row,
    rank: rankMap.get(baseRows[idx]) ?? idx + 1,
  }));
  const rankedRows = [...rows].sort((a, b) => a.rank - b.rank);

  let validationMessage: string | null = null;
  let degenerate = false;

  if (tasks.length === 1) {
    degenerate = true;
    validationMessage =
      'TOPSIS membutuhkan minimal 2 tugas untuk membandingkan jarak relatif ke solusi ideal positif (A⁺) dan negatif (A⁻). Saat hanya ada 1 tugas, nilai D⁺ dan D⁻ sama-sama 0.';
  } else if (allZeroSpan) {
    degenerate = true;
    validationMessage =
      'Semua tugas memiliki skor kriteria C1–C5 yang identik sehingga jarak ke solusi ideal bernilai sama (Cᵢ = 0.5000).';
  }

  return {
    weightsUsed: w,
    divisors,
    idealPositive: roundedIdealPos,
    idealNegative: roundedIdealNeg,
    rows,
    rankedRows,
    degenerate,
    validationMessage,
  };
}

export interface SpkComparisonItem {
  taskId: string;
  title: string;
  shortTitle: string;
  courseCode: string;
  smartScore: number;
  smartRank: number;
  smartPriority: PriorityLevel;
  topsisScore: number;
  topsisCloseness: number;
  topsisRank: number;
  dPlus: number;
  dMinus: number;
  rankDelta: number; // smartRank - topsisRank (>0 means TOPSIS puts it higher priority)
}

export interface SpkComparisonResult {
  weightsUsed: SpkWeights;
  weightValidation: WeightValidationResult;
  smart: SmartEngineResult;
  topsis: TopsisEngineResult;
  items: SpkComparisonItem[];
  spearmanRho: number | null;
  topAgreement: boolean;
  avgRankShift: number;
  summary: string;
}

export function compareSmartAndTopsis(
  tasks: Task[],
  rawWeights: SpkWeights = DEFAULT_SPK_WEIGHTS
): SpkComparisonResult {
  const weightValidation = validateWeights(rawWeights);
  const smart = runSmartEngine(tasks, rawWeights);
  const topsis = runTopsisEngine(tasks, rawWeights);

  const topsisMap = new Map(topsis.rows.map((r) => [r.taskId, r]));

  const items: SpkComparisonItem[] = smart.rankedRows.map((sRow) => {
    const tRow = topsisMap.get(sRow.taskId);
    const topsisRank = tRow?.rank ?? sRow.rank;
    return {
      taskId: sRow.taskId,
      title: sRow.title,
      shortTitle: sRow.shortTitle,
      courseCode: sRow.courseCode,
      smartScore: sRow.smartScore,
      smartRank: sRow.rank,
      smartPriority: sRow.priority,
      topsisScore: tRow?.topsisScore ?? 0,
      topsisCloseness: tRow?.closeness ?? 0,
      topsisRank,
      dPlus: tRow?.dPlus ?? 0,
      dMinus: tRow?.dMinus ?? 0,
      rankDelta: sRow.rank - topsisRank,
    };
  });

  const smartScores = items.map((i) => i.smartScore);
  const topsisScores = items.map((i) => i.topsisScore);
  const spearmanRho = computeSpearmanCorrelation(smartScores, topsisScores);

  const topSmart = smart.rankedRows[0];
  const topTopsis = topsis.rankedRows[0];
  const topAgreement =
    Boolean(topSmart && topTopsis) && topSmart.taskId === topTopsis.taskId;

  const avgRankShift =
    items.length > 0
      ? roundTo(
          items.reduce((acc, i) => acc + Math.abs(i.rankDelta), 0) / items.length,
          2
        )
      : 0;

  let summary = 'Belum ada tugas yang cukup untuk dibandingkan.';
  if (items.length === 1 && topSmart) {
    summary = `Hanya terdapat 1 tugas (${topSmart.courseCode}). Skor SMART adalah ${topSmart.smartScore.toFixed(2)}, tambahkan minimal 1 tugas lagi agar TOPSIS dapat menghitung perbandingan relatif.`;
  } else if (items.length >= 2 && topSmart && topTopsis) {
    const rhoText =
      spearmanRho !== null ? `korelasi peringkat Spearman ρ = ${spearmanRho.toFixed(2)}` : 'skor identik';
    if (topAgreement) {
      summary = `SMART dan TOPSIS sepakat menempatkan ${topSmart.courseCode} ("${topSmart.shortTitle}") di peringkat #1 (${rhoText}, rata-rata selisih peringkat ${avgRankShift.toFixed(2)}).`;
    } else {
      summary = `Peringkat #1 berbeda: SMART memilih ${topSmart.courseCode} (${topSmart.smartScore.toFixed(1)}), sedangkan TOPSIS memilih ${topTopsis.courseCode} (Cᵢ = ${(topTopsis.closeness).toFixed(3)}) (${rhoText}).`;
    }
  }

  return {
    weightsUsed: smart.weightsUsed,
    weightValidation,
    smart,
    topsis,
    items,
    spearmanRho,
    topAgreement,
    avgRankShift,
    summary,
  };
}

export function buildComparisonRecord(
  comparison: SpkComparisonResult
): TopsisComparisonRecord {
  const timestamp = nowWibIso();
  return {
    id: `spk-${Date.now()}`,
    timestamp,
    summary: comparison.summary,
    smartRankings: comparison.smart.rankedRows.slice(0, 100).map((r) => ({
      taskId: r.taskId,
      title: r.title,
      courseCode: r.courseCode,
      score: r.smartScore,
      rank: r.rank,
    })),
    topsisRankings: comparison.topsis.rankedRows.slice(0, 100).map((r) => ({
      taskId: r.taskId,
      title: r.title,
      courseCode: r.courseCode,
      score: r.topsisScore,
      closeness: r.closeness,
      rank: r.rank,
    })),
  };
}
