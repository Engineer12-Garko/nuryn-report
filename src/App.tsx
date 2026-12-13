import { EntryProvider, useAssessment } from "./entry/useAssessment";
import { EntryChrome } from "./components/EntryChrome";
import { ResultSheet } from "./components/ResultSheet";
import { Toolbar } from "./components/Toolbar";

function AssessmentApp() {
  const assessment = useAssessment();
  return (
    <EntryProvider value={assessment}>
      <Toolbar />
      <EntryChrome />
      <main className="stage">
        <div className="sheet-cradle"><ResultSheet /></div>
      </main>
    </EntryProvider>
  );
}

export function App() {
  return <AssessmentApp />;
}
