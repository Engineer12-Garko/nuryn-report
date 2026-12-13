import { gradeForScore, overallPercentage, overallTotal, subjectTotal } from "../domain/grades";
import type { SheetState } from "../domain/types";
import { SUBJECTS } from "../domain/subjects";
import type { GradeLetter } from "../domain/types";

export type SchoolConfig = {
  className: string;
  term: string;
  classHighest: string;
  nextTermBegins: string;
};

export const EMPTY_CONFIG: SchoolConfig = {
  className: "",
  term: "",
  classHighest: "",
  nextTermBegins: "",
};

export type StoredSubject = {
  subject: string;
  ca: string;
  exam: string;
  total: number | null;
  grande: string;
  remark: string;
  pen: string;
  color: string;
};

export type StudentRecord = {
  id: string;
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

export function sheetToRecord(sheet: SheetState, id: string, createdAt: string): StudentRecord {
  const subjects: StoredSubject[] = sheet.subjects.map((entry, index) => {
    const total = subjectTotal(entry.ca, entry.exam);
    const band = total == null ? null : gradeForScore(total);
    return {
      subject: SUBJECTS[index],
      ca: entry.ca,
      exam: entry.exam,
      total,
      grande: band?.grande ?? "",
      remark: band?.key ?? "",
      pen: band?.pen ?? "",
      color: band?.color ?? "",
    };
  });
  const aggregate = overallTotal(subjects.map((row) => row.total));
  const percentage = overallPercentage(aggregate);
  const overall = percentage == null ? null : gradeForScore(percentage);
  return {
    id,
    name: sheet.name,
    className: sheet.className,
    term: sheet.term,
    classHighest: sheet.classHighest,
    nextTermBegins: sheet.nextTermBegins,
    subjects,
    skills: { ...sheet.skills },
    teacherRemark: sheet.teacherRemark,
    attendance: sheet.attendance,
    headTeacherRemark: sheet.headTeacherRemark,
    aggregate,
    percentage,
    overallRemark: overall?.key ?? "",
    overallPen: overall?.pen ?? "",
    createdAt,
    updatedAt: new Date().toISOString(),
  };
}

export function recordToSheet(record: StudentRecord): SheetState {
  return {
    name: record.name,
    className: record.className,
    term: record.term,
    remark: record.overallRemark,
    classHighest: record.classHighest,
    subjects: record.subjects.map((row) => ({
      ca: row.ca,
      exam: row.exam,
      remark: row.remark,
      remarkEdited: false,
    })),
    skills: { ...record.skills } as Record<string, GradeLetter | null>,
    teacherRemark: record.teacherRemark,
    attendance: record.attendance,
    headTeacherRemark: record.headTeacherRemark,
    nextTermBegins: record.nextTermBegins,
  };
}

export function sameStudentSlot(record: StudentRecord, sheet: SheetState): boolean {
  return record.name === sheet.name && record.className === sheet.className && record.term === sheet.term;
}
