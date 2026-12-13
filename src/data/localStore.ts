import type { Draft, SchoolConfig, StudentRecord } from "./records";
import type { SheetState } from "../domain/types";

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
  return value;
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
  return readJson<SchoolConfig>(CONFIG_KEY);
}

export function writeLocalConfig(config: SchoolConfig) {
  writeJson(CONFIG_KEY, config);
}

export function readLocalRecords(): StudentRecord[] {
  return readJson<StudentRecord[]>(RECORDS_KEY) ?? [];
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
