import { useEffect, useRef } from "react";
import { EntryProvider, useAssessment } from "./entry/useAssessment";
import { EntryChrome } from "./components/EntryChrome";
import { ResultSheet } from "./components/ResultSheet";
import { Toolbar } from "./components/Toolbar";

function AssessmentApp() {
  const assessment = useAssessment();
  const stageRef = useRef<HTMLElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const modalOpen = assessment.modal !== null;

  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.inert = modalOpen || assessment.isExporting;
    }
    if (toolbarRef.current) {
      toolbarRef.current.inert = modalOpen;
    }
  }, [modalOpen, assessment.isExporting]);

  return (
    <EntryProvider value={assessment}>
      <div ref={toolbarRef} className="toolbar-shell">
        <Toolbar />
      </div>
      <EntryChrome />
      <main ref={stageRef} className="stage" aria-busy={assessment.isExporting}>
        <div className="sheet-cradle"><ResultSheet /></div>
      </main>
    </EntryProvider>
  );
}

export function App() {
  return <AssessmentApp />;
}
