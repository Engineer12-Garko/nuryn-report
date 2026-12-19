import { gradeForScore, overallGrade, subjectTotal } from "../domain/grades";
import { normalizeSheet } from "../domain/sheet";
import { DEFAULT_TEMPLATE_ID, getTemplate, resolveTemplateId, type TemplateId } from "../domain/templates";
import type { GradeLetter, SheetState } from "../domain/types";

export type SchoolConfig = {
  className: string;
  term: string;
  classHighest: string;
  nextTermBegins: string;
  defaultTemplateId: TemplateId;
};

export const EMPTY_CONFIG: SchoolConfig = {
  className: "",
  term: "",
  classHighest: "",
  nextTermBegins: "",
  defaultTemplateId: DEFAULT_TEMPLATE_ID,
};

export type StoredSubject = {
  subject: string;
  ca: string;
  exam: string;
  total: number | null;
  grande: string;
  remark: string;
  remarkEdited?: boolean;
  pen: string;
  color: string;
};

export type StudentRecord = {
  id: string;
  templateId: TemplateId;
  name: string;
  className: string;
  term: string;
  classHighest: string;
  nextTermBegins: string;
  subjects: StoredSubject[];
  skills: SheetState["skills"];
  teacherRemark: string;
  attendance: string;
  headTeacherRemark: string;
  aggregate: number | null;
  percentage: number | null;
  overallRemark: string;
  overallPen: string;
  createdAt: string;
  updatedAt: string;
};

export type Draft = {
  sheet: SheetState;
  editingId: string | null;
  savedAt?: string;
};

export function normalizeConfig(raw: Partial<SchoolConfig> | null | undefined): SchoolConfig {
  if (!raw || typeof raw !== "object") return { ...EMPTY_CONFIG };
  return {
    className: typeof raw.className === "string" ? raw.className : "",
    term: typeof raw.term === "string" ? raw.term : "",
    classHighest: typeof raw.classHighest === "string" ? raw.classHighest : "",
    nextTermBegins: typeof raw.nextTermBegins === "string" ? raw.nextTermBegins : "",
    defaultTemplateId: resolveTemplateId(raw.defaultTemplateId),
  };
}

export function isRecordLike(value: unknown): value is Partial<StudentRecord> & { id: string } {
  return Boolean(value && typeof value === "object" && typeof (value as { id?: unknown }).id === "string" && (value as { id: string }).id.length > 0);
}

/**
 * Migrate legacy records without templateId to 23-subjects, match stored
 * subjects by subject name (with positional fallback), and ensure
 * subjects.length matches the resolved template without crashing.
 */
export function normalizeRecord(raw: Partial<StudentRecord> & { id: string }): StudentRecord {
  const template = getTemplate(raw.templateId);
  const incoming = Array.isArray(raw.subjects) ? raw.subjects : [];
  const byName = new Map<string, StoredSubject>();
  for (const item of incoming) {
    if (item && typeof item === "object" && typeof item.subject === "string" && item.subject && !byName.has(item.subject)) {
      byName.set(item.subject, item);
    }
  }

  const subjects: StoredSubject[] = template.subjects.map((subjectName, index) => {
    const row = byName.get(subjectName) ?? incoming[index];
    const ca = typeof row?.ca === "string" ? row.ca : "";
    const exam = typeof row?.exam === "string" ? row.exam : "";
    const total = subjectTotal(ca, exam);
    const band = total == null ? null : gradeForScore(total);
    const remark = typeof row?.remark === "string" ? row.remark : (band?.key ?? "");
    const remarkEdited =
      typeof row?.remarkEdited === "boolean"
        ? row.remarkEdited
        : remark !== "" && remark !== (band?.key ?? "");
    return {
      subject: subjectName,
      ca,
      exam,
      total,
      grande: band?.grande ?? "",
      remark,
      remarkEdited,
      pen: band?.pen ?? "",
      color: band?.color ?? "",
    };
  });

  const overall = overallGrade(subjects.map((row) => row.total), template.subjectCount);

  return {
    id: raw.id,
    templateId: template.id,
    name: typeof raw.name === "string" ? raw.name : "",
    className: typeof raw.className === "string" ? raw.className : "",
    term: typeof raw.term === "string" ? raw.term : "",
    classHighest: typeof raw.classHighest === "string" ? raw.classHighest : "",
    nextTermBegins: typeof raw.nextTermBegins === "string" ? raw.nextTermBegins : "",
    subjects,
    skills: (raw.skills && typeof raw.skills === "object" ? { ...raw.skills } : {}) as SheetState["skills"],
    teacherRemark: typeof raw.teacherRemark === "string" ? raw.teacherRemark : "",
    attendance: typeof raw.attendance === "string" ? raw.attendance : "",
    headTeacherRemark: typeof raw.headTeacherRemark === "string" ? raw.headTeacherRemark : "",
    aggregate: overall.aggregate,
    percentage: overall.percentage,
    overallRemark: overall.band?.key ?? "",
    overallPen: overall.band?.pen ?? "",
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
  };
}

