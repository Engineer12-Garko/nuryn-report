#!/usr/bin/env python3
"""Pull geometry, color, type, and vector assets out of a CorelDRAW result-sheet PDF.

The sheet renders these extracts. Re-run after replacing a source PDF:

    python3 scripts/extract_forensic.py \
      --pdf /path/to/reference.pdf \
      --geometry-out src/layout/pdf-geometry-18.json \
      --artwork-out src/assets/sheet-artwork-18.svg \
      --expected-rows 18 \
      --skip-docs --skip-rasters
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_PDF = ROOT / "nuryn-reference.pdf"
ASSETS = ROOT / "src" / "assets"
EXTRACTED = ASSETS / "extracted"
DOCS = ROOT / "docs"
LAYOUT = ROOT / "src" / "layout"

CMYK_NOTES = [
    ("School name, address, badge, blue divider", "1.00 0.20 0.00 0.00", "#0095DA", "ICC CMYK via US Web Coated (SWOP) v2; renderer sRGB"),
    ("Body text, grid, most rules", "0.00 0.00 0.00 1.00", "#231F20", "100% K, relative-colorimetric. Not pure #000000"),
    ("Pink border fills", "0.00 1.00 0.00 0.00", "#EC008C", "Solid magenta; SVG paths use the rendered sRGB"),
    ("Outer double-frames (lavender)", "0.20 0.20 0.00 0.00", "#C7C4E2", "Student, table, grade, skills, remarks outer rules"),
    ("Grade red (0–39)", "0.00 1.00 1.00 0.00", "#ED1C24", "Pen color Red"),
    ("Grade blue (40–59)", "0.40 0.20 0.00 0.40", "#647B98", "Pen color Blue — a gray-blue, not pure blue"),
    ("Grade green (60–69)", "0.60 0.00 0.40 0.40", "#3B8476", "Pen color Green — a teal green"),
    ('"Score" header only', "0.40 0.40 0.00 0.00", "#9B95C9", "Lavender; other grade headers are #231F20"),
    ("Paper / badge fill", "0.00 0.00 0.00 0.00", "#FFFFFF", "White"),
    ("Skills inner rule and option strokes", "device / rich black", "#000000", "Checkbox outlines and the inner skills frame"),
]


def decode_cmap(data: bytes) -> dict[int, str]:
    text = data.decode("latin1", errors="replace")
    mapping: dict[int, str] = {}
    for src, dst in re.findall(r"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>", text):
        if len(dst) % 4 != 0:
            continue
        chars = "".join(chr(int(dst[i : i + 4], 16)) for i in range(0, len(dst), 4))
        chars = chars.replace("\x00", "")
        mapping[int(src, 16)] = chars
    return mapping


def decode_hex(hex_text: str, cmap: dict[int, str]) -> str:
    chars = []
    for i in range(0, len(hex_text) - 3, 4):
        cid = int(hex_text[i : i + 4], 16)
        chars.append(cmap.get(cid, ""))
    return "".join(chars)


def discover_fonts(doc: pymupdf.Document, page: pymupdf.Page) -> tuple[dict[str, str], dict[str, dict[int, str]]]:
    font_names: dict[str, str] = {}
    cmaps: dict[str, dict[int, str]] = {}
    for font in page.get_fonts(full=True):
        xref, _ext, _ftype, basefont, name = font[0], font[1], font[2], font[3], font[4]
        font_names[name] = basefont
        obj = doc.xref_object(xref)
        match = re.search(r"/ToUnicode\s+(\d+)\s+0\s+R", obj)
        if match:
            cmaps[name] = decode_cmap(doc.xref_stream(int(match.group(1))))
        else:
            cmaps[name] = {}
    return font_names, cmaps


TOKEN = re.compile(
    r"([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+Tm"
    r"|/(F\d+)\s+([0-9.]+)\s+Tf"
    r"|([0-9.\-]+)\s+([0-9.\-]+)\s+TD"
    r"|<([0-9A-Fa-f]+)>\s*Tj"
    r"|<([0-9A-Fa-f]+)>\s*'"
)


def parse_text_runs(
    raw: str,
    font_names: dict[str, str],
    cmaps: dict[str, dict[int, str]],
    page_h: float,
) -> list[dict]:
    """Tf survives across text objects. `'` and a vertical TD start a new line."""
    runs: list[dict] = []
    font_key = None
    tf_size = None

    def flush(buf: list[str], a: float, d: float, e: float, f: float) -> None:
        text = "".join(buf).replace("\x00", "")
        text = re.sub(r"[ \t]+", " ", text).strip()
        if not text or font_key is None or tf_size is None:
            return
        runs.append(
            {
                "text": text,
                "font": font_names.get(font_key, font_key),
                "fontKey": font_key,
                "tfSizePt": round(tf_size, 4),
                "hScale": round(a, 4),
                "vScale": round(d, 4),
                "horizontalSizePt": round(tf_size * abs(a), 3),
                "verticalSizePt": round(tf_size * abs(d), 3),
                "baselineXPt": round(e, 2),
                "baselineFromTopPt": round(page_h - f, 2),
                "pdfBaselineYPt": round(f, 2),
            }
        )

    for block in re.findall(r"BT(.*?)ET", raw, flags=re.S):
        a = d = e = f = None
        buf: list[str] = []
        line_e = line_f = None
        leading = 0.0
        for match in TOKEN.finditer(block):
            if match.group(1) is not None:
                if buf and a is not None:
                    flush(buf, a, d, line_e, line_f)
                    buf = []
                a, _b, _c, d, e, f = (float(match.group(i)) for i in range(1, 7))
                line_e, line_f = e, f
            elif match.group(7) is not None:
                font_key = match.group(7)
                tf_size = float(match.group(8))
            elif match.group(9) is not None:
                tx, ty = float(match.group(9)), float(match.group(10))
                leading = -ty
                if abs(ty) > 0.01 and buf and a is not None:
                    flush(buf, a, d, line_e, line_f)
                    buf = []
                    line_e = (line_e if line_e is not None else e) + tx * a
                    line_f = (line_f if line_f is not None else f) + ty * d
                elif a is not None and line_e is not None:
                    line_e += tx * a
                    line_f += ty * d
            elif match.group(11) is not None:
                if a is None or font_key is None:
                    continue
                buf.append(decode_hex(match.group(11), cmaps.get(font_key, {})))
            elif match.group(12) is not None:
                if buf and a is not None:
                    flush(buf, a, d, line_e, line_f)
                    buf = []
                if a is None or font_key is None or line_f is None:
                    continue
                line_f = line_f - leading * d
                buf = [decode_hex(match.group(12), cmaps.get(font_key, {}))]
                flush(buf, a, d, line_e, line_f)
                buf = []
        if buf and a is not None:
            flush(buf, a, d, line_e, line_f)
    return runs


def role_for(run: dict) -> str:
    text = run["text"]
    font = run["font"]
    if font == "CooperBlack":
        return "School name"
    if font == "AgencyFB-Reg":
        return "Address line"
    if font == "AlfaSlabOne-Regular":
        return "Assessment badge"
    if text in {"NAME:", "TERM", "TERM:", "TOTAL SCORE:", "CLASS:", "REMARK:", "CLASS HIGHEST SCORE:"} or text.startswith(
        "CLASS HIGHEST"
    ):
        return "Student-info label"
    if text in {"S/N", "SUBJECT", "TOTAL C.A", "EXAMS", "TOTAL", "REMARK"} or text in {"40", "60", "100"}:
        return "Table header"
    if re.fullmatch(r"\d{1,2}\.", text):
        return "Row number"
    if font == "BaskOldFace" and not re.fullmatch(r"\d{1,2}\.", text):
        return "Subject name"
    if text in {"Score", "Pen", "Grande", "Key"}:
        return "Grade header"
    if re.match(r"^\d", text) or text in {"Red", "Blue", "Green", "Black", "F", "D", "C", "B", "A", "Poor", "Fair", "Good", "V.Good", "Excellent"}:
        if font == "TimesNewRomanPSMT":
            return "Grade scale cell"
    if text in {"Skills", "Pronunciation", "Class Participation", "Neatness", "Obedience", "Self-control", "Punctuality"} or text.strip() in {"A", "B", "C", "D"}:
        return "Skills label"
    if "Remark" in text or text.startswith("Class attendance") or text.startswith("Next term"):
        return "Bottom remark line"
    return "Other"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Extract Nuryn result-sheet geometry and SVG artwork from a CorelDRAW PDF.")
    parser.add_argument("--pdf", type=Path, default=DEFAULT_PDF, help="Source PDF path")
    parser.add_argument("--svg-src", type=Path, default=None, help="Optional cached MuPDF SVG path")
    parser.add_argument("--geometry-out", type=Path, default=LAYOUT / "pdf-geometry.json", help="Output geometry JSON path")
    parser.add_argument("--artwork-out", type=Path, default=ASSETS / "sheet-artwork.svg", help="Output sheet artwork SVG path")
    parser.add_argument("--border-out", type=Path, default=ASSETS / "decorative-border.svg", help="Output decorative border SVG path")
    parser.add_argument("--expected-rows", type=int, default=23, help="Expected number of subject rows")
    parser.add_argument("--skip-border", action="store_true", help="Do not overwrite decorative-border.svg")
    parser.add_argument("--skip-rasters", action="store_true", help="Do not extract standalone raster PNGs")
    parser.add_argument("--skip-docs", action="store_true", help="Do not overwrite docs/forensic-spec.md")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    args.geometry_out.parent.mkdir(parents=True, exist_ok=True)
    args.artwork_out.parent.mkdir(parents=True, exist_ok=True)
    if not args.skip_border:
        args.border_out.parent.mkdir(parents=True, exist_ok=True)
    if not args.skip_rasters:
        EXTRACTED.mkdir(parents=True, exist_ok=True)
    if not args.skip_docs:
        DOCS.mkdir(parents=True, exist_ok=True)

    doc = pymupdf.open(args.pdf)
    page = doc[0]
    page_h = page.rect.height
    raw = page.read_contents().decode("latin1", errors="replace")

    font_names, cmaps = discover_fonts(doc, page)
    runs = parse_text_runs(raw, font_names, cmaps, page_h)
    drawings = page.get_drawings()

    # Collect unique table row bands across all six columns so a single missing
    # cell stroke in CorelDRAW export never drops a subject row.
    row_bands: dict[float, pymupdf.Rect] = {}
    for d in drawings:
        r = d["rect"]
        if 35 < r.x0 < 540 and 240 < r.y0 < 645 and 10 < r.height < 32 and r.width > 30:
            y_key = round(r.y0, 1)
            if y_key not in row_bands or r.width > row_bands[y_key].width:
                row_bands[y_key] = r
    ordered_rows = [row_bands[k] for k in sorted(row_bands)]
    if not ordered_rows:
        raise SystemExit("no table rows found in PDF")
    header = ordered_rows[0]
    data_rows = ordered_rows[1:]
    if len(data_rows) != args.expected_rows:
        raise SystemExit(f"expected {args.expected_rows} subject rows, found {len(data_rows)}")

    columns = {}
    header_y = header.y0
    for d in drawings:
        r = d["rect"]
        if abs(r.y0 - header_y) > 0.25 or r.height > 32:
            continue
        columns[round(r.x0, 2)] = {
            "x": round(r.x0, 2),
            "w": round(r.width, 2),
            "y": round(r.y0, 2),
            "h": round(r.height, 2),
        }
    ordered_cols = [columns[k] for k in sorted(columns)]
    col_names = ["sn", "subject", "ca", "exams", "total", "remark"]
    if len(ordered_cols) != 6:
        raise SystemExit(f"expected 6 header cells, found {len(ordered_cols)}: {ordered_cols}")
    column_map = dict(zip(col_names, ordered_cols))

    pills = []
    for d in drawings:
        r = d["rect"]
        if abs(r.width - 15.0) < 0.2 and 5.0 < r.height < 5.6:
            pills.append(r)
    pills.sort(key=lambda r: (round(r.y0, 1), r.x0))
    rows_of_pills: list[list] = []
    for r in pills:
        if not rows_of_pills or abs(r.y0 - rows_of_pills[-1][0].y0) > 1.0:
            rows_of_pills.append([r])
        else:
            rows_of_pills[-1].append(r)
    if len(rows_of_pills) != 7 or any(len(row) != 4 for row in rows_of_pills):
        raise SystemExit(f"unexpected skill pills: {[len(r) for r in rows_of_pills]}")

    skill_ids = [
        "pronunciation",
        "classParticipation",
        "neatness",
        "obedience",
        "selfControl",
        "punctuality",
    ]
    skills = []
    for sid, row in zip(skill_ids, rows_of_pills[1:]):
        row = sorted(row, key=lambda r: r.x0)
        skills.append(
            {
                "id": sid,
                "boxes": {
                    letter: {
                        "x": round(rect.x0, 2),
                        "y": round(rect.y0, 2),
                        "w": round(rect.width, 2),
                        "h": round(rect.height, 2),
                    }
                    for letter, rect in zip("ABCD", row)
                },
            }
        )

    remark_runs = [r for r in runs if r["text"].startswith(("Teachers Remark", "Class attendance", "Head Teacher", "Next term"))]
    trace = page.get_texttrace()
    remark_fields = []
    ids = ["teacherRemark", "attendance", "headTeacherRemark", "nextTermBegins"]
    for rid, run in zip(ids, remark_runs):
        first_dot_x = None
        top = None
        bottom = None
        prefix = run["text"].split(".")[0]
        for span in trace:
            text = "".join(chr(c[0]) for c in span["chars"])
            if not text.startswith(prefix[:8]):
                continue
            for ch in span["chars"]:
                if chr(ch[0]) == ".":
                    first_dot_x = ch[2][0]
                    top = ch[3][1]
                    bottom = ch[3][3]
                    break
            if first_dot_x is not None:
                break
        if first_dot_x is None:
            raise SystemExit(f"no dots for {run['text'][:30]}")
        remark_fields.append(
            {
                "id": rid,
                "x": round(first_dot_x, 2),
                "y": round(top, 2),
                "w": round(545.0 - first_dot_x, 2),
                "h": round(bottom - top, 2),
                "fontPt": run["verticalSizePt"],
                "hScale": run["hScale"],
            }
        )

    geometry = {
        "page": {"widthPt": round(page.rect.width, 4), "heightPt": round(page.rect.height, 4)},
        "columns": {name: {"x": col["x"], "w": col["w"]} for name, col in column_map.items()},
        "headerRow": {"y": round(header.y0, 2), "h": round(header.height, 2)},
        "rows": [{"y": round(r.y0, 2), "h": round(r.height, 2)} for r in data_rows],
        "student": {
            "name": {"x": 84.0, "y": 183.28, "w": 228.0, "h": 10.0, "fontPt": 10.0, "hScale": 1.1662},
            "term": {"x": 88.0, "y": 197.08, "w": 224.0, "h": 10.0, "fontPt": 10.0, "hScale": 1.1662},
            "totalScore": {"x": 131.0, "y": 210.48, "w": 180.0, "h": 10.0, "fontPt": 10.0, "hScale": 1.1662},
            "className": {"x": 368.0, "y": 183.28, "w": 174.0, "h": 10.0, "fontPt": 10.0, "hScale": 1.1662},
            "remark": {"x": 384.0, "y": 196.97, "w": 158.0, "h": 10.0, "fontPt": 10.0, "hScale": 1.1662},
            "classHighest": {"x": 468.0, "y": 210.38, "w": 76.0, "h": 10.0, "fontPt": 10.0, "hScale": 1.1662},
        },
        "skills": skills,
        "remarks": remark_fields,
        "cellInsetPt": 1.55,
    }
    args.geometry_out.write_text(json.dumps(geometry, indent=2) + "\n")

    if args.svg_src and args.svg_src.exists():
        svg = args.svg_src.read_text()
    else:
        svg = page.get_svg_image(text_as_path=1)
        if args.svg_src:
            args.svg_src.parent.mkdir(parents=True, exist_ok=True)
            args.svg_src.write_text(svg)

    pink_re = re.compile(r'<path\b[^>]*fill="#ec008c"[^>]*/>\s*', re.I)
    pinks = pink_re.findall(svg)
    if len(pinks) != 28:
        raise SystemExit(f"expected 28 pink paths, found {len(pinks)}")
    art = pink_re.sub("", svg)
    art = art.replace(
        'width="595.2756" height="841.8898"',
        'width="100%" height="100%" preserveAspectRatio="xMidYMid meet"',
        1,
    )
    args.artwork_out.write_text(art)
    if not args.skip_border:
        border = (
            '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" '
            'width="100%" height="100%" viewBox="0 0 595.2756 841.8898" '
            'preserveAspectRatio="xMidYMid meet">\n'
            + "".join(pinks)
            + "</svg>\n"
        )
        args.border_out.write_text(border)

    if not args.skip_rasters:
        for xref, name in ((13, "logo-crest"), (17, "watermark"), (42, "logo-inner-plate")):
            pix = pymupdf.Pixmap(doc, xref)
            if pix.colorspace and pix.colorspace.n == 4:
                pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
            pix.save(EXTRACTED / f"{name}.png")

    if not args.skip_docs:
        lines = [
            "# Forensic specification — Nuryn end-of-term assessment",
            "",
            f"Source: `{args.pdf.name}`, one A4 page, MediaBox `{page.rect.width:.4f} × {page.rect.height:.4f}` pt.",
            "",
            "| Role | Text | Font | Tf size (pt) | H scale | V size (pt) | H size (pt) | Baseline from top |",
            "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |",
        ]
        for run in runs:
            text = run["text"].replace("|", "\\|")
            if len(text) > 72:
                text = text[:69] + "…"
            lines.append(
                f"| {role_for(run)} | {text} | `{run['font']}` | {run['tfSizePt']} | {run['hScale']} | {run['verticalSizePt']} | {run['horizontalSizePt']} | {run['baselineFromTopPt']} |"
            )
        (DOCS / "forensic-spec.md").write_text("\n".join(lines) + "\n")

    print("runs", len(runs))
    print("artwork", args.artwork_out.stat().st_size)
    print("rows", len(data_rows), "skills", len(skills), "remarks", len(remark_fields))


if __name__ == "__main__":
    main()
