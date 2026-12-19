import { normalizeSheet } from "../domain/sheet";
import type { SheetState } from "../domain/types";
import { normalizeConfig, normalizeRecord, type Draft, type SchoolConfig, type StudentRecord } from "./records";

const DRAFT_KEY = "nuryn-draft-v1";
const CONFIG_KEY = "nuryn-config-v1";
const RECORDS_KEY = "nuryn-records-v1";

export type StoredDraft = Draft & { savedAt: string };

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or private mode: IndexedDB still receives the same write */
  }
}

export function readLocalDraft(): StoredDraft | null {
  const value = readJson<StoredDraft>(DRAFT_KEY);
  if (!value?.sheet) return null;
  return {
    ...value,
    sheet: normalizeSheet(value.sheet),
  };
}

export function writeLocalDraft(sheet: SheetState, editingId: string | null): StoredDraft {
  const draft: StoredDraft = { sheet, editingId, savedAt: new Date().toISOString() };
  writeJson(DRAFT_KEY, draft);
  return draft;
}

export function clearLocalDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

export function readLocalConfig(): SchoolConfig | null {
  const value = readJson<Partial<SchoolConfig>>(CONFIG_KEY);
  return value ? normalizeConfig(value) : null;
}

export function writeLocalConfig(config: SchoolConfig) {
  writeJson(CONFIG_KEY, normalizeConfig(config));
}

export function readLocalRecords(): StudentRecord[] {
  const raw = readJson<Array<Partial<StudentRecord> & { id: string }>>(RECORDS_KEY);
  if (!Array.isArray(raw)) return [];
  return raw.filter((row) => row && typeof row.id === "string").map((row) => normalizeRecord(row));
}

export function writeLocalRecords(records: StudentRecord[]) {
  writeJson(RECORDS_KEY, records);
}

export function clearLocalPersistence() {
  try {
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(CONFIG_KEY);
    localStorage.removeItem(RECORDS_KEY);
  } catch {
    /* ignore */
  }
}
