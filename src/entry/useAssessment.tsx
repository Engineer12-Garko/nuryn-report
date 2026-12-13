import { flushSync } from "react-dom";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { deleteDatabase, listRecords, loadConfig, loadDraft, saveConfig, saveDraft, saveRecord } from "../data/db";
import {
  clearLocalPersistence,
  readLocalConfig,
  readLocalDraft,
  readLocalRecords,
  writeLocalConfig,
  writeLocalDraft,
  writeLocalRecords,
} from "../data/localStore";
import { EMPTY_CONFIG, recordToSheet, sameStudentSlot, sheetToRecord, type Draft, type SchoolConfig, type StudentRecord } from "../data/records";
import { CA_MAX, EXAM_MAX, sanitizeScoreInput, scoreIssue } from "../domain/grades";
import { emptySheet, hasUnsavedStudentWork, reduceSheet, sampleSheet, type SheetAction } from "../domain/sheet";
import type { SheetState } from "../domain/types";
import { renderSheetPdf } from "../pdf/downloadPdf";
import { isAbortError, pickExportDirectory, savePdfBlob, triggerDownload } from "../pdf/fileAccess";
import { buildZip } from "../pdf/zip";
import { pdfFilename, resultsZipName, scoreKey, shouldAutoAdvance, uniquePdfNames, type ScorePart, arrowScoreField, nextScoreField, previousScoreField } from "./navigation";

export type ActiveField = { kind: "name" } | { kind: ScorePart; index: number } | { kind: "other" };

type Modal = null | "save" | "duplicate" | "config" | "students" | "new-student";

function newerDraft(local: Draft | null, stored: Draft | null): Draft | null {
  if (!local) return stored;
  if (!stored) return local;
  const storedAt = stored.savedAt ?? "";
  if (!storedAt) return local.savedAt ? local : stored;
  return (local.savedAt ?? "") >= storedAt ? local : stored;
}

function newerRecords(local: StudentRecord[], stored: StudentRecord[]): StudentRecord[] {
  const stamp = (rows: StudentRecord[]) => rows.reduce((max, row) => (row.updatedAt > max ? row.updatedAt : max), "");
  if (!local.length) return stored;
  if (!stored.length) return local;
  return stamp(local) >= stamp(stored) ? local : stored;
}

function readStoredFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function initialSheet(): SheetState {
  const params = new URLSearchParams(window.location.search);
  if (params.has("sample") || params.get("capture") != null) {
    return params.has("sample") ? sampleSheet() : emptySheet();
  }
  const draft = readLocalDraft();
  if (draft) return draft.sheet;
  const stored = readLocalConfig();
  if (!stored) return emptySheet();
  return { ...emptySheet(), ...stored };
}

export type Assessment = ReturnType<typeof useAssessment>;

