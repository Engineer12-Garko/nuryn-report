import { describe, expect, it } from "vitest";
import { emptySheet, hasUnsavedStudentWork, reduceSheet } from "./sheet";

describe("hasUnsavedStudentWork", () => {
  it("ignores class, term, highest score, and next term, and notices student entries", () => {
    const configured = reduceSheet(emptySheet(), {
      type: "applyConfig",
      config: { className: "Nursery 2", term: "Third Term", classHighest: "98", nextTermBegins: "Monday" },
    });
    expect(hasUnsavedStudentWork(configured, null)).toBe(false);
    const named = reduceSheet(configured, { type: "student", field: "name", value: "Amina Yusuf" });
    expect(hasUnsavedStudentWork(named, null)).toBe(true);
    expect(hasUnsavedStudentWork(named, named)).toBe(false);
    const scored = reduceSheet(named, { type: "score", index: 0, part: "ca", value: "12" });
    expect(hasUnsavedStudentWork(scored, named)).toBe(true);
  });
});
