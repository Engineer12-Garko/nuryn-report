import { SUBJECT_COUNT, componentScore } from "../domain/grades";

export type ScorePart = "ca" | "exam";

export type ScoreTarget = { index: number; part: ScorePart };

export function scoreKey(index: number, part: ScorePart): string {
  return `${part}-${index}`;
}

/** Enter moves CA 1..N, then Exam 1..N, then the save confirmation. */
export function nextScoreField(index: number, part: ScorePart, subjectCount = SUBJECT_COUNT): ScoreTarget | "save" {
  const last = Math.max(0, subjectCount - 1);
  if (part === "ca") {
    if (index < last) return { index: index + 1, part: "ca" };
    return { index: 0, part: "exam" };
  }
  if (index < last) return { index: index + 1, part: "exam" };
  return "save";
}

/** Shift+Enter walks back. The first CA field returns to the student name. */
export function previousScoreField(index: number, part: ScorePart, subjectCount = SUBJECT_COUNT): ScoreTarget | "name" {
  const last = Math.max(0, subjectCount - 1);
  if (part === "exam") {
    if (index > 0) return { index: index - 1, part: "exam" };
    return { index: last, part: "ca" };
  }
  if (index > 0) return { index: index - 1, part: "ca" };
  return "name";
}

export function arrowScoreField(
  index: number,
  part: ScorePart,
  key: string,
  subjectCount = SUBJECT_COUNT,
): ScoreTarget | null {
  const last = Math.max(0, subjectCount - 1);
  if (key === "ArrowDown") return index < last ? { index: index + 1, part } : null;
  if (key === "ArrowUp") return index > 0 ? { index: index - 1, part } : null;
  if (key === "ArrowRight") {
    if (part === "ca") return { index, part: "exam" };
    return index < last ? { index: index + 1, part: "ca" } : null;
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
  if (!/^[1-9]$/.test(previous) || !/^[1-9]\d$/.test(next)) return false;
  if (!next.startsWith(previous)) return false;
  return componentScore(next, max) != null;
}

/** Keep the visible name. Strip characters filesystems reject and trailing dots/spaces (#12). */
export function pdfFilename(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
    .trim()
    .replace(/[. ]+$/g, "");
  return `${cleaned || "student"}.pdf`;
}

/** Case-insensitive deduplication so Windows/FAT32 folders and ZIPs never collide (#12). */
export function uniquePdfNames(filenames: string[]): string[] {
  const used = new Set<string>();
  return filenames.map((filename) => {
    const base = filename.replace(/\.pdf$/i, "").replace(/[. ]+$/g, "") || "student";
    let candidate = `${base}.pdf`;
    let suffix = 2;
    while (used.has(candidate.toLowerCase())) {
      candidate = `${base} (${suffix}).pdf`;
      suffix += 1;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

export function resultsZipName(className: string, term: string): string {
  const label = [className.trim(), term.trim()].filter(Boolean).join(" - ");
  const safe = label.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim();
  return `${safe ? `${safe} Results` : "Results"}.zip`;
}
