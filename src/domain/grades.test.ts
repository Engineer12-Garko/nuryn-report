import { describe, expect, it } from "vitest";
import {
  CA_MAX,
  EXAM_MAX,
  commitScore,
  formatScore,
  gradeForScore,
  overallPercentage,
  overallTotal,
  sanitizeScoreInput,
  subjectTotal,
  suggestedRemark,
} from "./grades";
import { reduceSheet, emptySheet, sampleSheet } from "./sheet";
import { SUBJECTS } from "./subjects";

describe("gradeForScore", () => {
  it.each([
    [0, "F", "Poor", "#ed1c24"],
    [39, "F", "Poor", "#ed1c24"],
    [39.9, "F", "Poor", "#ed1c24"],
    [40, "D", "Fair", "#647b98"],
    [49, "D", "Fair", "#647b98"],
    [50, "C", "Good", "#647b98"],
    [59, "C", "Good", "#647b98"],
    [60, "B", "V.Good", "#3b8476"],
    [69, "B", "V.Good", "#3b8476"],
    [70, "A", "Excellent", "#231f20"],
    [100, "A", "Excellent", "#231f20"],
  ])("maps %s onto %s / %s", (score, grande, key, color) => {
    const band = gradeForScore(score);
    expect(band?.grande).toBe(grande);
    expect(band?.key).toBe(key);
    expect(band?.color).toBe(color);
  });

  it("rejects scores outside 0–100", () => {
    expect(gradeForScore(-1)).toBeNull();
    expect(gradeForScore(100.1)).toBeNull();
    expect(gradeForScore(Number.NaN)).toBeNull();
  });
});

describe("score entry", () => {
  it("strips non-digits and keeps a single decimal", () => {
    expect(sanitizeScoreInput("12a")).toBe("12");
    expect(sanitizeScoreInput("7.89")).toBe("7.8");
    expect(sanitizeScoreInput("00")).toBe("0");
  });

  it("keeps out-of-range scores editable instead of clamping them", () => {
    expect(sanitizeScoreInput("41")).toBe("41");
    expect(sanitizeScoreInput("-3")).toBe("3");
    expect(commitScore("41", CA_MAX)).toBe("41");
    expect(commitScore("40.4", CA_MAX)).toBe("40.4");
    expect(commitScore(".", CA_MAX)).toBe("");
    expect(commitScore("12.50", EXAM_MAX)).toBe("12.5");
  });

  it("does not treat a blank component as zero", () => {
    expect(subjectTotal("", "")).toBeNull();
    expect(subjectTotal("10", "")).toBeNull();
    expect(subjectTotal("", "25")).toBeNull();
    expect(subjectTotal("0", "0")).toBe(0);
    expect(subjectTotal("41", "10")).toBeNull();
    expect(subjectTotal("18", "22")).toBe(40);
    expect(subjectTotal("10.", "5")).toBeNull();
  });

  it("sums only entered subject totals", () => {
    expect(overallTotal([null, null])).toBeNull();
    expect(overallTotal([20, null, 40.5])).toBe(60.5);
  });

  it("formats tenths without a trailing zero", () => {
    expect(formatScore(40)).toBe("40");
    expect(formatScore(40.04)).toBe("40");
    expect(formatScore(12.26)).toBe("12.3");
  });

  it("suggests the grade key for a total", () => {
    expect(suggestedRemark("20", "20")).toBe("Fair");
    expect(suggestedRemark("20", "")).toBe("");
    expect(suggestedRemark("", "")).toBe("");
  });

  it("grades the percentage of 2300, not the raw aggregate", () => {
    expect(overallPercentage(2300)).toBe(100);
    expect(gradeForScore(overallPercentage(920) as number)?.key).toBe("Fair");
    expect(gradeForScore(overallPercentage(897) as number)?.key).toBe("Poor");
    expect(gradeForScore(1225)?.key).not.toBe(gradeForScore(overallPercentage(1225) as number)?.key);
  });
});

describe("reduceSheet", () => {
  it("updates an auto remark until the teacher edits it", () => {
    let state = emptySheet();
    state = reduceSheet(state, { type: "score", index: 0, part: "ca", value: "30" });
    state = reduceSheet(state, { type: "score", index: 0, part: "exam", value: "40" });
    expect(state.subjects[0].remark).toBe("Excellent");
    state = reduceSheet(state, { type: "subjectRemark", index: 0, value: "Needs practice" });
    state = reduceSheet(state, { type: "score", index: 0, part: "exam", value: "5" });
    expect(state.subjects[0].remark).toBe("Needs practice");
    state = reduceSheet(state, { type: "subjectRemark", index: 0, value: "" });
    state = reduceSheet(state, { type: "blurScore", index: 0, part: "exam" });
    expect(state.subjects[0].remark).toBe("Poor");
  });

  it("toggles a skill grade off when pressed again", () => {
    let state = emptySheet();
    state = reduceSheet(state, { type: "skill", id: "neatness", grade: "C" });
    expect(state.skills.neatness).toBe("C");
    state = reduceSheet(state, { type: "skill", id: "neatness", grade: "A" });
    expect(state.skills.neatness).toBe("A");
    state = reduceSheet(state, { type: "skill", id: "neatness", grade: "A" });
    expect(state.skills.neatness).toBeNull();
  });

  it("loads a full sample and clears back to a blank sheet", () => {
    const sample = reduceSheet(emptySheet(), { type: "loadSample" });
    expect(sample.name).toBe("Amina Yusuf");
    expect(sample.subjects).toHaveLength(SUBJECTS.length);
    expect(sample.subjects.every((row) => row.ca !== "" || row.exam !== "")).toBe(true);
    const cleared = reduceSheet(sample, { type: "clear" });
    expect(cleared).toEqual(emptySheet());
  });

  it("keeps sample totals inside the printed grade bands", () => {
    for (const row of sampleSheet().subjects) {
      const total = subjectTotal(row.ca, row.exam);
      expect(total).not.toBeNull();
      expect(gradeForScore(total as number)?.key).toBe(row.remark);
    }
  });
});