export function useAssessment() {
  const params = new URLSearchParams(window.location.search);
  const capture = params.get("capture");
  const persist = !params.has("sample") && capture == null;
  const [sheet, dispatch] = useReducer(reduceSheet, undefined, initialSheet);
  const [config, setConfig] = useState<SchoolConfig>(() =>
    persist ? (readLocalConfig() ?? EMPTY_CONFIG) : EMPTY_CONFIG,
  );
  const [records, setRecords] = useState<StudentRecord[]>(() => (persist ? readLocalRecords() : []));
  const [editingId, setEditingId] = useState<string | null>(() => (persist ? (readLocalDraft()?.editingId ?? null) : null));
  const [saveStatus, setSaveStatus] = useState<"saving" | "saved">("saved");
  const [exportProgress, setExportProgress] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [duplicate, setDuplicate] = useState<StudentRecord | null>(null);
  const [active, setActive] = useState<ActiveField>({ kind: "name" });
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(!persist);
  const [draftStamp, setDraftStamp] = useState("");
  const [canUndo, setCanUndo] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(() => readStoredFlag("nuryn-auto-advance"));
  const autoAdvanceRef = useRef(autoAdvance);
  autoAdvanceRef.current = autoAdvance;
  const nodes = useRef(new Map<string, HTMLInputElement>());
  const past = useRef<SheetState[]>([]);
  const sheetRef = useRef(sheet);
  const editingRef = useRef(editingId);
  const returnKey = useRef("exam-22");
  const saving = useRef(false);
  const exporting = useRef(false);
  const userTouched = useRef(false);
  const suspendDraft = useRef(false);
  const saveToken = useRef(0);
  const configRef = useRef(config);
  sheetRef.current = sheet;
  editingRef.current = editingId;
  configRef.current = config;

  const persistDraftNow = useCallback((nextSheet: SheetState, nextEditingId: string | null) => {
    if (!persist || suspendDraft.current) return;
    const draft = writeLocalDraft(nextSheet, nextEditingId);
    const token = ++saveToken.current;
    setSaveStatus("saving");
    void saveDraft(draft).then(() => {
      if (saveToken.current === token) setSaveStatus("saved");
    });
  }, [persist]);

  const commit = useCallback((action: SheetAction) => {
    userTouched.current = true;
    const next = reduceSheet(sheetRef.current, action);
    const editing = editingRef.current;
    sheetRef.current = next;
    dispatch(action);
    persistDraftNow(next, editing);
  }, [persistDraftNow]);

  const focusKey = useCallback((key: string) => {
    const node = nodes.current.get(key);
    if (!node) return;
    node.focus();
    node.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, []);

  useEffect(() => {
    const quiet = () => {
      const node = document.getElementById("result-sheet");
      node?.classList.add("is-exporting");
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    };
    const restore = () => document.getElementById("result-sheet")?.classList.remove("is-exporting");
    window.addEventListener("beforeprint", quiet);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", quiet);
      window.removeEventListener("afterprint", restore);
    };
  }, []);

  useEffect(() => {
    const capture = new URLSearchParams(window.location.search).get("capture");
    document.documentElement.classList.toggle("capture-exact", capture === "1");
    document.documentElement.classList.toggle("capture-300", capture === "300");
    document.title = "Nuryn Super Kids Academy Kano – End of Term Academic Assessment";
  }, []);

  useEffect(() => {
    if (!persist) return;
    let cancel = false;
    (async () => {
      const search = new URLSearchParams(window.location.search);
      if (search.has("resetdb")) {
        await deleteDatabase();
        clearLocalPersistence();
        window.history.replaceState(null, "", window.location.pathname);
      }
      const [storedConfig, storedRecords, storedDraft] = await Promise.all([loadConfig(), listRecords(), loadDraft()]);
      if (cancel) return;
      const configWinner = readLocalConfig() ?? storedConfig;
      setConfig(configWinner);
      writeLocalConfig(configWinner);
      const recordsWinner = newerRecords(readLocalRecords(), storedRecords);
      setRecords(recordsWinner);
      writeLocalRecords(recordsWinner);
      if (!userTouched.current) {
        const draftWinner = newerDraft(readLocalDraft(), storedDraft);
        if (draftWinner) {
          dispatch({ type: "replace", sheet: draftWinner.sheet });
          setEditingId(draftWinner.editingId);
        } else if (configWinner.className || configWinner.term || configWinner.classHighest || configWinner.nextTermBegins) {
          dispatch({ type: "applyConfig", config: configWinner });
        }
      }
      setReady(true);
      if (!search.get("capture") && !userTouched.current) window.setTimeout(() => focusKey("name"), 0);
    })().catch(() => setReady(true));
    return () => {
      cancel = true;
    };
  }, [persist, focusKey]);

  useLayoutEffect(() => {
    if (!persist || !ready || suspendDraft.current) return;
    persistDraftNow(sheet, editingId);
    setDraftStamp(String(Date.now()));
  }, [sheet, editingId, persist, ready, persistDraftNow]);

  useEffect(() => {
    if (!persist) return;
    const flush = () => {
      if (suspendDraft.current) return;
      if (!ready && !userTouched.current) return;
      const draft = writeLocalDraft(sheetRef.current, editingRef.current);
      void saveDraft(draft);
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, [persist, ready]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" || event.shiftKey) return;
      const target = event.target as HTMLElement | null;
      if (!target?.dataset.scoreField) return;
      event.preventDefault();
      undo();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const bind = useCallback((key: string) => {
    return (node: HTMLInputElement | null) => {
      if (node) nodes.current.set(key, node);
      else nodes.current.delete(key);
    };
  }, []);

  function rememberScoreChange() {
    past.current = [...past.current, sheetRef.current].slice(-100);
    setCanUndo(true);
  }

  function undo() {
    const previous = past.current.pop();
    setCanUndo(past.current.length > 0);
    if (previous) commit({ type: "replace", sheet: previous });
  }

  function issueFor(index: number, part: ScorePart, source: SheetState = sheetRef.current): string | null {
    const raw = source.subjects[index][part];
    return scoreIssue(raw, part === "ca" ? CA_MAX : EXAM_MAX);
  }

  function goScore(target: { index: number; part: ScorePart }) {
    setNotice("");
    setActive({ kind: target.part, index: target.index });
    focusKey(scoreKey(target.index, target.part));
  }

  function goName() {
    setNotice("");
    setActive({ kind: "name" });
    focusKey("name");
  }

  const onNameKeyDown = useCallback((event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.repeat) return;
    event.preventDefault();
    goScore({ index: 0, part: "ca" });
  }, [focusKey]);

  function onScoreKeyDown(event: ReactKeyboardEvent<HTMLInputElement>, index: number, part: ScorePart) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      const typed = sheetRef.current.subjects[index][part];
      if (!event.shiftKey && typed.trim() === "") {
        rememberScoreChange();
        commit({ type: "score", index, part, value: "0" });
      }
      const problem = !event.shiftKey && typed.trim() === "" ? null : issueFor(index, part);
      if (problem && !event.shiftKey) {
        setNotice(problem);
        return;
      }
      if (event.shiftKey) {
        const previous = previousScoreField(index, part);
        if (previous === "name") goName();
        else goScore(previous);
        return;
      }
      const next = nextScoreField(index, part);
      if (next === "save") {
        returnKey.current = scoreKey(index, part);
        setNotice("");
        setModal("save");
        return;
      }
      goScore(next);
      return;
    }
    const moved = arrowScoreField(index, part, event.key);
    if (!moved) return;
    event.preventDefault();
    goScore(moved);
  }

  function onScoreFocus(index: number, part: ScorePart) {
    setActive({ kind: part, index });
    const problem = issueFor(index, part);
    setNotice(problem ?? "");
  }

  function changeScore(index: number, part: ScorePart, value: string, inputType?: string) {
    const previous = sheetRef.current.subjects[index][part];
    const nextValue = sanitizeScoreInput(value);
    rememberScoreChange();
    commit({ type: "score", index, part, value });
    const max = part === "ca" ? CA_MAX : EXAM_MAX;
    const issue = scoreIssue(nextValue, max);
    if (issue) {
      setNotice(issue);
      return;
    }
    setNotice("");
    if (!autoAdvanceRef.current || (inputType && inputType !== "insertText")) return;
    const digitsOnly = value.replace(/[^\d]/g, "");
    const candidate = /^\d{2}$/.test(digitsOnly) && !value.includes(".") ? digitsOnly : nextValue;
    if (shouldAutoAdvance(previous, candidate, max)) advanceFrom(index, part);
  }

  function advanceFrom(index: number, part: ScorePart) {
    const next = nextScoreField(index, part);
    if (next === "save") {
      returnKey.current = scoreKey(index, part);
      setNotice("");
      setModal("save");
      return;
    }
    goScore(next);
  }

  async function writeAndReset(record: StudentRecord) {
    await saveRecord(record);
    const nextRecords = await listRecords();
    setRecords(nextRecords);
    if (persist) writeLocalRecords(nextRecords);
    past.current = [];
    setCanUndo(false);
    editingRef.current = null;
    flushSync(() => {
      commit({ type: "resetStudent" });
      setEditingId(null);
      setModal(null);
      setDuplicate(null);
    });
    setNotice("");
    window.setTimeout(() => focusKey("name"), 0);
  }

  async function confirmSave(mode: "new" | "update" | "another") {
    if (saving.current) return;
    const current = sheetRef.current;
    if (current.name.trim() === "") {
      setNotice("Enter a student name before saving.");
      setModal(null);
      goName();
      return;
    }
    if (mode === "new") {
      const match = records.find((record) => sameStudentSlot(record, current) && record.id !== editingId);
      if (match) {
        setDuplicate(match);
        setModal("duplicate");
        return;
      }
    }
    saving.current = true;
    try {
      const id = mode === "update" && duplicate ? duplicate.id : mode === "new" && editingId ? editingId : crypto.randomUUID();
      const existing = records.find((record) => record.id === id);
      const record = sheetToRecord(current, id, existing?.createdAt ?? new Date().toISOString());
      await writeAndReset(record);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "The result could not be saved.");
    } finally {
      saving.current = false;
    }
  }

  function closeModal() {
    setModal(null);
    setDuplicate(null);
    window.setTimeout(() => focusKey(returnKey.current), 0);
  }

  async function editPersistentField(
    field: "className" | "term" | "classHighest" | "nextTermBegins",
    value: string,
  ) {
    if (field === "nextTermBegins") commit({ type: "bottom", field, value });
    else commit({ type: "student", field, value });
    const next = { ...configRef.current, [field]: value };
    configRef.current = next;
    setConfig(next);
    if (!persist) return;
    writeLocalConfig(next);
    await saveConfig(next);
  }

  async function updateConfig(next: SchoolConfig) {
    configRef.current = next;
    setConfig(next);
    if (persist) writeLocalConfig(next);
    if (!editingRef.current) commit({ type: "applyConfig", config: next });
    if (persist) await saveConfig(next);
    setModal(null);
  }

  function openRecord(record: StudentRecord) {
    past.current = [];
    setCanUndo(false);
    editingRef.current = record.id;
    flushSync(() => {
      commit({ type: "replace", sheet: recordToSheet(record) });
      setEditingId(record.id);
      setModal(null);
    });
    window.setTimeout(() => focusKey("name"), 0);
  }

  async function withQuietSheet<T>(action: (node: HTMLElement) => Promise<T>): Promise<T | undefined> {
    const node = document.getElementById("result-sheet");
    if (!node) return undefined;
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    flushSync(() => setActive({ kind: "other" }));
    focused?.blur();
    node.classList.add("is-exporting");
    try {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
      return await action(node);
    } finally {
      node.classList.remove("is-exporting");
    }
  }

  async function downloadCurrent(filename?: string) {
    const name = filename ?? (sheetRef.current.name.trim() ? pdfFilename(sheetRef.current.name) : "Nuryn-End-of-Term-Assessment.pdf");
    const blob = await withQuietSheet((node) => renderSheetPdf(node));
    if (!blob) return;
    await savePdfBlob(blob, name);
  }

  function printSheet() {
    const node = document.getElementById("result-sheet");
    flushSync(() => setActive({ kind: "other" }));
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    node?.classList.add("is-exporting");
    const restore = () => node?.classList.remove("is-exporting");
    window.addEventListener("afterprint", restore, { once: true });
    window.print();
  }

  async function renderRecordPdf(record: StudentRecord): Promise<Blob | undefined> {
    flushSync(() => {
      dispatch({ type: "replace", sheet: recordToSheet(record) });
      setEditingId(record.id);
    });
    return withQuietSheet((node) => renderSheetPdf(node));
  }

  function restoreSnapshot(snapshot: { sheet: SheetState; editingId: string | null }) {
    suspendDraft.current = false;
    editingRef.current = snapshot.editingId;
    flushSync(() => {
      dispatch({ type: "replace", sheet: snapshot.sheet });
      setEditingId(snapshot.editingId);
    });
    persistDraftNow(snapshot.sheet, snapshot.editingId);
  }

  async function exportRecord(record: StudentRecord) {
    if (exporting.current) return;
    exporting.current = true;
    const snapshot = { sheet: sheetRef.current, editingId: editingRef.current };
    suspendDraft.current = true;
    try {
      const blob = await renderRecordPdf(record);
      if (!blob) return;
      await savePdfBlob(blob, pdfFilename(record.name));
    } finally {
      restoreSnapshot(snapshot);
      exporting.current = false;
    }
  }

  async function exportAll() {
    if (exporting.current || records.length === 0) return;
    const picked = await pickExportDirectory();
    if (picked === "cancelled") return;
    exporting.current = true;
    const snapshot = { sheet: sheetRef.current, editingId: editingRef.current };
    suspendDraft.current = true;
    const names = uniquePdfNames(records.map((record) => pdfFilename(record.name)));
    const files: Array<{ name: string; blob: Blob }> = [];
    try {
      for (let index = 0; index < records.length; index += 1) {
        flushSync(() => setExportProgress(`Exporting ${index + 1} / ${records.length}…`));
        const blob = await renderRecordPdf(records[index]);
        if (!blob) throw new Error("Could not render the PDF.");
        if (picked === "unsupported") {
          files.push({ name: names[index], blob });
        } else {
          const handle = await picked.getFileHandle(names[index], { create: true });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
        }
      }
      const noun = records.length === 1 ? "PDF" : "PDFs";
      if (picked === "unsupported") {
        triggerDownload(await buildZip(files), resultsZipName(configRef.current.className, configRef.current.term));
        setExportProgress(`Downloaded ${records.length} ${noun} in a zip file.`);
      } else {
        setExportProgress(`Exported ${records.length} ${noun} to the selected folder.`);
      }
    } catch (cause) {
      if (!isAbortError(cause)) {
        setNotice(cause instanceof Error ? cause.message : "The PDFs could not be exported.");
      }
      setExportProgress("");
    } finally {
      restoreSnapshot(snapshot);
      exporting.current = false;
    }
  }

  function beginNewStudent() {
    past.current = [];
    setCanUndo(false);
    editingRef.current = null;
    flushSync(() => {
      commit({ type: "resetStudent" });
      setEditingId(null);
      setModal(null);
      setDuplicate(null);
    });
    setNotice("");
    window.setTimeout(() => focusKey("name"), 0);
  }

  function requestNewStudent() {
    const baseline = editingId ? records.find((record) => record.id === editingId) : undefined;
    const dirty = hasUnsavedStudentWork(sheetRef.current, baseline ? recordToSheet(baseline) : null);
    if (dirty) {
      setModal("new-student");
      return;
    }
    beginNewStudent();
  }

  async function clearSheet() {
    beginNewStudent();
  }

  const stageLabel = useMemo(() => {
    if (active.kind === "ca") return `Stage B · Continuous assessment ${active.index + 1} of 23`;
    if (active.kind === "exam") return `Stage C · Exams ${active.index + 1} of 23`;
    if (active.kind === "name") return "Stage A · Student name";
    return "Result entry";
  }, [active]);

  return {
    sheet,
    dispatch: commit,
    config,
    records,
    editingId,
    saveStatus,
    exportProgress,
    persist,
    modal,
    duplicate,
    active,
    notice,
    ready,
    draftStamp,
    canUndo,
    autoAdvance,
    setAutoAdvance: (enabled: boolean) => {
      setAutoAdvance(enabled);
      try {
        localStorage.setItem("nuryn-auto-advance", enabled ? "1" : "0");
      } catch {
        /* ignore private-mode storage failures */
      }
    },
    stageLabel,
    bind,
    focusKey,
    onNameKeyDown,
    onScoreKeyDown,
    onScoreFocus,
    changeScore,
    undo,
    confirmSave,
    closeModal,
    setModal,
    updateConfig,
    editPersistentField,
    openRecord,
    exportRecord,
    exportAll,
    requestNewStudent,
    beginNewStudent,
    downloadCurrent,
    printSheet,
    clearSheet,
    issueFor,
  };
}

const EntryContext = createContext<Assessment | null>(null);

export function EntryProvider({ value, children }: { value: Assessment; children: ReactNode }) {
  return <EntryContext.Provider value={value}>{children}</EntryContext.Provider>;
}

export function useEntry(): Assessment {
  const value = useContext(EntryContext);
  if (!value) throw new Error("Entry controls are only available inside the assessment app.");
  return value;
}
