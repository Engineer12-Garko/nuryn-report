import { describe, expect, it } from "vitest";
import { arrowScoreField, nextScoreField, pdfFilename, previousScoreField, resultsZipName, shouldAutoAdvance, uniquePdfNames } from "./navigation";

describe("score navigation", () => {
  it("walks all 23 CA fields and then into Exam 1", () => {
    let cursor: { index: number; part: "ca" | "exam" } = { index: 0, part: "ca" };
    for (let step = 0; step < 22; step += 1) {
      const next = nextScoreField(cursor.index, cursor.part);
      expect(next).not.toBe("save");
      cursor = next as typeof cursor;
    }
    expect(cursor).toEqual({ index: 22, part: "ca" });
    expect(nextScoreField(22, "ca")).toEqual({ index: 0, part: "exam" });
  });

  it("opens save only after the last exam", () => {
    expect(nextScoreField(21, "exam")).toEqual({ index: 22, part: "exam" });
    expect(nextScoreField(22, "exam")).toBe("save");
  });

  it("Shift+Enter returns from Exam 1 to the last CA field", () => {
    expect(previousScoreField(0, "exam")).toEqual({ index: 22, part: "ca" });
    expect(previousScoreField(0, "ca")).toBe("name");
  });

  it("arrows move to the neighbouring score cell", () => {
    expect(arrowScoreField(3, "ca", "ArrowRight")).toEqual({ index: 3, part: "exam" });
    expect(arrowScoreField(3, "exam", "ArrowLeft")).toEqual({ index: 3, part: "ca" });
    expect(arrowScoreField(3, "ca", "ArrowDown")).toEqual({ index: 4, part: "ca" });
    expect(arrowScoreField(0, "ca", "ArrowUp")).toBeNull();
  });
});

describe("shouldAutoAdvance", () => {
  it("advances on a valid second digit and refuses invalid pairs, paste, and delete", () => {
    expect(shouldAutoAdvance("2", "25", 40)).toBe(true);
    expect(shouldAutoAdvance("4", "40", 40)).toBe(true);
    expect(shouldAutoAdvance("6", "60", 60)).toBe(true);
    expect(shouldAutoAdvance("4", "45", 40)).toBe(false);
    expect(shouldAutoAdvance("7", "75", 60)).toBe(false);
    expect(shouldAutoAdvance("", "25", 40)).toBe(false);
    expect(shouldAutoAdvance("25", "2", 40)).toBe(false);
    expect(shouldAutoAdvance("2", "2.5", 40)).toBe(false);
    expect(shouldAutoAdvance("8", "8", 40)).toBe(false);
  });
});

describe("pdfFilename", () => {
  it("preserves spaces and strips illegal filename characters", () => {
    expect(pdfFilename("Amina  Yusuf")).toBe("Amina  Yusuf.pdf");
    expect(pdfFilename('Amina/Yusuf:Jr')).toBe("AminaYusufJr.pdf");
    expect(pdfFilename("   ")).toBe("student.pdf");
  });
});

describe("export names", () => {
  it("deduplicates shared student names and builds the class zip name", () => {
    expect(uniquePdfNames(["Amina Yusuf.pdf", "Bala Musa.pdf", "Amina Yusuf.pdf"])).toEqual([
      "Amina Yusuf.pdf",
      "Bala Musa.pdf",
      "Amina Yusuf (2).pdf",
    ]);
    expect(resultsZipName("Nursery 2", "Third Term")).toBe("Nursery 2 - Third Term Results.zip");
    expect(resultsZipName("", "")).toBe("Results.zip");
    expect(resultsZipName("Nursery/2", "Third:Term")).toBe("Nursery2 - ThirdTerm Results.zip");
  });
});
