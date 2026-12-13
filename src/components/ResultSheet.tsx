import { AcademicTable } from "./AcademicTable";
import { BottomRemarks } from "./BottomRemarks";
import { DecorativeBorder } from "./DecorativeBorder";
import { GradingScale } from "./GradingScale";
import { SchoolHeader } from "./SchoolHeader";
import { SheetArtwork } from "./SheetArtwork";
import { SkillsAssessment } from "./SkillsAssessment";
import { StudentInfo } from "./StudentInfo";

export function ResultSheet() {
  return (
    <article
      id="result-sheet"
      className="result-sheet"
      aria-label="Nuryn Super Kids Academy Kano end of term academic assessment"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) event.preventDefault();
      }}
    >
      <SheetArtwork />
      <DecorativeBorder />
      <SchoolHeader />
      <StudentInfo />
      <AcademicTable />
      <GradingScale />
      <SkillsAssessment />
      <BottomRemarks />
    </article>
  );
}
