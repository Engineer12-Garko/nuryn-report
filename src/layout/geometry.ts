import type { CSSProperties } from "react";
import raw23 from "./pdf-geometry.json";
import raw18 from "./pdf-geometry-18.json";

export type Box = { x: number; y: number; w: number; h: number };

export type FieldBox = Box & { fontPt: number; hScale: number };

export type Column = { x: number; w: number };

export type Geometry = {
  page: { widthPt: number; heightPt: number };
  columns: Record<"sn" | "subject" | "ca" | "exams" | "total" | "remark", Column>;
  headerRow: { y: number; h: number };
  rows: Array<{ y: number; h: number }>;
  student: Record<
    "name" | "term" | "totalScore" | "className" | "remark" | "classHighest",
    FieldBox
  >;
  skills: Array<{
    id: string;
    boxes: Record<"A" | "B" | "C" | "D", Box>;
  }>;
  remarks: Array<FieldBox & { id: string }>;
  cellInsetPt: number;
};

export const geometry23 = raw23 as Geometry;
export const geometry18 = raw18 as Geometry;

/** Default 23-subject geometry kept for backwards compatibility. */
export const geometry = geometry23;

/** PDF point → CSS length. Capture mode overrides the variables. */
export function ptBox(box: Box, hScale = 1): CSSProperties {
  return {
    position: "absolute",
    left: `calc(${box.x} * var(--ux))`,
    top: `calc(${box.y} * var(--uy))`,
    width: `calc(${box.w / hScale} * var(--ux))`,
    height: `calc(${box.h} * var(--uy))`,
    transform: hScale === 1 ? undefined : `scaleX(${hScale})`,
    transformOrigin: "left top",
  };
}

export function cellBox(column: Column, row: { y: number; h: number }, inset = geometry.cellInsetPt): Box {
  return {
    x: column.x + inset,
    y: row.y + inset,
    w: column.w - inset * 2,
    h: row.h - inset * 2,
  };
}
