import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SchoolConfig, StudentRecord } from "../data/records";
import { formatScore, gradeForScore, overallPercentage, overallTotal, subjectTotal } from "../domain/grades";
import { useEntry } from "../entry/useAssessment";
import { IconClose, IconFolder, IconSearch } from "./icons";

function Backdrop({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="modal-backdrop no-print" role="presentation">
      <div className="modal-card" role="dialog" aria-modal="true" aria-label={label}>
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
  const { sheet, confirmSave, closeModal } = useEntry();
  const saveRef = useRef<HTMLButtonElement>(null);
  const aggregate = overallTotal(sheet.subjects.map((row) => subjectTotal(row.ca, row.exam)));
  const percentage = overallPercentage(aggregate);
  const overall = percentage == null ? null : gradeForScore(percentage);
  const named = sheet.name.trim() !== "";

  useEffect(() => {
    const handle = window.setTimeout(() => saveRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeModal]);

  return (
    <Backdrop label="Save student result">
      <h2>Save student result</h2>
      <div className="modal-summary">
        <p>
          <strong>{sheet.name || "(no name)"}</strong>
        </p>
        <p>Aggregate total: {aggregate == null ? "—" : `${formatScore(aggregate)} / 2300`}</p>
        <p>
          Overall: {percentage == null ? "—" : `${formatScore(percentage)}%`}
          {overall ? ` · ${overall.key}` : ""}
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
  return (
    <Backdrop label="Student already saved">
      <h2>This student is already saved</h2>
      <p>
        {record.name} is already stored for {record.className || "this class"} · {record.term || "this term"}.
      </p>
      <div className="modal-actions">
        <button type="button" className="toolbar-btn toolbar-btn-primary" onClick={() => void confirmSave("update")}>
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
  return (
    <Backdrop label="School configuration">
      <h2>Configuration</h2>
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
  const { confirmSave, beginNewStudent, setModal } = useEntry();
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => saveRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setModal(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setModal]);

  return (
    <Backdrop label="Start a new student">
      <h2>Start a new student?</h2>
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
  const { records, openRecord, exportRecord, exportAll, exportProgress, setModal } = useEntry();
  const [query, setQuery] = useState("");
  const visible = records.filter((record) => record.name.toLowerCase().includes(query.trim().toLowerCase()));
  const meter = exportMeter(exportProgress);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setModal(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setModal]);

  return (
    <>
      <div className="drawer-backdrop no-print" onClick={() => setModal(null)} />
      <aside className="students-drawer no-print" data-testid="students-drawer" aria-label="Saved students">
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
          {visible.map((record) => (
            <li key={record.id} className="student-card">
              <span className="student-name">{record.name}</span>
              <span className="grade-pill">{gradeLabel(record)}</span>
              <span className="student-meta">
                {record.className} · {record.term}
              </span>
              <div className="student-actions">
                <button type="button" className="toolbar-btn toolbar-btn-brand" onClick={() => openRecord(record)}>
                  Open
                </button>
                <button type="button" className="toolbar-btn" onClick={() => void exportRecord(record)}>
                  Export PDF
                </button>
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </>
  );
}
