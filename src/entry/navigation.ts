import { componentScore } from "../domain/grades";
import { SUBJECTS } from "../domain/subjects";

export type ScorePart = "ca" | "exam";

export type ScoreTarget = { index: number; part: ScorePart };

const LAST = SUBJECTS.length - 1;

export function scoreKey(index: number, part: ScorePart): string {
  return `${part}-${index}`;
}

/** Enter moves CA 1..23, then Exam 1..23, then the save confirmation. */
export function nextScoreField(index: number, part: ScorePart): ScoreTarget | "save" {
  if (part === "ca") {
    if (index < LAST) return { index: index + 1, part: "ca" };
    return { index: 0, part: "exam" };
  }
  if (index < LAST) return { index: index + 1, part: "exam" };
  return "save";
}

/** Shift+Enter walks back. The first CA field returns to the student name. */
export function previousScoreField(index: number, part: ScorePart): ScoreTarget | "name" {
  if (part === "exam") {
    if (index > 0) return { index: index - 1, part: "exam" };
    return { index: LAST, part: "ca" };
  }
  if (index > 0) return { index: index - 1, part: "ca" };
  return "name";
}

export function arrowScoreField(index: number, part: ScorePart, key: string): ScoreTarget | null {
  if (key === "ArrowDown") return index < LAST ? { index: index + 1, part } : null;
  if (key === "ArrowUp") return index > 0 ? { index: index - 1, part } : null;
  if (key === "ArrowRight") {
    if (part === "ca") return { index, part: "exam" };
    return index < LAST ? { index: index + 1, part: "ca" } : null;
  }
  if (key === "ArrowLeft") {
    if (part === "exam") return { index, part: "ca" };
    return index > 0 ? { index: index - 1, part: "exam" } : null;
  }
  return null;
}

/**
 * True only when a second typed digit completes a valid integer.
 * Paste, delete, decimals, and out-of-range pairs (45 in CA) do not qualify.
 */
export function shouldAutoAdvance(previous: string, next: string, max: number): boolean {
  if (!/^\d$/.test(previous) || !/^\d{2}$/.test(next)) return false;
  if (!next.startsWith(previous)) return false;
  return componentScore(next, max) != null;
}

/** Keep the visible name. Strip only characters filesystems reject. */
export function pdfFilename(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim();
  return `${cleaned || "student"}.pdf`;
}

/** First file keeps the name. Later copies become `Name (2).pdf`, `Name (3).pdf`. */
export function uniquePdfNames(filenames: string[]): string[] {
  const seen = new Map<string, number>();
  return filenames.map((filename) => {
    const base = filename.replace(/\.pdf$/i, "");
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? `${base}.pdf` : `${base} (${count}).pdf`;
  });
}

export function resultsZipName(className: string, term: string): string {
  const label = [className.trim(), term.trim()].filter(Boolean).join(" - ");
  const safe = label.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim();
  return `${safe ? `${safe} Results` : "Results"}.zip`;
}