/** Merge two record lists per record id (last-write-wins via updatedAt). */
export function mergeRecords(local: StudentRecord[], stored: StudentRecord[]): StudentRecord[] {
  const map = new Map<string, StudentRecord>();
  for (const row of stored) {
    if (isRecordLike(row)) map.set(row.id, normalizeRecord(row));
  }
  for (const row of local) {
    if (!isRecordLike(row)) continue;
    const normalized = normalizeRecord(row);
    const existing = map.get(normalized.id);
    if (!existing || normalized.updatedAt >= existing.updatedAt) {
      map.set(normalized.id, normalized);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function sheetToRecord(sheet: SheetState, id: string, createdAt: string): StudentRecord {
  const normalized = normalizeSheet(sheet);
  const template = getTemplate(normalized.templateId);
  const subjects: StoredSubject[] = template.subjects.map((subjectName, index) => {
    const entry = normalized.subjects[index];
    const total = subjectTotal(entry.ca, entry.exam);
    const band = total == null ? null : gradeForScore(total);
    return {
      subject: subjectName,
      ca: entry.ca,
      exam: entry.exam,
      total,
      grande: band?.grande ?? "",
      remark: entry.remarkEdited ? entry.remark : (band?.key ?? ""),
      remarkEdited: entry.remarkEdited,
      pen: band?.pen ?? "",
      color: band?.color ?? "",
    };
  });
  const overall = overallGrade(subjects.map((row) => row.total), template.subjectCount);
  return {
    id,
    templateId: template.id,
    name: normalized.name,
    className: normalized.className,
    term: normalized.term,
    classHighest: normalized.classHighest,
    nextTermBegins: normalized.nextTermBegins,
    subjects,
    skills: { ...normalized.skills },
    teacherRemark: normalized.teacherRemark,
    attendance: normalized.attendance,
    headTeacherRemark: normalized.headTeacherRemark,
    aggregate: overall.aggregate,
    percentage: overall.percentage,
    overallRemark: overall.band?.key ?? "",
    overallPen: overall.band?.pen ?? "",
    createdAt,
    updatedAt: new Date().toISOString(),
  };
}

export function recordToSheet(record: StudentRecord): SheetState {
  const normalized = normalizeRecord(record);
  return normalizeSheet({
    templateId: normalized.templateId,
    name: normalized.name,
    className: normalized.className,
    term: normalized.term,
    classHighest: normalized.classHighest,
    subjects: normalized.subjects.map((row) => {
      const total = subjectTotal(row.ca, row.exam);
      const band = total == null ? null : gradeForScore(total);
      const remarkEdited =
        typeof row.remarkEdited === "boolean"
          ? row.remarkEdited
          : row.remark !== "" && row.remark !== (band?.key ?? "");
      return {
        ca: row.ca,
        exam: row.exam,
        remark: row.remark,
        remarkEdited,
      };
    }),
    skills: { ...normalized.skills } as Record<string, GradeLetter | null>,
    teacherRemark: normalized.teacherRemark,
    attendance: normalized.attendance,
    headTeacherRemark: normalized.headTeacherRemark,
    nextTermBegins: normalized.nextTermBegins,
  }, normalized.templateId);
}

export function sameStudentSlot(record: StudentRecord, sheet: SheetState): boolean {
  const norm = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
  return (
    norm(record.name) === norm(sheet.name) &&
    norm(record.className) === norm(sheet.className) &&
    norm(record.term) === norm(sheet.term)
  );
}
