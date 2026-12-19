import { formatScore, overallGrade, subjectTotal } from "../domain/grades";
import { useEntry } from "../entry/useAssessment";
import { SheetField } from "./SheetField";

export function StudentInfo() {
  const { sheet, template, dispatch, bind, onNameKeyDown, editPersistentField } = useEntry();
  const overall = overallGrade(
    sheet.subjects.map((row) => subjectTotal(row.ca, row.exam)),
    template.subjectCount,
  );
  const { student } = template.geometry;

  return (
    <section className="student-info" aria-label="Student information">
      <SheetField
        box={student.name}
        value={sheet.name}
        ariaLabel="Student name"
        fontPt={student.name.fontPt}
        hScale={student.name.hScale}
        weight={700}
        testId="field-name"
        inputRef={bind("name")}
        onKeyDown={onNameKeyDown}
        onFocus={() => undefined}
        onChange={(value) => dispatch({ type: "student", field: "name", value })}
      />
      <SheetField
        box={student.className}
        value={sheet.className}
        ariaLabel="Class"
        fontPt={student.className.fontPt}
        hScale={student.className.hScale}
        weight={700}
        testId="field-class"
        onChange={(value) => void editPersistentField("className", value)}
      />
      <SheetField
        box={student.term}
        value={sheet.term}
        ariaLabel="Term"
        fontPt={student.term.fontPt}
        hScale={student.term.hScale}
        weight={700}
        testId="field-term"
        onChange={(value) => void editPersistentField("term", value)}
      />
      <SheetField
        box={student.remark}
        value={overall.band?.key ?? ""}
        ariaLabel="Overall remark"
        fontPt={student.remark.fontPt}
        hScale={student.remark.hScale}
        weight={700}
        color={overall.band?.color ?? "#000000"}
        readOnly
        testId="field-remark"
      />
      <SheetField
        box={student.classHighest}
        value={sheet.classHighest}
        ariaLabel="Class highest score"
        fontPt={student.classHighest.fontPt}
        hScale={student.classHighest.hScale}
        weight={700}
        testId="field-highest"
        onChange={(value) => void editPersistentField("classHighest", value)}
      />
      <SheetField
        box={student.totalScore}
        value={overall.aggregate == null ? "" : formatScore(overall.aggregate)}
        ariaLabel="Total score"
        fontPt={student.totalScore.fontPt}
        hScale={student.totalScore.hScale}
        weight={700}
        readOnly
        testId="field-total-score"
      />
    </section>
  );
}
