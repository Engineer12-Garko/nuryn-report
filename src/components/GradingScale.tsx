import { GRADE_BANDS } from "../domain/grades";

/** The painted scale is in the artwork. This table is for assistive tech only. */
export function GradingScale() {
  return (
    <div className="sr-only">
      <table>
        <caption>Grading scale. Columns are Score, Pen, Grande, and Key.</caption>
        <thead>
          <tr>
            <th>Score</th>
            <th>Pen</th>
            <th>Grande</th>
            <th>Key</th>
          </tr>
        </thead>
        <tbody>
          {GRADE_BANDS.map((band) => (
            <tr key={band.grande}>
              <td>
                {band.min} - {band.max}
              </td>
              <td>{band.pen}</td>
              <td>{band.grande}</td>
              <td>{band.key}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
