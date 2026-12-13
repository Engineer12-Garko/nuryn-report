import type { Draft, SchoolConfig, StudentRecord } from "./records";
import { EMPTY_CONFIG } from "./records";

const DB_NAME = "nuryn-assessment";
const DB_VERSION = 1;

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, DB_VERSION);
    open.onupgradeneeded = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("config")) db.createObjectStore("config");
      if (!db.objectStoreNames.contains("records")) db.createObjectStore("records", { keyPath: "id" });
      if (!db.objectStoreNames.contains("draft")) db.createObjectStore("draft");
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

export function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

export async function loadConfig(): Promise<SchoolConfig> {
  const db = await openDb();
  try {
    const value = await request(db.transaction("config").objectStore("config").get("school"));
    return value ? { ...EMPTY_CONFIG, ...(value as SchoolConfig) } : { ...EMPTY_CONFIG };
  } finally {
    db.close();
  }
}

export async function saveConfig(config: SchoolConfig): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("config", "readwrite").objectStore("config").put(config, "school"));
  } finally {
    db.close();
  }
}

export async function listRecords(): Promise<StudentRecord[]> {
  const db = await openDb();
  try {
    const rows = (await request(db.transaction("records").objectStore("records").getAll())) as StudentRecord[];
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } finally {
    db.close();
  }
}

export async function saveRecord(record: StudentRecord): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("records", "readwrite").objectStore("records").put(record));
  } finally {
    db.close();
  }
}

export async function loadDraft(): Promise<Draft | null> {
  const db = await openDb();
  try {
    const value = await request(db.transaction("draft").objectStore("draft").get("current"));
    return (value as Draft | undefined) ?? null;
  } finally {
    db.close();
  }
}

export async function saveDraft(draft: Draft): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("draft", "readwrite").objectStore("draft").put(draft, "current"));
  } finally {
    db.close();
  }
}

export async function clearDraft(): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("draft", "readwrite").objectStore("draft").delete("current"));
  } finally {
    db.close();
  }
}
