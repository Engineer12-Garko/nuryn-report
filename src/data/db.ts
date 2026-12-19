import { normalizeSheet } from "../domain/sheet";
import { isRecordLike, normalizeConfig, normalizeRecord, type Draft, type SchoolConfig, type StudentRecord } from "./records";

const DB_NAME = "nuryn-assessment";
const DB_VERSION = 1;

const openConnections = new Set<IDBDatabase>();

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
    open.onsuccess = () => {
      const db = open.result;
      openConnections.add(db);
      db.onversionchange = () => {
        db.close();
        openConnections.delete(db);
      };
      resolve(db);
    };
    open.onerror = () => reject(open.error);
  });
}

function closeDb(db: IDBDatabase) {
  db.close();
  openConnections.delete(db);
}

export function deleteDatabase(): Promise<void> {
  for (const conn of openConnections) {
    conn.close();
  }
  openConnections.clear();
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error("Could not delete the database."));
    req.onblocked = () => reject(new Error("Close other tabs using this app before resetting data."));
  });
}

export async function loadConfig(): Promise<SchoolConfig> {
  const db = await openDb();
  try {
    const value = await request(db.transaction("config").objectStore("config").get("school"));
    return normalizeConfig(value as Partial<SchoolConfig> | undefined);
  } finally {
    closeDb(db);
  }
}

export async function saveConfig(config: SchoolConfig): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("config", "readwrite").objectStore("config").put(normalizeConfig(config), "school"));
  } finally {
    closeDb(db);
  }
}

export async function listRecords(): Promise<StudentRecord[]> {
  const db = await openDb();
  try {
    const rows = (await request(db.transaction("records").objectStore("records").getAll())) as unknown[];
    return rows
      .filter(isRecordLike)
      .map((row) => normalizeRecord(row))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } finally {
    closeDb(db);
  }
}

export async function saveRecord(record: StudentRecord): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("records", "readwrite").objectStore("records").put(normalizeRecord(record)));
  } finally {
    closeDb(db);
  }
}

export async function deleteRecord(id: string): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("records", "readwrite").objectStore("records").delete(id));
  } finally {
    closeDb(db);
  }
}

export async function loadDraft(): Promise<Draft | null> {
  const db = await openDb();
  try {
    const value = (await request(db.transaction("draft").objectStore("draft").get("current"))) as Draft | undefined;
    if (!value || typeof value !== "object" || !value.sheet) return null;
    return {
      sheet: normalizeSheet(value.sheet),
      editingId: typeof value.editingId === "string" ? value.editingId : null,
      savedAt: typeof value.savedAt === "string" ? value.savedAt : undefined,
    };
  } finally {
    closeDb(db);
  }
}

export async function saveDraft(draft: Draft): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("draft", "readwrite").objectStore("draft").put(draft, "current"));
  } finally {
    closeDb(db);
  }
}

export async function clearDraft(): Promise<void> {
  const db = await openDb();
  try {
    await request(db.transaction("draft", "readwrite").objectStore("draft").delete("current"));
  } finally {
    closeDb(db);
  }
}
