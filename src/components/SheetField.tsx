import type { CSSProperties, KeyboardEvent, Ref } from "react";
import { ptBox, type Box } from "../layout/geometry";

type Props = {
  box: Box;
  value: string;
  onChange?: (value: string, inputType?: string) => void;
  onBlur?: () => void;
  ariaLabel: string;
  fontPt: number;
  hScale?: number;
  align?: "left" | "center";
  weight?: number;
  color?: string;
  readOnly?: boolean;
  testId?: string;
  maxLength?: number;
  inputMode?: "text" | "decimal";
  invalid?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  onFocus?: () => void;
  scoreField?: string;
};

export function SheetField({
  box,
  value,
  onChange,
  onBlur,
  ariaLabel,
  fontPt,
  hScale = 1,
  align = "left",
  weight = 400,
  color = "#231f20",
  readOnly = false,
  testId,
  maxLength,
  inputMode = "text",
  invalid = false,
  inputRef,
  onKeyDown,
  onFocus,
  scoreField,
}: Props) {
  const style: CSSProperties = {
    ...ptBox(box, hScale),
    fontSize: `calc(${fontPt} * var(--uy))`,
    fontWeight: weight,
    color,
    textAlign: align,
    lineHeight: `calc(${box.h} * var(--uy))`,
  };

  if (readOnly) {
    return (
      <div className="sheet-value" style={style} data-testid={testId}>
        {value}
      </div>
    );
  }

  return (
    <input
      className="sheet-input"
      style={style}
      value={value}
      aria-label={ariaLabel}
      data-testid={testId}
      data-score-field={scoreField}
      inputMode={inputMode}
      maxLength={maxLength}
      aria-invalid={invalid || undefined}
      ref={inputRef}
      onChange={(event) => onChange?.(event.target.value, event.nativeEvent instanceof InputEvent ? event.nativeEvent.inputType : undefined)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      autoComplete="off"
      spellCheck={false}
    />
  );
}
