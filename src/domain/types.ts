import type { TemplateId } from "./templates";

export type GradeLetter = "A" | "B" | "C" | "D";

export type PenName = "Red" | "Blue" | "Green" | "Black";

export type GradeBand = {
  min: number;
  max: number;
  pen: PenName;
  /** sRGB resolved from the PDF's ICC CMYK pen color. */
  color: string;
  grande: "F" | "D" | "C" | "B" | "A";
  key: string;
};

export type SubjectEntry = {
  ca: string;
  exam: string;
  remark: string;
  /** When true, score changes leave the remark text alone. */
  remarkEdited: boolean;
};

export type SheetState = {
  templateId: TemplateId;
  name: string;
  className: string;
  term: string;
  classHighest: string;
  subjects: SubjectEntry[];
  skills: Record<string, GradeLetter | null>;
  teacherRemark: string;
  attendance: string;
  headTeacherRemark: string;
  nextTermBegins: string;
};

export type StudentField = "name" | "className" | "term" | "classHighest";

export type BottomField = "teacherRemark" | "attendance" | "headTeacherRemark" | "nextTermBegins";
