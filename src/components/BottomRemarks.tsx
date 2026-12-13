import { useEntry } from "../entry/useAssessment";
import type { BottomField } from "../domain/types";
import { geometry } from "../layout/geometry";
import { SheetField } from "./SheetField";

const LABELS: Record<BottomField, string> = {
  teacherRemark: "Teachers Remark",
  attendance: "Class attendance",
  headTeacherRemark: "Head Teacher ‘s Remark",
  nextTermBegins: "Next term begins",
};

/**
 * Dotted rules sit on the PDF baseline, about 9.85pt below each label box top.
 * A 10pt em box with 4pt of clearance keeps descenders off the dots and leaves
 * a few points under the line above (the tightest rule gap is 14.2pt).
 */
const REMARK_FONT_PT = 10;
const BASELINE_FROM_BOX_TOP = 9.85;
const CLEARANCE_ABOVE_BASELINE = 4;

function remarkWritingBox(line: { x: number; y: number; w: number; h: number; fontPt: number; hScale: number }) {
  const bottom = line.y + BASELINE_FROM_BOX_TOP - CLEARANCE_ABOVE_BASELINE;
  return { ...line, y: bottom - REMARK_FONT_PT, h: REMARK_FONT_PT, fontPt: REMARK_FONT_PT };
}

export function BottomRemarks() {
  const { sheet, dispatch, editPersistentField } = useEntry();
  return (
    <section className="bottom-remarks" aria-label="Remarks">
      {geometry.remarks.map((line) => {
        const id = line.id as BottomField;
        const writing = remarkWritingBox(line);
        return (
          <SheetField
            key={id}
            box={writing}
            value={sheet[id]}
            ariaLabel={LABELS[id]}
            fontPt={writing.fontPt}
            hScale={line.hScale}
            weight={700}
            align="left"
            testId={`bottom-${id}`}
            onChange={(value) => {
              if (id === "nextTermBegins") void editPersistentField("nextTermBegins", value);
              else dispatch({ type: "bottom", field: id, value });
            }}
          />
        );
      })}
    </section>
  );
}
