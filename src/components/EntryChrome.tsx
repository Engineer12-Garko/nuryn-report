import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SchoolConfig, StudentRecord } from "../data/records";
import { formatScore, overallGrade, subjectTotal } from "../domain/grades";
import { TEMPLATES, getTemplate, type TemplateId } from "../domain/templates";
import { useEntry } from "../entry/useAssessment";
import { IconClose, IconFolder, IconSearch } from "./icons";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useDialogAccessibility(
  containerRef: React.RefObject<HTMLElement | null>,
  onEscape: () => void,
) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onEscape();
        return;
      }
      if (event.key !== "Tab" || !root) return;
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [containerRef, onEscape]);
}

function Backdrop({
  children,
  label,
  onEscape,
}: {
  children: ReactNode;
  label: string;
  onEscape: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  useDialogAccessibility(cardRef, onEscape);
  return (
    <div className="modal-backdrop no-print" role="presentation">
      <div ref={cardRef} className="modal-card" role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

export function EntryChrome() {
  const entry = useEntry();
  return (
    <>
      {entry.modal === "save" ? <SaveDialog /> : null}
      {entry.modal === "duplicate" && entry.duplicate ? <DuplicateDialog record={entry.duplicate} /> : null}
      {entry.modal === "config" ? <ConfigDialog initial={entry.config} /> : null}
      {entry.modal === "students" ? <StudentsDrawer /> : null}
      {entry.modal === "new-student" ? <NewStudentDialog /> : null}
    </>
  );
}

function SaveDialog() {
  const { sheet, template, confirmSave, closeModal } = useEntry();
  const saveRef = useRef<HTMLButtonElement>(null);
  const overall = overallGrade(
    sheet.subjects.map((row) => subjectTotal(row.ca, row.exam)),
    template.subjectCount,
  );
  const named = sheet.name.trim() !== "";

  useEffect(() => {
    const handle = window.setTimeout(() => saveRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, []);

  return (
    <Backdrop label="Save student result" onEscape={closeModal}>
      <h2>Save student result</h2>
      <div className="modal-summary">
        <p>
          <strong>{sheet.name || "(no name)"}</strong>
        </p>
        <p>
          Aggregate total: {overall.aggregate == null ? "—" : `${formatScore(overall.aggregate)} / ${template.aggregateMax}`}
        </p>
        <p>
          Overall:{" "}
          {overall.complete && overall.percentage != null
            ? `${formatScore(overall.percentage)}%${overall.band ? ` · ${overall.band.key}` : ""}`
            : `Incomplete (${overall.scoredCount} of ${overall.subjectCount} subjects)`}
        </p>
      </div>
      <div className="modal-actions">
        <button
          ref={named ? saveRef : undefined}
          type="button"
          className="toolbar-btn toolbar-btn-primary"
          disabled={!named}
          onClick={() => void confirmSave("new")}
        >
          SAVE RESULT
        </button>
        <button
          ref={named ? undefined : saveRef}
          type="button"
          className="toolbar-btn"
          onClick={closeModal}
        >
          CONTINUE EDITING
        </button>
      </div>
    </Backdrop>
  );
}

function DuplicateDialog({ record }: { record: StudentRecord }) {
  const { confirmSave, closeModal } = useEntry();
  const updateRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => updateRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, []);

  return (
    <Backdrop label="Student already saved" onEscape={closeModal}>
      <h2>This student is already saved</h2>
      <p>
        {record.name} is already stored for {record.className || "this class"} · {record.term || "this term"}.
      </p>
      <div className="modal-actions">
        <button
          ref={updateRef}
          type="button"
          className="toolbar-btn toolbar-btn-primary"
          onClick={() => void confirmSave("update")}
        >
          Update existing record
        </button>
        <button type="button" className="toolbar-btn" onClick={() => void confirmSave("another")}>
          Save as another record
        </button>
        <button type="button" className="toolbar-btn toolbar-btn-ghost" onClick={closeModal}>
          Cancel
        </button>
      </div>
    </Backdrop>
  );
}

function ConfigDialog({ initial }: { initial: SchoolConfig }) {
  const { updateConfig, setModal } = useEntry();
  const [draft, setDraft] = useState(initial);
  const firstRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => firstRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, []);

  return (
    <Backdrop label="School configuration" onEscape={() => setModal(null)}>
      <h2>Configuration</h2>
      <label className="config-field">
        Default class template
        <select
          ref={firstRef}
          id="config-template"
          data-testid="config-template"
          value={draft.defaultTemplateId}
          onChange={(event) => setDraft({ ...draft, defaultTemplateId: event.target.value as TemplateId })}
        >
          {TEMPLATES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label className="config-field">
        Configuration class
        <input
          id="config-class"
          value={draft.className}
          onChange={(event) => setDraft({ ...draft, className: event.target.value })}
        />
      </label>
      <label className="config-field">
        Configuration term
        <input
          id="config-term"
          value={draft.term}
          onChange={(event) => setDraft({ ...draft, term: event.target.value })}
        />
      </label>
      <label className="config-field">
        Configuration class highest score
        <input
          id="config-highest"
          value={draft.classHighest}
          onChange={(event) => setDraft({ ...draft, classHighest: event.target.value })}
        />
      </label>
      <label className="config-field">
        Configuration next term begins
        <input
          id="config-next"
          value={draft.nextTermBegins}
          onChange={(event) => setDraft({ ...draft, nextTermBegins: event.target.value })}
        />
      </label>
      <div className="modal-actions">
        <button type="button" className="toolbar-btn toolbar-btn-primary" onClick={() => void updateConfig(draft)}>
          Save configuration
        </button>
        <button type="button" className="toolbar-btn" onClick={() => setModal(null)}>
          Close
        </button>
      </div>
    </Backdrop>
  );
}

function NewStudentDialog() {
  const { confirmSave, beginNewStudent, setModal, pendingAction } = useEntry();
  const saveRef = useRef<HTMLButtonElement>(null);
  const nextTemplate = pendingAction?.kind === "template" ? getTemplate(pendingAction.templateId) : null;
  const dialogLabel =
    pendingAction?.kind === "template"
      ? "Switch class template"
      : pendingAction?.kind === "load-sample"
        ? "Load sample sheet"
        : pendingAction?.kind === "clear"
          ? "Clear sheet"
          : pendingAction?.kind === "open"
            ? "Open saved student"
            : "Start a new student";
  const dialogHeading = nextTemplate
    ? `Switch to ${nextTemplate.name}?`
    : pendingAction?.kind === "load-sample"
      ? "Load sample sheet?"
      : pendingAction?.kind === "clear"
        ? "Clear this sheet?"
        : pendingAction?.kind === "open"
          ? `Open ${pendingAction.record.name}?`
          : "Start a new student?";

  useEffect(() => {
    const handle = window.setTimeout(() => saveRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, []);

  return (
    <Backdrop label={dialogLabel} onEscape={() => setModal(null)}>
      <h2>{dialogHeading}</h2>
      <p>This sheet has entries that are not saved yet.</p>
      <div className="modal-actions">
        <button ref={saveRef} type="button" className="toolbar-btn toolbar-btn-primary" data-testid="save-and-new" onClick={() => void confirmSave("new")}>
          Save &amp; new
        </button>
        <button type="button" className="toolbar-btn toolbar-btn-danger" data-testid="discard-and-new" onClick={beginNewStudent}>
          Discard &amp; new
        </button>
        <button type="button" className="toolbar-btn toolbar-btn-ghost" data-testid="cancel-new-student" onClick={() => setModal(null)}>
          Cancel
        </button>
      </div>
    </Backdrop>
  );
}

function exportMeter(progress: string): number | null {
  const match = /Exporting (\d+)\s*\/\s*(\d+)/.exec(progress);
  if (match) {
    const total = Number(match[2]);
    if (total <= 0) return 0;
    return Math.max(0, Math.min(100, (Number(match[1]) / total) * 100));
  }
  if (progress.startsWith("Exported") || progress.startsWith("Downloaded")) return 100;
  return null;
}

function gradeLabel(record: StudentRecord): string {
  if (record.aggregate == null) return "—";
  return record.overallRemark ? `${record.aggregate} · ${record.overallRemark}` : String(record.aggregate);
}

function StudentsDrawer() {
  const { records, openRecord, exportRecord, exportAll, deleteStudent, renameStudent, exportProgress, setModal } = useEntry();
  const [query, setQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const drawerRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const visible = records.filter((record) => record.name.toLowerCase().includes(query.trim().toLowerCase()));
  const meter = exportMeter(exportProgress);

  useDialogAccessibility(drawerRef, () => setModal(null));

  useEffect(() => {
    const handle = window.setTimeout(() => searchRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, []);

  return (
    <>
      <div className="drawer-backdrop no-print" onClick={() => setModal(null)} />
      <aside
        ref={drawerRef}
        className="students-drawer no-print"
        data-testid="students-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Saved students"
      >
        <header className="drawer-head">
          <div className="drawer-title">
            <h2>Saved students</h2>
            <span className="count-badge">{records.length}</span>
          </div>
          <button type="button" className="toolbar-btn icon-btn" aria-label="Close" onClick={() => setModal(null)}>
            <IconClose />
          </button>
        </header>
        <div className="drawer-tools">
          <div className="drawer-export">
            <button
              type="button"
              className="toolbar-btn toolbar-btn-primary"
              data-testid="export-all"
              disabled={records.length === 0 || exportProgress.startsWith("Exporting")}
              onClick={() => void exportAll()}
            >
              <IconFolder />
              Export all to folder
            </button>
            {meter == null ? null : (
              <div
                className="export-meter"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(meter)}
                aria-label="Bulk export progress"
              >
                <span style={{ width: `${meter}%` }} />
              </div>
            )}
            <p className="export-progress" data-testid="export-progress" aria-live="polite">{exportProgress}</p>
          </div>
          <div className="search-field">
            <IconSearch />
            <input
              ref={searchRef}
              data-testid="student-search"
              aria-label="Search saved students"
              value={query}
              placeholder="Search by name"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        <ul className="drawer-list">
          {visible.length === 0 ? (
            <li className="drawer-empty">{records.length === 0 ? "No saved students" : "No matching students"}</li>
          ) : null}
          {visible.map((record) => {
            const recordTemplate = getTemplate(record.templateId);
            const isConfirmingDelete = confirmDeleteId === record.id;
            const isRenaming = renamingId === record.id;
            return (
              <li key={record.id} className="student-card">
                {isRenaming ? (
                  <div className="student-rename-row">
                    <input
                      aria-label={`Rename ${record.name}`}
                      data-testid="rename-student-input"
                      value={renameDraft}
                      onChange={(event) => setRenameDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void renameStudent(record.id, renameDraft).then(() => setRenamingId(null));
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="toolbar-btn toolbar-btn-primary"
                      data-testid="confirm-rename-student"
                      onClick={() => void renameStudent(record.id, renameDraft).then(() => setRenamingId(null))}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      className="toolbar-btn toolbar-btn-ghost"
                      onClick={() => setRenamingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <span className="student-name">{record.name}</span>
                )}
                <span className="grade-pill">{gradeLabel(record)}</span>
                <span className="student-meta">
                  <span>
                    {record.className} · {record.term}
                  </span>
                  <span className="template-badge" data-testid="template-badge">
                    {recordTemplate.shortLabel}
                  </span>
                </span>
                <div className="student-actions">
                  <button type="button" className="toolbar-btn toolbar-btn-brand" onClick={() => openRecord(record)}>
                    Open
                  </button>
                  <button type="button" className="toolbar-btn" onClick={() => void exportRecord(record)}>
                    Export PDF
                  </button>
                  {!isRenaming && !isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        className="toolbar-btn toolbar-btn-ghost"
                        data-testid="rename-student-btn"
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setRenamingId(record.id);
                          setRenameDraft(record.name);
                        }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        className="toolbar-btn toolbar-btn-quiet-danger"
                        data-testid="delete-student-btn"
                        onClick={() => {
                          setRenamingId(null);
                          setConfirmDeleteId(record.id);
                        }}
                      >
                        Delete
                      </button>
                    </>
                  ) : null}
                  {isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        className="toolbar-btn toolbar-btn-danger"
                        data-testid="confirm-delete-student"
                        onClick={() => void deleteStudent(record.id).then(() => setConfirmDeleteId(null))}
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        className="toolbar-btn toolbar-btn-ghost"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </aside>
    </>
  );
}
