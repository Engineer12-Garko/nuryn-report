import type { CSSProperties } from "react";
import raw from "./pdf-geometry.json";

export type Box = { x: number; y: number; w: number; h: number };

export type FieldBox = Box & { fontPt: number; hScale: number };

type Column = { x: number; w: number };

type Geometry = {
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

export const geometry = raw as Geometry;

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

export function cellBox(column: Column, row: { y: number; h: number }): Box {
  const inset = geometry.cellInsetPt;
  return {
    x: column.x + inset,
    y: row.y + inset,
    w: column.w - inset * 2,
    h: row.h - inset * 2,
  };
}
