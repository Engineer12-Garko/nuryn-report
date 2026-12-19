import { CA_MAX, EXAM_MAX, commitScore, sanitizeScoreInput, suggestedRemark } from "./grades";
import { SKILLS } from "./subjects";
import { DEFAULT_TEMPLATE_ID, getTemplate, resolveTemplateId, type TemplateId } from "./templates";
import type { BottomField, GradeLetter, SheetState, StudentField, SubjectEntry } from "./types";

function blankSubject(): SubjectEntry {
  return { ca: "", exam: "", remark: "", remarkEdited: false };
}

function blankSkills(): SheetState["skills"] {
  return Object.fromEntries(SKILLS.map((skill) => [skill.id, null])) as SheetState["skills"];
}

export function emptySheet(templateId: TemplateId = DEFAULT_TEMPLATE_ID): SheetState {
  const template = getTemplate(templateId);
  return {
    templateId: template.id,
    name: "",
    className: "",
    term: "",
    classHighest: "",
    subjects: template.subjects.map(() => blankSubject()),
    skills: blankSkills(),
    teacherRemark: "",
    attendance: "",
    headTeacherRemark: "",
    nextTermBegins: "",
  };
}

/**
 * Normalize a persisted or legacy sheet against its resolved template so
 * missing templateId migrates to 23-subjects and mismatched subject lengths
 * recover gracefully without crashing.
 */
export function normalizeSheet(
  raw: Partial<SheetState> | null | undefined,
  fallbackTemplateId: TemplateId = DEFAULT_TEMPLATE_ID,
): SheetState {
  const template = getTemplate(raw?.templateId ?? fallbackTemplateId);
  const base = emptySheet(template.id);
  if (!raw || typeof raw !== "object") return base;

  const incomingSubjects = Array.isArray(raw.subjects) ? raw.subjects : [];
  const subjects: SubjectEntry[] = template.subjects.map((_, index) => {
    const item = incomingSubjects[index];
    if (!item || typeof item !== "object") return blankSubject();
    return {
      ca: typeof item.ca === "string" ? item.ca : "",
      exam: typeof item.exam === "string" ? item.exam : "",
      remark: typeof item.remark === "string" ? item.remark : "",
      remarkEdited: Boolean(item.remarkEdited),
    };
  });

  const skills = blankSkills();
  if (raw.skills && typeof raw.skills === "object") {
    for (const skill of SKILLS) {
      const value = raw.skills[skill.id];
      skills[skill.id] = value === "A" || value === "B" || value === "C" || value === "D" ? value : null;
    }
  }

  return {
    templateId: template.id,
    name: typeof raw.name === "string" ? raw.name : "",
    className: typeof raw.className === "string" ? raw.className : "",
    term: typeof raw.term === "string" ? raw.term : "",
    classHighest: typeof raw.classHighest === "string" ? raw.classHighest : "",
    subjects,
    skills,
    teacherRemark: typeof raw.teacherRemark === "string" ? raw.teacherRemark : "",
    attendance: typeof raw.attendance === "string" ? raw.attendance : "",
    headTeacherRemark: typeof raw.headTeacherRemark === "string" ? raw.headTeacherRemark : "",
    nextTermBegins: typeof raw.nextTermBegins === "string" ? raw.nextTermBegins : "",
  };
}

const SAMPLE_MARKS: Array<[string, string]> = [
  ["12", "8"],
  ["18", "22"],
  ["22", "30"],
  ["28", "36"],
  ["40", "55"],
  ["8", "16"],
  ["16", "25"],
  ["30", "25"],
  ["32", "30"],
  ["38", "42"],
  ["0", "20"],
  ["20", "20"],
  ["24", "32"],
  ["36", "30"],
  ["40", "60"],
  ["14", "10"],
  ["19", "28"],
  ["21", "34"],
  ["27", "38"],
  ["35", "45"],
  ["11", "9"],
  ["40", "9"],
  ["30", "40"],
];

const SAMPLE_SKILLS: GradeLetter[] = ["A", "B", "A", "C", "D", "B"];

export function sampleSheet(templateId: TemplateId = DEFAULT_TEMPLATE_ID): SheetState {
  const template = getTemplate(templateId);
  const sheet = emptySheet(template.id);
  sheet.name = "Amina Yusuf";
  sheet.className = template.id === "18-subjects" ? "Primary 3" : "Nursery 2";
  sheet.term = "Third Term";
  sheet.classHighest = template.id === "18-subjects" ? "1540" : "1890";
  sheet.subjects = template.subjects.map((_, index) => {
    const [ca, exam] = SAMPLE_MARKS[index % SAMPLE_MARKS.length];
    return {
      ca,
      exam,
      remark: suggestedRemark(ca, exam),
      remarkEdited: false,
    };
  });
  SKILLS.forEach((skill, index) => {
    sheet.skills[skill.id] = SAMPLE_SKILLS[index];
  });
  sheet.teacherRemark = "Amina is cheerful and tries hard in class.";
  sheet.attendance = "92 out of 100";
  sheet.headTeacherRemark = "Promoted to the next class. Well done.";
  sheet.nextTermBegins = "Monday, 12 January 2026";
  return sheet;
}

