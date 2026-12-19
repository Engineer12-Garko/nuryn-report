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
import {
  deleteDatabase,
  deleteRecord,
  listRecords,
  loadConfig,
  loadDraft,
  saveConfig,
  saveDraft,
  saveRecord,
} from "../data/db";
import {
  clearLocalPersistence,
  readLocalConfig,
  readLocalDraft,
  readLocalRecords,
  writeLocalConfig,
  writeLocalDraft,
  writeLocalRecords,
} from "../data/localStore";
import {
  EMPTY_CONFIG,
  mergeRecords,
  normalizeConfig,
  recordToSheet,
  sameStudentSlot,
  sheetToRecord,
  type Draft,
  type SchoolConfig,
  type StudentRecord,
} from "../data/records";
import { CA_MAX, EXAM_MAX, sanitizeScoreInput, scoreIssue } from "../domain/grades";
import { emptySheet, hasUnsavedStudentWork, reduceSheet, sampleSheet, type SheetAction } from "../domain/sheet";
import { DEFAULT_TEMPLATE_ID, getTemplate, isTemplateId, type TemplateId } from "../domain/templates";
import type { SheetState } from "../domain/types";
import { renderSheetPdf } from "../pdf/downloadPdf";
import { isAbortError, pickExportDirectory, savePdfBlob, triggerDownload } from "../pdf/fileAccess";
import { buildZip } from "../pdf/zip";
import {
  arrowScoreField,
  nextScoreField,
  pdfFilename,
  previousScoreField,
  resultsZipName,
  scoreKey,
  shouldAutoAdvance,
  uniquePdfNames,
  type ScorePart,
} from "./navigation";

export type ActiveField = { kind: "name" } | { kind: ScorePart; index: number } | { kind: "other" };

export type PendingAction =
  | { kind: "new-student" }
  | { kind: "clear" }
  | { kind: "open"; record: StudentRecord }
  | { kind: "template"; templateId: TemplateId }
  | { kind: "load-sample" };

type Modal = null | "save" | "duplicate" | "config" | "students" | "new-student";

function newerDraft(local: Draft | null, stored: Draft | null): Draft | null {
  if (!local) return stored;
  if (!stored) return local;
  const storedAt = stored.savedAt ?? "";
  if (!storedAt) return local.savedAt ? local : stored;
  return (local.savedAt ?? "") >= storedAt ? local : stored;
}

function readStoredFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function templateFromParams(params: URLSearchParams): TemplateId | null {
  const raw = params.get("template");
  if (!raw) return null;
  if (isTemplateId(raw)) return raw;
  if (raw === "18") return "18-subjects";
  if (raw === "23") return "23-subjects";
  return null;
}

function initialSheet(): SheetState {
  const params = new URLSearchParams(window.location.search);
  if (params.has("resetdb")) return emptySheet(DEFAULT_TEMPLATE_ID);
  const paramTemplate = templateFromParams(params);
  if (params.has("sample") || params.get("capture") != null) {
    const id = paramTemplate ?? DEFAULT_TEMPLATE_ID;
    return params.has("sample") ? sampleSheet(id) : emptySheet(id);
  }
  const draft = readLocalDraft();
  if (draft) return draft.sheet;
  const stored = readLocalConfig();
  if (!stored) return emptySheet(paramTemplate ?? DEFAULT_TEMPLATE_ID);
  const id = paramTemplate ?? stored.defaultTemplateId;
  return {
    ...emptySheet(id),
    className: stored.className,
    term: stored.term,
    classHighest: stored.classHighest,
    nextTermBegins: stored.nextTermBegins,
  };
}

export type Assessment = ReturnType<typeof useAssessment>;

