import { useEffect, useState } from "react";
import { useEntry } from "../entry/useAssessment";

function storedTheme(): "light" | "dark" {
  try {
    return localStorage.getItem("nuryn-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function Toolbar() {
  const {
    dispatch,
    undo,
    canUndo,
    stageLabel,
    notice,
    ready,
    draftStamp,
    setModal,
    clearSheet,
    records,
    openRecord,
    autoAdvance,
    setAutoAdvance,
    downloadCurrent,
    printSheet,
    requestNewStudent,
    saveStatus,
    persist,
  } = useEntry();
  const recent = records.slice(0, 5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">(storedTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("nuryn-theme", theme);
    } catch {
      /* ignore private-mode storage failures */
    }
  }, [theme]);

  async function onDownload() {
    setBusy(true);
    setError("");
    try {
      await downloadCurrent();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not build the PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="app-toolbar no-print"
      data-testid="app-ready"
      data-ready={ready ? "true" : "false"}
      data-draft={draftStamp}
    >
      <p className="toolbar-title">Nuryn Super Kids Academy Kano</p>
      <p className="entry-stage" data-testid="entry-stage">
        {stageLabel}
      </p>
      {notice ? (
        <p className="entry-error" data-testid="entry-error" role="alert">
          {notice}
        </p>
      ) : null}
      <button type="button" className="toolbar-btn toolbar-btn-primary" data-testid="new-student" onClick={requestNewStudent}>
        New student
      </button>
      {persist ? (
        <p className="save-status" data-testid="save-status" data-state={saveStatus}>
          {saveStatus === "saving" ? "Saving…" : "Auto-saved"}
        </p>
      ) : null}
      <button type="button" className="toolbar-btn" onClick={printSheet}>
        Print
      </button>
      <button type="button" className="toolbar-btn" onClick={onDownload} disabled={busy}>
        {busy ? "Preparing PDF…" : "Download PDF"}
      </button>
      <button type="button" className="toolbar-btn" onClick={undo} disabled={!canUndo}>
        Undo
      </button>
      <button type="button" className="toolbar-btn" onClick={() => setModal("config")}>
        Configuration
      </button>
      <button type="button" className="toolbar-btn" onClick={() => setModal("students")}>
        Saved students
      </button>
      <button type="button" className="toolbar-btn" onClick={() => dispatch({ type: "loadSample" })}>
        Load sample
      </button>
      <button type="button" className="toolbar-btn" onClick={() => void clearSheet()}>
        Clear sheet
      </button>
      <button
        type="button"
        className="toolbar-btn"
        data-testid="theme-toggle"
        aria-pressed={theme === "dark"}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      >
        {theme === "dark" ? "Light mode" : "Dark mode"}
      </button>
      <button
        type="button"
        className="toolbar-btn"
        data-testid="auto-advance-toggle"
        aria-pressed={autoAdvance}
        onClick={() => setAutoAdvance(!autoAdvance)}
      >
        Auto-advance (2 digits)
      </button>
      <div className="recent-students" data-testid="recent-students">
        <span className="recent-label">Recent (Last 5)</span>
        <button
          type="button"
          className="toolbar-btn"
          data-testid="rollback-last"
          disabled={recent.length === 0}
          onClick={() => recent[0] && openRecord(recent[0])}
        >
          Last student
        </button>
        {recent.map((record) => (
          <button
            key={record.id}
            type="button"
            className="toolbar-btn recent-record"
            data-testid="recent-record"
            onClick={() => openRecord(record)}
          >
            {record.name} · {record.aggregate == null ? "—" : record.aggregate}
          </button>
        ))}
      </div>
      {error ? <span className="entry-error">{error}</span> : null}
    </div>
  );
}
