import { CA_MAX, EXAM_MAX, commitScore, sanitizeScoreInput, suggestedRemark } from "./grades";
import { SKILLS, SUBJECTS } from "./subjects";
import type { BottomField, GradeLetter, SheetState, StudentField, SubjectEntry } from "./types";

function blankSubject(): SubjectEntry {
  return { ca: "", exam: "", remark: "", remarkEdited: false };
}

export function emptySheet(): SheetState {
  return {
    name: "",
    className: "",
    term: "",
    remark: "",
    classHighest: "",
    subjects: SUBJECTS.map(() => blankSubject()),
    skills: Object.fromEntries(SKILLS.map((skill) => [skill.id, null])) as SheetState["skills"],
    teacherRemark: "",
    attendance: "",
    headTeacherRemark: "",
    nextTermBegins: "",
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

export function sampleSheet(): SheetState {
  const sheet = emptySheet();
  sheet.name = "Amina Yusuf";
  sheet.className = "Nursery 2";
  sheet.term = "Third Term";
  sheet.remark = "Promoted";
  sheet.classHighest = "98";
  sheet.subjects = SAMPLE_MARKS.map(([ca, exam]) => ({
    ca,
    exam,
    remark: suggestedRemark(ca, exam),
    remarkEdited: false,
  }));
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
  | { type: "loadSample" }
  | { type: "clear" }
  | { type: "replace"; sheet: SheetState }
  | {
      type: "applyConfig";
      config: { className: string; term: string; classHighest: string; nextTermBegins: string };
    }
  | { type: "resetStudent" };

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

/** Student entries only. Class, term, highest score, and next-term date stay out of this check. */
export function hasUnsavedStudentWork(sheet: SheetState, baseline: SheetState | null): boolean {
  if (baseline) return studentFingerprint(sheet) !== studentFingerprint(baseline);
  return studentFingerprint(sheet) !== studentFingerprint(emptySheet());
}

export function reduceSheet(state: SheetState, action: SheetAction): SheetState {
  switch (action.type) {
    case "student":
      return { ...state, [action.field]: action.value };
    case "score": {
      const subjects = state.subjects.slice();
      const current = subjects[action.index];
      subjects[action.index] = withSuggestion({
        ...current,
        [action.part]: sanitizeScoreInput(action.value),
      });
      return { ...state, subjects };
    }
    case "replace":
      return action.sheet;
    case "applyConfig":
      return {
        ...state,
        className: action.config.className,
        term: action.config.term,
        classHighest: action.config.classHighest,
        nextTermBegins: action.config.nextTermBegins,
      };
    case "resetStudent": {
      const fresh = emptySheet();
      return {
        ...fresh,
        className: state.className,
        term: state.term,
        classHighest: state.classHighest,
        nextTermBegins: state.nextTermBegins,
      };
    }
    case "blurScore": {
      const max = action.part === "ca" ? CA_MAX : EXAM_MAX;
      const subjects = state.subjects.slice();
      const current = subjects[action.index];
      subjects[action.index] = withSuggestion({
        ...current,
        [action.part]: commitScore(current[action.part], max),
      });
      return { ...state, subjects };
    }
    case "subjectRemark": {
      const subjects = state.subjects.slice();
      const current = subjects[action.index];
      subjects[action.index] = {
        ...current,
        remark: action.value,
        remarkEdited: action.value.trim() !== "",
      };
      return { ...state, subjects };
    }
    case "skill": {
      const current = state.skills[action.id] ?? null;
      return {
        ...state,
        skills: {
          ...state.skills,
          [action.id]: current === action.grade ? null : action.grade,
        },
      };
    }
    case "bottom":
      return { ...state, [action.field]: action.value };
    case "loadSample":
      return sampleSheet();
    case "clear":
      return emptySheet();
    default:
      return state;
  }
}