export type SheetAction =
  | { type: "student"; field: StudentField; value: string }
  | { type: "score"; index: number; part: "ca" | "exam"; value: string }
  | { type: "blurScore"; index: number; part: "ca" | "exam" }
  | { type: "subjectRemark"; index: number; value: string }
  | { type: "skill"; id: string; grade: GradeLetter }
  | { type: "bottom"; field: BottomField; value: string }
  | { type: "loadSample"; templateId?: TemplateId }
  | { type: "clear"; templateId?: TemplateId }
  | { type: "replace"; sheet: SheetState }
  | {
      type: "applyConfig";
      config: { className: string; term: string; classHighest: string; nextTermBegins: string };
    }
  | { type: "resetStudent"; templateId?: TemplateId };

function withSuggestion(entry: SubjectEntry): SubjectEntry {
  if (entry.remarkEdited) return entry;
  return { ...entry, remark: suggestedRemark(entry.ca, entry.exam) };
}

function studentFingerprint(sheet: SheetState): string {
  return JSON.stringify({
    name: sheet.name,
    subjects: sheet.subjects,
    skills: sheet.skills,
    teacherRemark: sheet.teacherRemark,
    attendance: sheet.attendance,
    headTeacherRemark: sheet.headTeacherRemark,
  });
}

function recordFingerprint(sheet: SheetState): string {
  return JSON.stringify({
    name: sheet.name,
    className: sheet.className,
    term: sheet.term,
    classHighest: sheet.classHighest,
    nextTermBegins: sheet.nextTermBegins,
    subjects: sheet.subjects,
    skills: sheet.skills,
    teacherRemark: sheet.teacherRemark,
    attendance: sheet.attendance,
    headTeacherRemark: sheet.headTeacherRemark,
  });
}

/**
 * For an unsaved new sheet, only student entries mark it dirty (configured class/term stay clean).
 * For an open saved student, config field edits are also tracked against the saved baseline (#10).
 */
export function hasUnsavedStudentWork(sheet: SheetState, baseline: SheetState | null): boolean {
  if (baseline) return recordFingerprint(sheet) !== recordFingerprint(baseline);
  return studentFingerprint(sheet) !== studentFingerprint(emptySheet(sheet.templateId));
}

export function reduceSheet(state: SheetState, action: SheetAction): SheetState {
  switch (action.type) {
    case "student":
      return { ...state, [action.field]: action.value };
    case "score": {
      if (action.index < 0 || action.index >= state.subjects.length) return state;
      const subjects = state.subjects.slice();
      const current = subjects[action.index];
      subjects[action.index] = withSuggestion({
        ...current,
        [action.part]: sanitizeScoreInput(action.value),
      });
      return { ...state, subjects };
    }
    case "replace":
      return normalizeSheet(action.sheet);
    case "applyConfig":
      return {
        ...state,
        className: action.config.className,
        term: action.config.term,
        classHighest: action.config.classHighest,
        nextTermBegins: action.config.nextTermBegins,
      };
    case "resetStudent": {
      const nextTemplateId = resolveTemplateId(action.templateId ?? state.templateId);
      const fresh = emptySheet(nextTemplateId);
      return {
        ...fresh,
        className: state.className,
        term: state.term,
        classHighest: state.classHighest,
        nextTermBegins: state.nextTermBegins,
      };
    }
    case "blurScore": {
      if (action.index < 0 || action.index >= state.subjects.length) return state;
      const subjects = state.subjects.slice();
      const current = subjects[action.index];
      const max = action.part === "ca" ? CA_MAX : EXAM_MAX;
      subjects[action.index] = withSuggestion({
        ...current,
        [action.part]: commitScore(current[action.part], max),
      });
      return { ...state, subjects };
    }
    case "subjectRemark": {
      if (action.index < 0 || action.index >= state.subjects.length) return state;
      const subjects = state.subjects.slice();
      const trimmed = action.value.trim();
      subjects[action.index] = {
        ...subjects[action.index],
        remark: action.value,
        remarkEdited: trimmed !== "",
      };
      return { ...state, subjects };
    }
    case "skill":
      return {
        ...state,
        skills: {
          ...state.skills,
          [action.id]: state.skills[action.id] === action.grade ? null : action.grade,
        },
      };
    case "bottom":
      return { ...state, [action.field]: action.value };
    case "loadSample":
      return sampleSheet(resolveTemplateId(action.templateId ?? state.templateId));
    case "clear":
      return emptySheet(resolveTemplateId(action.templateId ?? state.templateId));
  }
}
