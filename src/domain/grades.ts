import type { GradeBand } from "./types";

export const CA_MAX = 40;
export const EXAM_MAX = 60;

/**
 * Bands are the grade table printed on the sheet.
 * Colors are the sRGB values the PDF renderer produces from the
 * ICC CMYK operators (see docs/forensic-spec.md).
 */
export const GRADE_BANDS: readonly GradeBand[] = [
  { min: 0, max: 39, pen: "Red", color: "#ed1c24", grande: "F", key: "Poor" },
  { min: 40, max: 49, pen: "Blue", color: "#647b98", grande: "D", key: "Fair" },
  { min: 50, max: 59, pen: "Blue", color: "#647b98", grande: "C", key: "Good" },
  { min: 60, max: 69, pen: "Green", color: "#3b8476", grande: "B", key: "V.Good" },
  { min: 70, max: 100, pen: "Black", color: "#231f20", grande: "A", key: "Excellent" },
];

/**
 * The printed rows are integer ranges. A fractional score stays in the lower
 * band until it reaches the next threshold (39.9 is still 0–39).
 */
export function gradeForScore(score: number): GradeBand | null {
  if (!Number.isFinite(score) || score < 0 || score > 100) return null;
  if (score < 40) return GRADE_BANDS[0];
  if (score < 50) return GRADE_BANDS[1];
  if (score < 60) return GRADE_BANDS[2];
  if (score < 70) return GRADE_BANDS[3];
  return GRADE_BANDS[4];
}

export function formatScore(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Empty and a trailing dot (still typing) are not scores yet. */
export function parseEnteredScore(raw: string): number | null {
  const text = raw.trim();
  if (text === "" || text === "." || text.endsWith(".")) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/** Digits and one decimal place. Out-of-range values stay visible so they can be corrected. */
export function sanitizeScoreInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole, ...fraction] = cleaned.split(".");
  const head = whole.replace(/^0+(?=\d)/, "");
  let next = fraction.length === 0 ? head : `${head === "" ? "0" : head}.${fraction.join("").slice(0, 1)}`;
  if (next === ".") next = "0.";
  return next;
}

export function commitScore(raw: string, max: number): string {
  const text = raw.trim();
  if (text === "" || text === ".") return "";
  const normalized = text.endsWith(".") ? text.slice(0, -1) : text;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0 || value > max) return text;
  return formatScore(value);
}

/** Null when the field is empty, unfinished, or outside 0..max. Empty is not zero. */
export function componentScore(raw: string, max: number): number | null {
  const value = parseEnteredScore(raw);
  if (value == null || value < 0 || value > max) return null;
  return value;
}

export function scoreIssue(raw: string, max: number): string | null {
  const text = raw.trim();
  if (text === "" || text === "." || text.endsWith(".")) return null;
  if (componentScore(text, max) == null) return `Enter a score from 0 to ${max}.`;
  return null;
}

/** Both CA and Exam must be real scores. A blank side is not treated as zero. */
export function subjectTotal(ca: string, exam: string): number | null {
  const continuous = componentScore(ca, CA_MAX);
  const examScore = componentScore(exam, EXAM_MAX);
  if (continuous == null || examScore == null) return null;
  return Math.round((continuous + examScore) * 10) / 10;
}

export const SUBJECT_COUNT = 23;
export const AGGREGATE_MAX = SUBJECT_COUNT * 100;

export function aggregateMaxFor(subjectCount: number): number {
  return subjectCount * 100;
}

export function overallTotal(totals: Array<number | null>): number | null {
  const entered = totals.filter((value): value is number => value != null);
  if (entered.length === 0) return null;
  return Math.round(entered.reduce((sum, value) => sum + value, 0) * 10) / 10;
}

/**
 * Percentages divide by subjectCount × 100 and are rounded once to one decimal
 * place so the displayed percentage and grade band can never disagree (e.g. 40% · Poor).
 */
export function overallPercentage(aggregate: number | null, subjectCount = SUBJECT_COUNT): number | null {
  if (aggregate == null || subjectCount <= 0) return null;
  return Math.round(((aggregate / aggregateMaxFor(subjectCount)) * 100) * 10) / 10;
}

export type OverallGradeResult = {
  aggregate: number | null;
  scoredCount: number;
  subjectCount: number;
  complete: boolean;
  percentage: number | null;
  band: GradeBand | null;
};

/**
 * Overall grade and percentage are only assigned when every subject in the
 * active template has a valid total; partial sheets stay ungraded instead of
 * treating blank rows as zero.
 */
export function overallGrade(totals: Array<number | null>, subjectCount = SUBJECT_COUNT): OverallGradeResult {
  const scoredCount = totals.filter((value): value is number => value != null).length;
  const aggregate = overallTotal(totals);
  const complete = subjectCount > 0 && totals.length === subjectCount && scoredCount === subjectCount;
  const percentage = complete ? overallPercentage(aggregate, subjectCount) : null;
  const band = percentage == null ? null : gradeForScore(percentage);
  return { aggregate, scoredCount, subjectCount, complete, percentage, band };
}

export function suggestedRemark(ca: string, exam: string): string {
  const total = subjectTotal(ca, exam);
  if (total == null) return "";
  return gradeForScore(total)?.key ?? "";
}
