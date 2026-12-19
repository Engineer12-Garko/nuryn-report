import { describe, expect, it } from "vitest";
import { normalizeConfig, normalizeRecord, recordToSheet, sheetToRecord, type StudentRecord } from "../data/records";
import { arrowScoreField, nextScoreField, previousScoreField } from "../entry/navigation";
import { aggregateMaxFor, gradeForScore, overallPercentage } from "./grades";
import { emptySheet, hasUnsavedStudentWork, normalizeSheet, reduceSheet, sampleSheet } from "./sheet";
import { DEFAULT_TEMPLATE_ID, SUBJECTS_18, TEMPLATES, getTemplate, resolveTemplateId } from "./templates";

describe("template registry", () => {
  it("registers 23-subject and 18-subject templates with matching geometry", () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(["23-subjects", "18-subjects"]);
    for (const template of TEMPLATES) {
      expect(template.subjectCount).toBe(template.subjects.length);
      expect(template.aggregateMax).toBe(template.subjects.length * 100);
      expect(template.geometry.rows).toHaveLength(template.subjectCount);
      expect(template.artwork.length).toBeGreaterThan(100_000);
    }
    expect(SUBJECTS_18[0]).toBe("Mathematics/Numeracy");
    expect(SUBJECTS_18[1]).toBe("English Lan./Litercy");
    expect(SUBJECTS_18[2]).toBe("Basic Sciene");
    expect(SUBJECTS_18[8]).toBe("Craetive Art");
    expect(SUBJECTS_18[17]).toBe("Grammar");
  });

  it("falls back to the default 23-subject template for unknown or missing ids", () => {
    expect(resolveTemplateId(undefined)).toBe(DEFAULT_TEMPLATE_ID);
    expect(resolveTemplateId("unknown-template")).toBe(DEFAULT_TEMPLATE_ID);
    expect(getTemplate("18-subjects").subjectCount).toBe(18);
  });
});

describe("template-aware grading & navigation", () => {
  it("uses 1800 as the percentage denominator for 18-subject sheets", () => {
    expect(aggregateMaxFor(18)).toBe(1800);
    expect(aggregateMaxFor(23)).toBe(2300);
    expect(overallPercentage(1800, 18)).toBe(100);
    expect(overallPercentage(1260, 18)).toBe(70);
    expect(gradeForScore(overallPercentage(1260, 18) as number)?.key).toBe("Excellent");
    expect(gradeForScore(overallPercentage(1260, 23) as number)?.key).toBe("Good");
  });

  it("navigates Enter, Shift+Enter, and arrows across 18 subjects", () => {
    expect(nextScoreField(17, "ca", 18)).toEqual({ index: 0, part: "exam" });
    expect(nextScoreField(17, "exam", 18)).toBe("save");
    expect(previousScoreField(0, "exam", 18)).toEqual({ index: 17, part: "ca" });
    expect(arrowScoreField(17, "exam", "ArrowDown", 18)).toBeNull();
    expect(arrowScoreField(17, "ca", "ArrowRight", 18)).toEqual({ index: 17, part: "exam" });
    expect(arrowScoreField(17, "exam", "ArrowRight", 18)).toBeNull();
  });
});