export function useAssessment() {
  const params = new URLSearchParams(window.location.search);
  const capture = params.get("capture");
  const persist = !params.has("sample") && capture == null;
  const [sheet, dispatch] = useReducer(reduceSheet, undefined, initialSheet);
  const [config, setConfig] = useState<SchoolConfig>(() =>
    persist && !params.has("resetdb") ? (readLocalConfig() ?? EMPTY_CONFIG) : EMPTY_CONFIG,
  );
  const [records, setRecords] = useState<StudentRecord[]>(() =>
    persist && !params.has("resetdb") ? readLocalRecords() : [],
  );
  const [editingId, setEditingId] = useState<string | null>(() =>
    persist && !params.has("resetdb") ? (readLocalDraft()?.editingId ?? null) : null,
  );
  const [saveStatus, setSaveStatus] = useState<"saving" | "saved" | "error">("saved");
  const [exportProgress, setExportProgress] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [modal, setModalState] = useState<Modal>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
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
  const pendingActionRef = useRef(pendingAction);
  const template = useMemo(() => getTemplate(sheet.templateId), [sheet.templateId]);
  const returnKey = useRef(scoreKey(template.subjectCount - 1, "exam"));
  const saving = useRef(false);
  const exporting = useRef(false);
  const userTouched = useRef(false);
  const suspendDraft = useRef(false);
  const saveToken = useRef(0);
  const configRef = useRef(config);
  const configSaveTimer = useRef<number | null>(null);
  const draftSaveTimer = useRef<number | null>(null);
  sheetRef.current = sheet;
  editingRef.current = editingId;
  configRef.current = config;
  pendingActionRef.current = pendingAction;

  const setModal = useCallback((next: Modal) => {
    setModalState(next);
    if (next !== "new-student") {
      setPendingAction(null);
      pendingActionRef.current = null;
    }
  }, []);

  const persistDraftNow = useCallback((nextSheet: SheetState, nextEditingId: string | null) => {
    if (!persist || suspendDraft.current) return;
    const draft = writeLocalDraft(nextSheet, nextEditingId);
    setDraftStamp(String(Date.now()));
    const token = ++saveToken.current;
    setSaveStatus("saving");
    if (draftSaveTimer.current != null) window.clearTimeout(draftSaveTimer.current);
    draftSaveTimer.current = window.setTimeout(() => {
      draftSaveTimer.current = null;
      void saveDraft(draft)
        .then(() => {
          if (saveToken.current === token) setSaveStatus("saved");
        })
        .catch(() => {
          if (saveToken.current === token) {
            setSaveStatus("error");
            setNotice("Could not save draft to browser storage.");
          }
        });
    }, 150);
  }, [persist]);

  const flushConfigSave = useCallback(() => {
    if (configSaveTimer.current != null) {
      window.clearTimeout(configSaveTimer.current);
      configSaveTimer.current = null;
    }
    if (!persist) return;
    writeLocalConfig(configRef.current);
    void saveConfig(configRef.current).catch(() => {
      setSaveStatus("error");
      setNotice("Could not save configuration to browser storage.");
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
    returnKey.current = scoreKey(template.subjectCount - 1, "exam");
  }, [template.subjectCount]);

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

  // Multi-tab storage reconciliation (#7)
  useEffect(() => {
    if (!persist) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === "nuryn-records-v1") {
        void listRecords()
          .then((stored) => {
            const merged = mergeRecords(readLocalRecords(), stored);
            setRecords(merged);
          })
          .catch(() => setRecords(readLocalRecords()));
      } else if (event.key === "nuryn-config-v1") {
        const latest = readLocalConfig();
        if (latest) {
          configRef.current = latest;
          setConfig(latest);
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [persist]);

  useEffect(() => {
    if (!persist) return;
    let cancel = false;
    (async () => {
      const search = new URLSearchParams(window.location.search);
      if (search.has("resetdb")) {
        window.history.replaceState(null, "", window.location.pathname);
        const confirmed = window.confirm(
          "Delete all saved students and reset configuration? This cannot be undone.",
        );
        if (confirmed) {
          try {
            await deleteDatabase();
            clearLocalPersistence();
            if (cancel) return;
            const fresh = emptySheet(DEFAULT_TEMPLATE_ID);
            sheetRef.current = fresh;
            editingRef.current = null;
            configRef.current = EMPTY_CONFIG;
            dispatch({ type: "replace", sheet: fresh });
            setEditingId(null);
            setConfig(EMPTY_CONFIG);
            setRecords([]);
            setReady(true);
            if (!search.get("capture")) window.setTimeout(() => focusKey("name"), 0);
            return;
          } catch (cause) {
            if (!cancel) {
              setNotice(cause instanceof Error ? cause.message : "Could not reset browser storage.");
            }
          }
        }
      }
      const [storedConfig, storedRecords, storedDraft] = await Promise.all([loadConfig(), listRecords(), loadDraft()]);
      if (cancel) return;
      const configWinner = normalizeConfig(readLocalConfig() ?? storedConfig);
      setConfig(configWinner);
      writeLocalConfig(configWinner);
      const recordsWinner = mergeRecords(readLocalRecords(), storedRecords);
      setRecords(recordsWinner);
      writeLocalRecords(recordsWinner);
      if (!userTouched.current) {
        const draftWinner = newerDraft(readLocalDraft(), storedDraft);
        if (draftWinner) {
          dispatch({ type: "replace", sheet: draftWinner.sheet });
          setEditingId(draftWinner.editingId);
        } else {
          const base = emptySheet(configWinner.defaultTemplateId);
          dispatch({
            type: "replace",
            sheet: {
              ...base,
              className: configWinner.className,
              term: configWinner.term,
              classHighest: configWinner.classHighest,
              nextTermBegins: configWinner.nextTermBegins,
            },
          });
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
    setDraftStamp(String(Date.now()));
  }, [sheet, editingId, persist, ready]);

  useEffect(() => {
    if (!persist) return;
    const flush = () => {
      if (configSaveTimer.current != null) flushConfigSave();
      if (draftSaveTimer.current != null) {
        window.clearTimeout(draftSaveTimer.current);
        draftSaveTimer.current = null;
      }
      if (suspendDraft.current) return;
      if (!ready && !userTouched.current) return;
      const draft = writeLocalDraft(sheetRef.current, editingRef.current);
      void saveDraft(draft).catch(() => undefined);
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, [persist, ready, flushConfigSave]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (modal !== null) return;
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" || event.shiftKey) return;
      if (past.current.length === 0) return;
      event.preventDefault();
      undo();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal]);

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
    const row = source.subjects[index];
    if (!row) return null;
    const raw = row[part];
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
    const count = getTemplate(sheetRef.current.templateId).subjectCount;
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      const problem = issueFor(index, part);
      if (problem && !event.shiftKey) {
        setNotice(problem);
        return;
      }
      if (event.shiftKey) {
        const previous = previousScoreField(index, part, count);
        if (previous === "name") goName();
        else goScore(previous);
        return;
      }
      const next = nextScoreField(index, part, count);
      if (next === "save") {
        returnKey.current = scoreKey(index, part);
        setNotice("");
        setModal("save");
        return;
      }
      goScore(next);
      return;
    }
    const moved = arrowScoreField(index, part, event.key, count);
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
    const previous = sheetRef.current.subjects[index]?.[part] ?? "";
    const nextValue = sanitizeScoreInput(value);
    if (nextValue !== previous) rememberScoreChange();
    commit({ type: "score", index, part, value });
    const max = part === "ca" ? CA_MAX : EXAM_MAX;
    const issue = scoreIssue(nextValue, max);
    if (issue) {
      setNotice(issue);
      return;
    }
    setNotice("");
    if (!autoAdvanceRef.current || (inputType && inputType !== "insertText")) return;
    if (shouldAutoAdvance(previous, nextValue, max)) advanceFrom(index, part);
  }

  function advanceFrom(index: number, part: ScorePart) {
    const count = getTemplate(sheetRef.current.templateId).subjectCount;
    const next = nextScoreField(index, part, count);
    if (next === "save") {
      returnKey.current = scoreKey(index, part);
      setNotice("");
      setModal("save");
      return;
    }
    goScore(next);
  }

  function persistDefaultTemplate(nextTemplateId: TemplateId) {
    if (configRef.current.defaultTemplateId === nextTemplateId) return;
    const nextConfig: SchoolConfig = { ...configRef.current, defaultTemplateId: nextTemplateId };
    configRef.current = nextConfig;
    setConfig(nextConfig);
    if (!persist) return;
    writeLocalConfig(nextConfig);
    void saveConfig(nextConfig).catch(() => {
      setSaveStatus("error");
      setNotice("Could not save template preference.");
    });
  }

  function applyTemplateChange(nextTemplateId: TemplateId) {
    persistDefaultTemplate(nextTemplateId);
    past.current = [];
    setCanUndo(false);
    editingRef.current = null;
    pendingActionRef.current = null;
    flushSync(() => {
      commit({ type: "resetStudent", templateId: nextTemplateId });
      setEditingId(null);
      setModalState(null);
      setPendingAction(null);
      setDuplicate(null);
    });
    setNotice("");
    setActive({ kind: "name" });
    window.setTimeout(() => focusKey("name"), 0);
  }

  function applyLoadSample() {
    rememberScoreChange();
    editingRef.current = null;
    pendingActionRef.current = null;
    flushSync(() => {
      setEditingId(null);
      setModalState(null);
      setPendingAction(null);
      setDuplicate(null);
      commit({ type: "loadSample", templateId: sheetRef.current.templateId });
    });
    setNotice("");
  }

  function applyOpenRecord(record: StudentRecord) {
    past.current = [];
    setCanUndo(false);
    editingRef.current = record.id;
    pendingActionRef.current = null;
    flushSync(() => {
      commit({ type: "replace", sheet: recordToSheet(record) });
      setEditingId(record.id);
      setPendingAction(null);
      setModalState(null);
      setDuplicate(null);
    });
    setNotice("");
    window.setTimeout(() => focusKey("name"), 0);
  }

  async function writeAndReset(record: StudentRecord) {
    await saveRecord(record);
    const stored = await listRecords();
    const merged = mergeRecords([record, ...readLocalRecords()], stored);
    setRecords(merged);
    if (persist) writeLocalRecords(merged);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending?.kind === "load-sample") {
      applyLoadSample();
      return;
    }
    if (pending?.kind === "open") {
      applyOpenRecord(pending.record);
      return;
    }
    const targetTemplate = pending?.kind === "template" ? pending.templateId : sheetRef.current.templateId;
    if (pending?.kind === "template") persistDefaultTemplate(pending.templateId);
    past.current = [];
    setCanUndo(false);
    editingRef.current = null;
    flushSync(() => {
      commit({ type: "resetStudent", templateId: targetTemplate });
      setEditingId(null);
      setModalState(null);
      setPendingAction(null);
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
        setModalState("duplicate");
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
      setSaveStatus("error");
      setNotice(cause instanceof Error ? cause.message : "The result could not be saved.");
    } finally {
      saving.current = false;
    }
  }

  async function deleteStudent(id: string) {
    try {
      await deleteRecord(id);
      const nextRecords = records.filter((row) => row.id !== id);
      setRecords(nextRecords);
      if (persist) writeLocalRecords(nextRecords);
      if (editingRef.current === id) {
        editingRef.current = null;
        flushSync(() => {
          setEditingId(null);
          commit({ type: "resetStudent", templateId: sheetRef.current.templateId });
        });
      }
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Could not delete the student record.");
    }
  }

  async function renameStudent(id: string, nextName: string) {
    const trimmed = nextName.trim();
    if (!trimmed) return;
    const existing = records.find((row) => row.id === id);
    if (!existing) return;
    const updated: StudentRecord = {
      ...existing,
      name: trimmed,
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveRecord(updated);
      const nextRecords = mergeRecords([updated], records);
      setRecords(nextRecords);
      if (persist) writeLocalRecords(nextRecords);
      if (editingRef.current === id) {
        commit({ type: "student", field: "name", value: trimmed });
      }
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Could not rename the student record.");
    }
  }

  function closeModal() {
    setModalState(null);
    setPendingAction(null);
    pendingActionRef.current = null;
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
    if (configSaveTimer.current != null) window.clearTimeout(configSaveTimer.current);
    configSaveTimer.current = window.setTimeout(() => {
      configSaveTimer.current = null;
      void saveConfig(configRef.current).catch(() => {
        setSaveStatus("error");
        setNotice("Could not save configuration to browser storage.");
      });
    }, 300);
  }

  async function updateConfig(nextRaw: SchoolConfig) {
    const next = normalizeConfig(nextRaw);
    configRef.current = next;
    setConfig(next);
    if (persist) writeLocalConfig(next);
    commit({ type: "applyConfig", config: next });
    if (persist) {
      try {
        await saveConfig(next);
      } catch {
        setSaveStatus("error");
        setNotice("Could not save configuration to browser storage.");
      }
    }
    setModalState(null);
    if (!editingRef.current && next.defaultTemplateId !== sheetRef.current.templateId) {
      requestTemplateChange(next.defaultTemplateId);
    }
  }

  function hasDirtyWork(): boolean {
    const baseline = editingRef.current ? records.find((record) => record.id === editingRef.current) : undefined;
    return hasUnsavedStudentWork(sheetRef.current, baseline ? recordToSheet(baseline) : null);
  }

  function openRecord(record: StudentRecord) {
    if (record.id === editingRef.current && !hasDirtyWork()) {
      setModalState(null);
      return;
    }
    if (hasDirtyWork()) {
      const action: PendingAction = { kind: "open", record };
      pendingActionRef.current = action;
      setPendingAction(action);
      setModalState("new-student");
      return;
    }
    applyOpenRecord(record);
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
    if (exporting.current) return;
    exporting.current = true;
    setIsExporting(true);
    try {
      const name = filename ?? (sheetRef.current.name.trim() ? pdfFilename(sheetRef.current.name) : "Nuryn-End-of-Term-Assessment.pdf");
      const blob = await withQuietSheet((node) => renderSheetPdf(node));
      if (!blob) return;
      await savePdfBlob(blob, name);
    } finally {
      exporting.current = false;
      setIsExporting(false);
    }
  }

  function printSheet() {
    const node = document.getElementById("result-sheet");
    flushSync(() => setActive({ kind: "other" }));
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    node?.classList.add("is-exporting");
    let cleaned = false;
    const restore = () => {
      if (cleaned) return;
      cleaned = true;
      node?.classList.remove("is-exporting");
    };
    window.addEventListener("afterprint", restore, { once: true });
    // Fallback for browsers (e.g. iOS Safari) that omit afterprint on cancelled print dialogs
    window.setTimeout(restore, 3000);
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
    setIsExporting(true);
    const snapshot = { sheet: sheetRef.current, editingId: editingRef.current };
    suspendDraft.current = true;
    try {
      const blob = await renderRecordPdf(record);
      if (!blob) return;
      await savePdfBlob(blob, pdfFilename(record.name));
    } catch (cause) {
      if (!isAbortError(cause)) {
        setNotice(cause instanceof Error ? cause.message : "Could not export the PDF.");
      }
    } finally {
      restoreSnapshot(snapshot);
      exporting.current = false;
      setIsExporting(false);
    }
  }

  async function exportAll() {
    if (exporting.current || records.length === 0) return;
    exporting.current = true;
    setIsExporting(true);
    let picked: Awaited<ReturnType<typeof pickExportDirectory>>;
    try {
      picked = await pickExportDirectory();
    } catch (cause) {
      if (!isAbortError(cause)) {
        setNotice(cause instanceof Error ? cause.message : "Could not open the export folder.");
      }
      exporting.current = false;
      setIsExporting(false);
      return;
    }
    if (picked === "cancelled") {
      exporting.current = false;
      setIsExporting(false);
      return;
    }
    const snapshot = { sheet: sheetRef.current, editingId: editingRef.current };
    suspendDraft.current = true;
    const names = uniquePdfNames(records.map((record) => pdfFilename(record.name)));
    const files: Array<{ name: string; blob: Blob }> = [];
    let written = 0;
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
          try {
            await writable.write(blob);
            await writable.close();
          } catch (writeErr) {
            try {
              await writable.abort?.(writeErr);
            } catch {
              /* ignore secondary abort failure */
            }
            throw writeErr;
          }
        }
        written += 1;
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
        const detail = cause instanceof Error ? cause.message : "The PDFs could not be exported.";
        setNotice(
          written > 0
            ? `Export stopped after ${written} of ${records.length} PDFs: ${detail}`
            : detail,
        );
      }
      setExportProgress("");
    } finally {
      restoreSnapshot(snapshot);
      exporting.current = false;
      setIsExporting(false);
    }
  }

  function beginNewStudent() {
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending?.kind === "template") {
      applyTemplateChange(pending.templateId);
      return;
    }
    if (pending?.kind === "load-sample") {
      applyLoadSample();
      return;
    }
    if (pending?.kind === "open") {
      applyOpenRecord(pending.record);
      return;
    }
    past.current = [];
    setCanUndo(false);
    editingRef.current = null;
    flushSync(() => {
      commit({ type: "resetStudent", templateId: sheetRef.current.templateId });
      setEditingId(null);
      setModalState(null);
      setPendingAction(null);
      setDuplicate(null);
    });
    setNotice("");
    window.setTimeout(() => focusKey("name"), 0);
  }

  function requestNewStudent() {
    if (hasDirtyWork()) {
      const action: PendingAction = { kind: "new-student" };
      pendingActionRef.current = action;
      setPendingAction(action);
      setModalState("new-student");
      return;
    }
    beginNewStudent();
  }

  function requestTemplateChange(nextTemplateId: TemplateId) {
    if (nextTemplateId === sheetRef.current.templateId) {
      persistDefaultTemplate(nextTemplateId);
      return;
    }
    if (hasDirtyWork()) {
      const action: PendingAction = { kind: "template", templateId: nextTemplateId };
      pendingActionRef.current = action;
      setPendingAction(action);
      setModalState("new-student");
      return;
    }
    applyTemplateChange(nextTemplateId);
  }

  function requestLoadSample() {
    if (hasDirtyWork()) {
      const action: PendingAction = { kind: "load-sample" };
      pendingActionRef.current = action;
      setPendingAction(action);
      setModalState("new-student");
      return;
    }
    applyLoadSample();
  }

  async function clearSheet() {
    if (hasDirtyWork()) {
      const action: PendingAction = { kind: "clear" };
      pendingActionRef.current = action;
      setPendingAction(action);
      setModalState("new-student");
      return;
    }
    pendingActionRef.current = null;
    setPendingAction(null);
    beginNewStudent();
  }

  const stageLabel = useMemo(() => {
    if (active.kind === "ca") return `Stage B · Continuous assessment ${active.index + 1} of ${template.subjectCount}`;
    if (active.kind === "exam") return `Stage C · Exams ${active.index + 1} of ${template.subjectCount}`;
    if (active.kind === "name") return "Stage A · Student name";
    return "Result entry";
  }, [active, template.subjectCount]);

  return {
    sheet,
    template,
    dispatch: commit,
    config,
    records,
    editingId,
    saveStatus,
    exportProgress,
    isExporting,
    persist,
    modal,
    pendingAction,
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
    deleteStudent,
    renameStudent,
    closeModal,
    setModal,
    updateConfig,
    editPersistentField,
    openRecord,
    exportRecord,
    exportAll,
    requestNewStudent,
    requestTemplateChange,
    requestLoadSample,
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
