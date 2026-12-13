import { formatScore, gradeForScore, overallPercentage, overallTotal, subjectTotal } from "../domain/grades";
import { useEntry } from "../entry/useAssessment";
import { geometry } from "../layout/geometry";
import { SheetField } from "./SheetField";

export function StudentInfo() {
  const { sheet, dispatch, bind, onNameKeyDown, editPersistentField } = useEntry();
  const total = overallTotal(sheet.subjects.map((row) => subjectTotal(row.ca, row.exam)));
  const percentage = overallPercentage(total);
  const overall = percentage == null ? null : gradeForScore(percentage);
  const box = geometry.student.totalScore;
  const name = geometry.student.name;
  const term = geometry.student.term;
  const className = geometry.student.className;
  const remark = geometry.student.remark;
  const highest = geometry.student.classHighest;

  return (
    <section className="student-info" aria-label="Student information">
      <SheetField
        box={name}
        value={sheet.name}
        ariaLabel="Student name"
        fontPt={name.fontPt}
        hScale={name.hScale}
        weight={700}
        testId="field-name"
        inputRef={bind("name")}
        onKeyDown={onNameKeyDown}
        onFocus={() => undefined}
        onChange={(value) => dispatch({ type: "student", field: "name", value })}
      />
      <SheetField
        box={className}
        value={sheet.className}
        ariaLabel="Class"
        fontPt={className.fontPt}
        hScale={className.hScale}
        weight={700}
        testId="field-class"
        onChange={(value) => void editPersistentField("className", value)}
      />
      <SheetField
        box={term}
        value={sheet.term}
        ariaLabel="Term"
        fontPt={term.fontPt}
        hScale={term.hScale}
        weight={700}
        testId="field-term"
        onChange={(value) => void editPersistentField("term", value)}
      />
      <SheetField
        box={remark}
        value={overall?.key ?? ""}
        ariaLabel="Overall remark"
        fontPt={remark.fontPt}
        hScale={remark.hScale}
        weight={700}
        color={overall?.color ?? "#000000"}
        readOnly
        testId="field-remark"
      />
      <SheetField
        box={highest}
        value={sheet.classHighest}
        ariaLabel="Class highest score"
        fontPt={highest.fontPt}
        hScale={highest.hScale}
        weight={700}
        testId="field-highest"
        onChange={(value) => void editPersistentField("classHighest", value)}
      />
      <SheetField
        box={box}
        value={total == null ? "" : formatScore(total)}
        ariaLabel="Total score"
        fontPt={box.fontPt}
        hScale={box.hScale}
        weight={700}
        readOnly
        testId="field-total-score"
      />
    </section>
  );
}
