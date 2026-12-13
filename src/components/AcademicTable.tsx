import { CA_MAX, EXAM_MAX, formatScore, gradeForScore, scoreIssue, subjectTotal } from "../domain/grades";
import { useEntry } from "../entry/useAssessment";
import { scoreKey } from "../entry/navigation";
import { SUBJECTS } from "../domain/subjects";
import { cellBox, geometry, ptBox } from "../layout/geometry";
import { SheetField } from "./SheetField";

export function AcademicTable() {
  const { sheet, dispatch, active, bind, onScoreKeyDown, onScoreFocus, changeScore } = useEntry();
  const { columns, rows } = geometry;
  const tableWidth = columns.remark.x + columns.remark.w - columns.sn.x;

  return (
    <div className="academic-table" role="table" aria-label="Academic performance">
      {rows.map((row, index) => {
        const subject = SUBJECTS[index];
        const entry = sheet.subjects[index];
        const total = subjectTotal(entry.ca, entry.exam);
        const band = total == null ? null : gradeForScore(total);
        const rowActive = (active.kind === "ca" || active.kind === "exam") && active.index === index;
        return (
          <div role="row" key={subject}>
            {rowActive ? (
              <div
                className="active-row-highlight"
                style={ptBox({ x: columns.sn.x, y: row.y, w: tableWidth, h: row.h })}
              />
            ) : null}
            <SheetField
              box={cellBox(columns.ca, row)}
              value={entry.ca}
              ariaLabel={`${subject} continuous assessment out of 40`}
              fontPt={10.5}
              align="center"
              inputMode="decimal"
              testId={`ca-${index + 1}`}
              scoreField="ca"
              invalid={scoreIssue(entry.ca, CA_MAX) != null}
              inputRef={bind(scoreKey(index, "ca"))}
              onKeyDown={(event) => onScoreKeyDown(event, index, "ca")}
              onFocus={() => onScoreFocus(index, "ca")}
              onChange={(value, inputType) => changeScore(index, "ca", value, inputType)}
              onBlur={() => dispatch({ type: "blurScore", index, part: "ca" })}
            />
            <SheetField
              box={cellBox(columns.exams, row)}
              value={entry.exam}
              ariaLabel={`${subject} exams out of 60`}
              fontPt={10.5}
              align="center"
              inputMode="decimal"
              testId={`exam-${index + 1}`}
              scoreField="exam"
              invalid={scoreIssue(entry.exam, EXAM_MAX) != null}
              inputRef={bind(scoreKey(index, "exam"))}
              onKeyDown={(event) => onScoreKeyDown(event, index, "exam")}
              onFocus={() => onScoreFocus(index, "exam")}
              onChange={(value, inputType) => changeScore(index, "exam", value, inputType)}
              onBlur={() => dispatch({ type: "blurScore", index, part: "exam" })}
            />
            <SheetField
              box={cellBox(columns.total, row)}
              value={total == null ? "" : formatScore(total)}
              ariaLabel={`${subject} total`}
              fontPt={10.5}
              align="center"
              weight={700}
              color="#000000"
              readOnly
              testId={`total-${index + 1}`}
            />
            <SheetField
              box={cellBox(columns.remark, row)}
              value={entry.remark}
              ariaLabel={`${subject} remark`}
              fontPt={9}
              align="center"
              color={band?.color ?? "#000000"}
              testId={`remark-${index + 1}`}
              onChange={(value) => dispatch({ type: "subjectRemark", index, value })}
            />
          </div>
        );
      })}
    </div>
  );
}
