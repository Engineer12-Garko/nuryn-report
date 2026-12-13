import type { CSSProperties } from "react";
import { useEntry } from "../entry/useAssessment";
import { GRADE_LETTERS, SKILLS } from "../domain/subjects";
import type { GradeLetter } from "../domain/types";
import { geometry, ptBox } from "../layout/geometry";

function moveFocus(skillId: string, letter: GradeLetter, direction: 1 | -1) {
  const index = GRADE_LETTERS.indexOf(letter);
  const next = GRADE_LETTERS[(index + direction + GRADE_LETTERS.length) % GRADE_LETTERS.length];
  const target = document.querySelector<HTMLButtonElement>(
    `[data-skill="${skillId}"][data-grade="${next}"]`,
  );
  target?.focus();
}

export function SkillsAssessment() {
  const { sheet, dispatch } = useEntry();
  return (
    <div className="skills-assessment" aria-label="Skills assessment">
      {geometry.skills.map((row, index) => {
        const skill = SKILLS[index];
        return (
          <div key={skill.id} role="group" aria-label={skill.label}>
            {GRADE_LETTERS.map((letter) => {
              const box = row.boxes[letter];
              const selected = sheet.skills[skill.id] === letter;
              const hit: CSSProperties = {
                ...ptBox({
                  x: box.x - 9.2,
                  y: box.y - 1.7,
                  w: box.w + 10.2,
                  h: 8.4,
                }),
              };
              return (
                <span key={letter}>
                  <button
                    type="button"
                    className="skill-hit"
                    style={hit}
                    data-skill={skill.id}
                    data-grade={letter}
                    aria-pressed={selected}
                    aria-label={`${skill.label} ${letter}`}
                    onClick={() => dispatch({ type: "skill", id: skill.id, grade: letter })}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowRight") {
                        event.preventDefault();
                        moveFocus(skill.id, letter, 1);
                      } else if (event.key === "ArrowLeft") {
                        event.preventDefault();
                        moveFocus(skill.id, letter, -1);
                      }
                    }}
                  />
                  {selected ? (
                    <svg className="skill-mark" viewBox="0 0 15 5.25" style={ptBox(box)} aria-hidden="true">
                      <rect x="1.05" y="1.05" width="12.9" height="3.15" rx="1.45" fill="#231f20" />
                    </svg>
                  ) : null}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