describe("legacy migration & record round-trip", () => {
  it("migrates legacy records, drafts, and configs without templateId to 23-subjects", () => {
    const legacyConfig = normalizeConfig({ className: "Nursery 1", term: "First Term" });
    expect(legacyConfig.defaultTemplateId).toBe("23-subjects");

    const legacySheet = normalizeSheet({
      name: "Musa Ibrahim",
      subjects: [{ ca: "25", exam: "45", remark: "Excellent", remarkEdited: false }],
    });
    expect(legacySheet.templateId).toBe("23-subjects");
    expect(legacySheet.subjects).toHaveLength(23);
    expect(legacySheet.subjects[0].ca).toBe("25");
    expect(legacySheet.subjects[22].ca).toBe("");

    const legacyRecord = normalizeRecord({
      id: "legacy-1",
      name: "Fatima Bello",
      className: "Nursery 2",
      term: "Second Term",
      subjects: [
        {
          subject: "Identification of Alphabet",
          ca: "30",
          exam: "50",
          total: 80,
          grande: "A",
          remark: "Excellent",
          pen: "Black",
          color: "#231f20",
        },
      ],
    } as unknown as StudentRecord);
    expect(legacyRecord.templateId).toBe("23-subjects");
    expect(legacyRecord.subjects).toHaveLength(23);
    expect(legacyRecord.subjects[0].total).toBe(80);
  });

  it("recovers gracefully when an 18-subject draft has too many or too few rows", () => {
    const oversized = normalizeSheet({
      templateId: "18-subjects",
      name: "Sadiq",
      subjects: emptySheet("23-subjects").subjects,
    });
    expect(oversized.templateId).toBe("18-subjects");
    expect(oversized.subjects).toHaveLength(18);
  });

  it("round-trips both 18-subject and 23-subject records without data loss", () => {
    for (const templateId of ["23-subjects", "18-subjects"] as const) {
      const sheet = sampleSheet(templateId);
      const record = sheetToRecord(sheet, `rec-${templateId}`, "2026-12-19T00:00:00.000Z");
      expect(record.templateId).toBe(templateId);
      expect(record.subjects).toHaveLength(getTemplate(templateId).subjectCount);
      const restored = recordToSheet(record);
      expect(restored.templateId).toBe(templateId);
      expect(restored.subjects).toHaveLength(getTemplate(templateId).subjectCount);
      expect(restored.name).toBe(sheet.name);
      expect(restored.subjects[0].ca).toBe(sheet.subjects[0].ca);
      expect(restored.subjects[restored.subjects.length - 1].exam).toBe(
        sheet.subjects[sheet.subjects.length - 1].exam,
      );
      expect(hasUnsavedStudentWork(emptySheet(templateId), null)).toBe(false);
    }
  });

  it("resets student entries when switching template via resetStudent while keeping school config", () => {
    let state = emptySheet("23-subjects");
    state = reduceSheet(state, {
      type: "applyConfig",
      config: { className: "Primary 2", term: "First Term", classHighest: "95", nextTermBegins: "12 Jan" },
    });
    state = reduceSheet(state, { type: "student", field: "name", value: "Zainab" });
    const switched = reduceSheet(state, { type: "resetStudent", templateId: "18-subjects" });
    expect(switched.templateId).toBe("18-subjects");
    expect(switched.subjects).toHaveLength(18);
    expect(switched.name).toBe("");
    expect(switched.className).toBe("Primary 2");
    expect(switched.term).toBe("First Term");
  });
});

describe("custom subject remark persistence (#1)", () => {
  it("preserves custom subject remarks across save, reopen, and subsequent score edits", () => {
    let state = emptySheet("23-subjects");
    state = reduceSheet(state, { type: "score", index: 0, part: "ca", value: "30" });
    state = reduceSheet(state, { type: "score", index: 0, part: "exam", value: "5" });
    expect(state.subjects[0].remark).toBe("Poor");
    state = reduceSheet(state, { type: "subjectRemark", index: 0, value: "Needs practice" });
    // Remark typed before scores are entered is also preserved
    state = reduceSheet(state, { type: "subjectRemark", index: 1, value: "Absent during test" });

    const saved = sheetToRecord(state, "custom-remark-1", "2026-12-19T00:00:00.000Z");
    expect(saved.subjects[0].remark).toBe("Needs practice");
    expect(saved.subjects[0].remarkEdited).toBe(true);
    expect(saved.subjects[1].remark).toBe("Absent during test");
    expect(saved.subjects[1].remarkEdited).toBe(true);

    let reopened = recordToSheet(saved);
    expect(reopened.subjects[0].remark).toBe("Needs practice");
    expect(reopened.subjects[0].remarkEdited).toBe(true);
    expect(reopened.subjects[1].remark).toBe("Absent during test");

    reopened = reduceSheet(reopened, { type: "score", index: 0, part: "exam", value: "45" });
    expect(reopened.subjects[0].remark).toBe("Needs practice");
  });
});

