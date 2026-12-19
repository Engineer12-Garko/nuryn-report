import { useEffect, useState } from "react";
import { CA_MAX, EXAM_MAX, componentScore } from "../domain/grades";
import { TEMPLATES } from "../domain/templates";
import { useEntry } from "../entry/useAssessment";
import {
  IconDownload,
  IconFile,
  IconMoon,
  IconPlus,
  IconPrint,
  IconRewind,
  IconSliders,
  IconSun,
  IconTrash,
  IconUndo,
  IconUsers,
} from "./icons";

function storedTheme(): "light" | "dark" {
  try {
    return localStorage.getItem("nuryn-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function Toolbar() {
  const {
    sheet,
    template,
    editingId,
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
    requestTemplateChange,
    requestLoadSample,
    saveStatus,
    persist,
  } = useEntry();
  const recent = records.slice(0, 5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">(storedTheme);
  const scored = sheet.subjects.reduce((count, row) => {
    return (
      count +
      (componentScore(row.ca, CA_MAX) == null ? 0 : 1) +
      (componentScore(row.exam, EXAM_MAX) == null ? 0 : 1)
    );
  }, 0);
  const scoreMax = template.subjectCount * 2;
  const progress = scoreMax === 0 ? 0 : (scored / scoreMax) * 100;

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
    <>
      <header
        className="app-toolbar no-print"
        data-testid="app-ready"
        data-ready={ready ? "true" : "false"}
        data-draft={draftStamp}
        data-template={template.id}
      >
        <div className="header-primary">
          <div className="header-brand">
            <div className="brand-lockup">
              <span className="brand-mark" aria-hidden="true">
                N
              </span>
              <p className="toolbar-title">Nuryn Super Kids Academy Kano</p>
            </div>
            <div className="stage-pill">
              <p className="entry-stage" data-testid="entry-stage">
                {stageLabel}
              </p>
              <div
                className="stage-meter"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={scoreMax}
                aria-valuenow={scored}
                aria-label="CA and exam completion"
              >
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>
            {persist ? (
              <p className="save-status" data-testid="save-status" data-state={saveStatus}>
                <span className="save-dot" aria-hidden="true" />
                {saveStatus === "saving" ? "Saving…" : saveStatus === "error" ? "Save error" : "Auto-saved"}
              </p>
            ) : null}
          </div>
          <div className="header-actions">
            <div className="action-group">
              <button type="button" className="toolbar-btn toolbar-btn-primary" data-testid="new-student" onClick={requestNewStudent}>
                <IconPlus />
                New student
              </button>
            </div>
            <div className="action-group">
              <button type="button" className="toolbar-btn" onClick={printSheet}>
                <IconPrint />
                Print
              </button>
              <button type="button" className="toolbar-btn" onClick={onDownload} disabled={busy}>
                <IconDownload />
                {busy ? "Preparing PDF…" : "Download PDF"}
              </button>
            </div>
            <div className="action-group">
              <button type="button" className="toolbar-btn" onClick={() => setModal("students")}>
                <IconUsers />
                Saved students
                {records.length > 0 ? (
                  <span className="count-badge" aria-hidden="true">
                    {records.length}
                  </span>
                ) : null}
              </button>
              <button type="button" className="toolbar-btn" onClick={undo} disabled={!canUndo}>
                <IconUndo />
                Undo
              </button>
              <button type="button" className="toolbar-btn" onClick={() => setModal("config")}>
                <IconSliders />
                Configuration
              </button>
              <button
                type="button"
                className="toolbar-btn"
                data-testid="theme-toggle"
                aria-pressed={theme === "dark"}
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? <IconSun /> : <IconMoon />}
                {theme === "dark" ? "Light" : "Dark"}
              </button>
            </div>
            <div className="action-group action-group-quiet">
              <button type="button" className="toolbar-btn toolbar-btn-ghost" onClick={requestLoadSample}>
                <IconFile />
                Load sample
              </button>
              <button type="button" className="toolbar-btn toolbar-btn-quiet-danger" onClick={() => void clearSheet()}>
                <IconTrash />
                Clear sheet
              </button>
            </div>
          </div>
        </div>
        <div className="header-secondary">
          <div className="recent-students" data-testid="recent-students">
            <span className="recent-label">Recent (Last 5)</span>
            <button
              type="button"
              className="toolbar-btn recent-rollback"
              data-testid="rollback-last"
              disabled={recent.length === 0}
              onClick={() => recent[0] && openRecord(recent[0])}
            >
              <IconRewind />
              Last student
            </button>
            {recent.map((record) => (
              <button
                key={record.id}
                type="button"
                className={`toolbar-btn recent-record${record.id === editingId ? " is-active" : ""}`}
                data-testid="recent-record"
                onClick={() => openRecord(record)}
              >
                <span className="recent-name">{record.name}</span>
                <span className="recent-sep"> · </span>
                <span className="recent-score">{record.aggregate == null ? "—" : record.aggregate}</span>
              </button>
            ))}
          </div>
          <div className="context-tools">
            <div
              className="template-selector"
              role="group"
              aria-label="Class template"
              data-testid="template-selector"
            >
              <span className="template-selector-label">Template</span>
              <div className="template-segment">
                {TEMPLATES.map((item) => {
                  const active = item.id === template.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`template-option${active ? " is-active" : ""}`}
                      data-testid={`template-${item.id}`}
                      aria-pressed={active}
                      onClick={() => requestTemplateChange(item.id)}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              className="toolbar-btn toggle-pill"
              data-testid="auto-advance-toggle"
              aria-pressed={autoAdvance}
              onClick={() => setAutoAdvance(!autoAdvance)}
            >
              <span className="toggle-track" aria-hidden="true">
                <span className="toggle-knob" />
              </span>
              Auto-advance (2 digits)
              <span className="toggle-state">{autoAdvance ? "ON" : "OFF"}</span>
            </button>
            <p className="kbd-hint">
              <kbd>Enter</kbd> next · <kbd>Shift+Enter</kbd> back
            </p>
          </div>
        </div>
      </header>
      {notice || error ? (
        <div className="notice-stack no-print">
          {notice ? (
            <p className="entry-error notice-pill" data-testid="entry-error" role="alert">
              {notice}
            </p>
          ) : null}
          {error ? (
            <p className="entry-error notice-pill" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