describe("overall grading boundaries & multi-tab merge (#6, #7)", () => {
  it("does not assign an overall grade when subjects are still blank and rounds 919/2300 to 40% Fair", async () => {
    const { overallGrade, overallPercentage, gradeForScore } = await import("./grades");
    const partial = overallGrade([100, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null], 18);
    expect(partial.complete).toBe(false);
    expect(partial.aggregate).toBe(100);
    expect(partial.percentage).toBeNull();
    expect(partial.band).toBeNull();

    // 919 / 2300 = 39.9565...% -> rounds to 40% -> Fair (never 40% · Poor)
    expect(overallPercentage(919, 23)).toBe(40);
    expect(gradeForScore(overallPercentage(919, 23) as number)?.key).toBe("Fair");
  });

  it("merges records per id using last-write-wins instead of dropping records from another tab", async () => {
    const { mergeRecords } = await import("../data/records");
    const a = sheetToRecord(sampleSheet("23-subjects"), "id-a", "2026-12-19T08:00:00.000Z");
    const b = sheetToRecord(sampleSheet("18-subjects"), "id-b", "2026-12-19T08:05:00.000Z");
    a.updatedAt = "2026-12-19T09:00:00.000Z";
    b.updatedAt = "2026-12-19T08:30:00.000Z";
    const merged = mergeRecords([a], [b]);
    expect(merged.map((r) => r.id)).toEqual(["id-a", "id-b"]);
  });
});

describe("auto-advance leading zeros, config dirty check, ZIP names, subject-name matching (#9, #10, #12, #13)", () => {
  it("never auto-advances on leading zeros (#9)", async () => {
    const { shouldAutoAdvance } = await import("../entry/navigation");
    expect(shouldAutoAdvance("0", "0", 40)).toBe(false);
    expect(shouldAutoAdvance("0", "00", 40)).toBe(false);
    expect(shouldAutoAdvance("0", "04", 40)).toBe(false);
    expect(shouldAutoAdvance("0", "4", 40)).toBe(false);
    expect(shouldAutoAdvance("2", "25", 40)).toBe(true);
    expect(shouldAutoAdvance("4", "40", 40)).toBe(true);
    expect(shouldAutoAdvance("4", "45", 40)).toBe(false);
  });

  it("tracks config edits as dirty when editing a saved student (#10)", () => {
    const saved = sampleSheet("18-subjects");
    const edited = reduceSheet(saved, {
      type: "applyConfig",
      config: { className: "Primary 4", term: saved.term, classHighest: saved.classHighest, nextTermBegins: saved.nextTermBegins },
    });
    expect(hasUnsavedStudentWork(edited, saved)).toBe(true);
  });

  it("deduplicates Windows-colliding PDF filenames case-insensitively and strips trailing dots (#12)", async () => {
    const { pdfFilename, uniquePdfNames } = await import("../entry/navigation");
    expect(pdfFilename("Amina Yusuf...")).toBe("Amina Yusuf.pdf");
    expect(uniquePdfNames(["Amina Yusuf.pdf", "amina yusuf.pdf", "AMINA YUSUF.pdf"])).toEqual([
      "Amina Yusuf.pdf",
      "amina yusuf (2).pdf",
      "AMINA YUSUF (3).pdf",
    ]);
  });

  it("sets the UTF-8 general-purpose bit 0x0800 in generated ZIP archives (#12)", async () => {
    const { buildZip } = await import("../pdf/zip");
    const blob = await buildZip([{ name: "Kano – Hausa.pdf", blob: new Blob(["%PDF-1.4"]) }]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer);
    // Local file header flag at offset 6
    expect(view.getUint16(6, true) & 0x0800).toBe(0x0800);
  });

  it("matches stored subjects by subject name when reordered (#13)", () => {
    const sheet = sampleSheet("18-subjects");
    const record = sheetToRecord(sheet, "reordered-1", "2026-12-19T00:00:00.000Z");
    const reversed = { ...record, subjects: [...record.subjects].reverse() };
    const restored = recordToSheet(reversed);
    expect(restored.subjects[0].ca).toBe(sheet.subjects[0].ca);
    expect(restored.subjects[17].exam).toBe(sheet.subjects[17].exam);
  });
});
