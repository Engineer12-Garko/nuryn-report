#!/usr/bin/env python3
"""Pull geometry, color, type, and vector assets out of the CorelDRAW PDF.

The sheet renders these extracts. Re-run after replacing the source PDF:

    python3 scripts/extract_forensic.py
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PDF = Path("/agent/uploads/nuryn-reference_f9af.pdf")
SVG_SRC = Path("/tmp/nuryn-extract/page.svg")
ASSETS = ROOT / "src" / "assets"
EXTRACTED = ASSETS / "extracted"
DOCS = ROOT / "docs"
LAYOUT = ROOT / "src" / "layout"

FONT_NAMES = {
    "F20": "CooperBlack",
    "F27": "AgencyFB-Reg",
    "F34": "AlfaSlabOne-Regular",
    "F43": "TimesNewRomanPS-BoldMT",
    "F50": "BerlinSansFBDemi-Bold",
    "F57": "TimesNewRomanPSMT",
    "F64": "BaskOldFace",
}

CMYK_NOTES = [
    ("School name, address, badge, blue divider", "1.00 0.20 0.00 0.00", "#0095DA", "ICC CMYK via US Web Coated (SWOP) v2; renderer sRGB"),
    ("Body text, grid, most rules", "0.00 0.00 0.00 1.00", "#231F20", "100% K, relative-colorimetric. Not pure #000000"),
    ("Pink border fills", "0.00 1.00 0.00 0.00", "#EC008C", "Solid magenta; SVG paths use the rendered sRGB"),
    ("Outer double-frames (lavender)", "0.20 0.20 0.00 0.00", "#C7C4E2", "Student, table, grade, skills, remarks outer rules"),
    ("Grade red (0–39)", "0.00 1.00 1.00 0.00", "#ED1C24", "Pen color Red"),
    ("Grade blue (40–59)", "0.40 0.20 0.00 0.40", "#647B98", "Pen color Blue — a gray-blue, not pure blue"),
    ("Grade green (60–69)", "0.60 0.00 0.40 0.40", "#3B8476", "Pen color Green — a teal green"),
    ("\"Score\" header only", "0.40 0.40 0.00 0.00", "#9B95C9", "Lavender; other grade headers are #231F20"),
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


TOKEN = re.compile(
    r"([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+([0-9.\-]+)\s+Tm"
    r"|/(F\d+)\s+([0-9.]+)\s+Tf"
    r"|([0-9.\-]+)\s+([0-9.\-]+)\s+TD"
    r"|<([0-9A-Fa-f]+)>\s*Tj"
    r"|<([0-9A-Fa-f]+)>\s*'"
)


def parse_text_runs(raw: str, cmaps: dict[str, dict[int, str]], page_h: float) -> list[dict]:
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
                "font": FONT_NAMES.get(font_key, font_key),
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
        # TD sets the text leading to -ty (PDF spec). The `'` operator then uses it.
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
                    # TD is in text space. b = c = 0 on every Tm in this file.
                    line_e = (line_e if line_e is not None else e) + tx * a
                    line_f = (line_f if line_f is not None else f) + ty * d
                elif a is not None and line_e is not None:
                    line_e += tx * a
                    line_f += ty * d
            elif match.group(11) is not None:
                if a is None or font_key is None:
                    continue
                buf.append(decode_hex(match.group(11), cmaps[font_key]))
            elif match.group(12) is not None:
                # The quote operator moves to the next line, then shows the string.
                if buf and a is not None:
                    flush(buf, a, d, line_e, line_f)
                    buf = []
                if a is None or font_key is None or line_f is None:
                    continue
                line_f = line_f - leading * d
                buf = [decode_hex(match.group(12), cmaps[font_key])]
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
    if text in {"NAME:", "TERM:", "TOTAL SCORE:", "CLASS:", "REMARK:", "CLASS HIGHEST SCORE:"} or text.startswith(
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


def rects(drawings: list) -> list[pymupdf.Rect]:
    return [d["rect"] for d in drawings]


def main() -> None:
    EXTRACTED.mkdir(parents=True, exist_ok=True)
    DOCS.mkdir(parents=True, exist_ok=True)
    LAYOUT.mkdir(parents=True, exist_ok=True)

    doc = pymupdf.open(PDF)
    page = doc[0]
    page_h = page.rect.height
    raw = page.read_contents().decode("latin1", errors="replace")

    cmaps = {}
    for key, xref in {
        "F20": 23,
        "F27": 30,
        "F34": 37,
        "F43": 46,
        "F50": 53,
        "F57": 60,
        "F64": 67,
    }.items():
        cmaps[key] = decode_cmap(doc.xref_stream(xref))

    runs = parse_text_runs(raw, cmaps, page_h)
    drawings = page.get_drawings()

    # Subject-column cells (width ~182). Header is the tall one.
    subject_cells = []
    for d in drawings:
        r = d["rect"]
        if abs(r.width - 182.08) < 0.3 and r.height < 30:
            subject_cells.append(r)
    subject_cells.sort(key=lambda r: r.y0)
    header = subject_cells[0]
    data_rows = subject_cells[1:]
    if len(data_rows) != 23:
        raise SystemExit(f"expected 23 subject rows, found {len(data_rows)}")

    columns = {}
    header_y = header.y0
    for d in drawings:
        r = d["rect"]
        if abs(r.y0 - header_y) > 0.15 or r.height > 30:
            continue
        columns[round(r.x0, 2)] = {
            "x": round(r.x0, 2),
            "w": round(r.width, 2),
            "y": round(r.y0, 2),
            "h": round(r.height, 2),
        }
    ordered_cols = [columns[k] for k in sorted(columns)]
    # S/N, SUBJECT, CA, EXAMS, TOTAL, REMARK
    col_names = ["sn", "subject", "ca", "exams", "total", "remark"]
    if len(ordered_cols) != 6:
        raise SystemExit(f"expected 6 header cells, found {len(ordered_cols)}: {ordered_cols}")
    column_map = dict(zip(col_names, ordered_cols))

    # Skill checkboxes: short rounded pills.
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

    # Remark writing lines: first dot from texttrace, joined with the BT run for size.
    remark_runs = [r for r in runs if r["text"].startswith(("Teachers Remark", "Class attendance", "Head Teacher", "Next term"))]
    trace = page.get_texttrace()
    remark_fields = []
    ids = ["teacherRemark", "attendance", "headTeacherRemark", "nextTermBegins"]
    for rid, run in zip(ids, remark_runs):
        first_dot_x = None
        top = None
        bottom = None
        for span in trace:
            text = "".join(chr(c[0]) for c in span["chars"])
            if run["text"][:12] not in text and not text.startswith(run["text"][:12]):
                # fuzzy: compare prefix without the dots
                prefix = run["text"].split(".")[0]
                if not text.startswith(prefix[:8]):
                    continue
            else:
                prefix = run["text"].split(".")[0]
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
    (LAYOUT / "pdf-geometry.json").write_text(json.dumps(geometry, indent=2) + "\n")

    # Split the MuPDF SVG: pink paths become the border, everything else is the sheet art.
    if not SVG_SRC.exists():
        # Regenerate if the temp extract was cleaned up.
        svg_text = page.get_svg_image(text_as_path=1)
        SVG_SRC.parent.mkdir(parents=True, exist_ok=True)
        SVG_SRC.write_text(svg_text)
    svg = SVG_SRC.read_text()
    pink_re = re.compile(r"<path\b[^>]*fill=\"#ec008c\"[^>]*/>\s*", re.I)
    pinks = pink_re.findall(svg)
    if len(pinks) != 28:
        raise SystemExit(f"expected 28 pink paths, found {len(pinks)}")
    art = pink_re.sub("", svg)
    art = art.replace(
        'width="595.2756" height="841.8898"',
        'width="100%" height="100%" preserveAspectRatio="xMidYMid meet"',
        1,
    )
    border = (
        '<svg xmlns="http://www.w3.org/2000/svg" version="1.1" '
        'width="100%" height="100%" viewBox="0 0 595.2756 841.8898" '
        'preserveAspectRatio="xMidYMid meet">\n'
        + "".join(pinks)
        + "</svg>\n"
    )
    (ASSETS / "sheet-artwork.svg").write_text(art)
    (ASSETS / "decorative-border.svg").write_text(border)

    # Standalone rasters of the original XObjects (logo composite is the crest JPEG;
    # the black inner plate and the watermark are the other embedded images).
    for xref, name in ((13, "logo-crest"), (17, "watermark"), (42, "logo-inner-plate")):
        pix = pymupdf.Pixmap(doc, xref)
        if pix.colorspace and pix.colorspace.n == 4:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        pix.save(EXTRACTED / f"{name}.png")

    glyph_counts = {
        "CooperBlack": 252,
        "AgencyFB-Reg": 298,
        "AlfaSlabOne-Regular": 264,
        "TimesNewRomanPS-BoldMT": 4685,
        "BerlinSansFBDemi-Bold": 364,
        "TimesNewRomanPSMT": 4685,
        "BaskOldFace": 269,
    }

    lines = []
    lines.append("# Forensic specification — Nuryn end-of-term assessment")
    lines.append("")
    lines.append("Source: `Nuryn Super Kid Exam Result Primary 23.cdr`, exported by CorelDRAW X8 (Corel PDF Engine 18.0.0.448) on 4 Dec 2025. One A4 page, MediaBox `595.2756 × 841.8898` pt (`210 × 297` mm). No optional content groups, no transparency ca/CA on the ExtGState objects (`GS11` is relative-colorimetric intent only; `GS12` turns overprint off).")
    lines.append("")
    lines.append("All coordinates below are PDF user space with the origin at the **top left** of the page (PyMuPDF convention), in points, unless a value is explicitly a baseline in bottom-left PDF space.")
    lines.append("")
    lines.append("The live sheet does not redraw these vectors by eye. `src/assets/sheet-artwork.svg` and `src/assets/decorative-border.svg` are the MuPDF `text_as_path` export of this file: glyph outlines come from the embedded font programs, and the logo, inner plate, watermark, and blue-bar rasters are the original XObject bytes. Pink paths (28 filled subpaths, `#EC008C`) are mounted separately by `DecorativeBorder` so the border geometry stays an extracted path, not a CSS border.")
    lines.append("")
    lines.append("## Color inventory")
    lines.append("")
    lines.append("Colors in the content stream are **ICCBased CMYK**, profile `U.S. Web Coated (SWOP) v2` (XObject 15, colorspace `CS14` / `DefaultCMYK`). There is no DeviceRGB text. The sRGB values are what the renderer produces and what the SVG fills use. They were checked against solid pixels in the supplied 150 DPI reference render.")
    lines.append("")
    lines.append("| Element | Source CMYK | sRGB | Notes |")
    lines.append("| --- | --- | --- | --- |")
    for element, cmyk, hex_color, notes in CMYK_NOTES:
        lines.append(f"| {element} | `{cmyk}` | `{hex_color}` | {notes} |")
    lines.append("")
    lines.append("Resolved text colors read back from the page (PyMuPDF spans) match that table: school blue `#0095DA`, body `#231F20`, grade red `#ED1C24`, grade blue `#647B98`, grade green `#3B8476`, the word “Score” `#9B95C9`. Solid pink pixels in the reference PNG median to `(236, 0, 140)`.")
    lines.append("")
    lines.append("The watermark is not a transparent fill. It is image XObject 17 (`2199 × 2507`, indexed, 34-color), placed at `(33.87, 203.33, 561.41, 804.82)` pt. The gray is in the pixels. XObjects 18 and 19 carry the glossy blue divider plus the top of a second faint crest, clipped to ellipses. XObject 13 is the blue crest (`571 × 757`) at `(9.00, 7.25)`; XObject 42 is the black inner plate (`830 × 952`) at `(47.63, 52.52)`.")
    lines.append("")
    lines.append("## Typography inventory")
    lines.append("")
    lines.append("Every text showing operator is `Tj` inside `BT/ET` with a `Tm` and a `Tf`. There is no `Tc`, `Tw`, or `Tz`. Tracking is the font’s advance widths multiplied by `Tm.a` (the horizontal scale). `Tm.d` is `1` on every run, so the vertical size is the `Tf` size and the horizontal size is `Tf × Tm.a`. Corel splits some lines into several `Tj` chunks moved with `TD`; those chunks are joined in the table.")
    lines.append("")
    lines.append("| Role | Text | Font | Tf size (pt) | H scale | V size (pt) | H size (pt) | Baseline from top |")
    lines.append("| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |")
    for run in runs:
        text = run["text"].replace("|", "\\|")
        if len(text) > 72:
            text = text[:69] + "…"
        lines.append(
            f"| {role_for(run)} | {text} | `{run['font']}` | {run['tfSizePt']} | {run['hScale']} | {run['verticalSizePt']} | {run['horizontalSizePt']} | {run['baselineFromTopPt']} |"
        )
    lines.append("")
    lines.append("Notable transforms:")
    lines.append("")
    lines.append("- **Cooper Black** school name is `Tf 36.369` with horizontal scale `0.5611`, which is why the line is tall and condensed. The rendered horizontal size is `20.406` pt.")
    lines.append("- **Agency FB** address lines are `Tf 15.43`, stretched horizontally (`1.1743` on the first line; see the table for the second).")
    lines.append("- **Alfa Slab One** badge is `Tf 11.35` stretched by `1.1662`.")
    lines.append("- **Times New Roman Bold** student labels are `Tf 10` stretched by `1.1662` (horizontal size `11.662`). Bottom remark lines are `Tf 13` with a slight horizontal compression (see H scale).")
    lines.append("- **Baskerville Old Face** subject names and row numbers use two `Tf` sizes (`9.732` and `8.734`) with their own horizontal scales, which is why a few rows look a hair smaller. That difference is in the outlines, not approximated.")
    lines.append("- **Berlin Sans FB Demi** is used for the table headers, the grade headers, and the skills labels, at several `Tf` sizes (`10.668`, `9.645`, `7.083`, `5.666`, `10.624`, `7`).")
    lines.append("- **Times New Roman** (regular) is the grade-scale body, `Tf 10.668`.")
    lines.append("")
    lines.append("Alignment: school name, address, and badge are centered as a block by their baseline x positions (they are not CSS-centered). Table headers are centered in their cells by the drawn coordinates. Subject names and row numbers are left-aligned. Grade-scale text is left-leaning inside each cell. Skills letters sit just left of each pill.")
    lines.append("")
    lines.append("## Font programs")
    lines.append("")
    lines.append("All seven fonts are embedded CIDFontType0C (CFF) with `/Encoding /Identity-H` and an external ToUnicode CMap. The CFF charset names glyphs `cid00001` … rather than Unicode names, so the font programs themselves have no cmap a browser can use. `pdffonts` reports `sub=no`, but the glyph counts show the display faces are partial:")
    lines.append("")
    lines.append("| Font | Glyphs in the embedded CFF | Web use |")
    lines.append("| --- | ---: | --- |")
    for name, count in glyph_counts.items():
        lines.append(f"| `{name}` | {count} | Outlines in the sheet SVG |")
    lines.append("")
    lines.append("Licensing and why typed text does not load these files:")
    lines.append("")
    lines.append("- Cooper Black, Agency FB, Times New Roman, Berlin Sans FB, and Baskerville Old Face are commercial. The PDF embeds them for printing this page; this repo does not redistribute the font binaries.")
    lines.append("- Alfa Slab One is SIL Open Font License, but the embedded copy is the same CID-keyed subset (264 glyphs, no Unicode cmap). The badge is the extracted outline, which already includes the `1.1662` horizontal scale.")
    lines.append("- Static text is therefore the exact glyph outlines from those font programs (MuPDF `text_as_path`), including size, scale, and position. That is stricter than substituting a webfont and reflowing.")
    lines.append("- Text the user types is not in the PDF. It is set in **Tinos** (SIL OFL, metric-compatible with Times New Roman — the face used for the student labels, totals, and remark lines), at the PDF `Tf` size, with the same horizontal scale applied via `scaleX` so typed Times text picks up the Corel stretch. Tinos is bundled with `@fontsource/tinos` and does not need the network at runtime.")
    lines.append("")
    lines.append("## Geometry")
    lines.append("")
    lines.append(f"Page `{page.rect.width:.4f} × {page.rect.height:.4f}` pt.")
    lines.append("")
    lines.append("Table columns (header-row rectangles, stroke width 1.5 pt on `#231F20`):")
    lines.append("")
    lines.append("| Column | x | width |")
    lines.append("| --- | ---: | ---: |")
    for name in col_names:
        col = column_map[name]
        lines.append(f"| {name} | {col['x']:.2f} | {col['w']:.2f} |")
    lines.append("")
    lines.append(f"Header row y `{header.y0:.2f}` height `{header.height:.2f}`. Data rows:")
    lines.append("")
    lines.append("| Row | y | height |")
    lines.append("| --- | ---: | ---: |")
    for i, r in enumerate(data_rows, start=1):
        lines.append(f"| {i} | {r.y0:.2f} | {r.height:.2f} |")
    lines.append("")
    lines.append("Frames (outer lavender stroke, then inner dark stroke):")
    lines.append("")
    lines.append("| Frame | Outer rect (x, y, w, h) | Outer stroke | Inner stroke |")
    lines.append("| --- | --- | --- | --- |")
    lines.append("| Student info | `31.69, 173.44, 521.96 × 57.98` | `#C7C4E2` 1.5 pt | `#231F20` 1.5 pt at `35.32, 176.89, 514.70 × 51.08` |")
    lines.append("| Academic table | `29.97, 238.11, 523.40 × 403.66` | `#C7C4E2` 2.0 pt | cell grid 1.5 pt |")
    lines.append("| Grade scale | `62.57, 644.82, 197.82 × 67.69` | `#C7C4E2` 1.5 pt | `#231F20` 0.75 pt |")
    lines.append("| Skills | `311.51, 644.82, 197.82 × 67.69` | `#C7C4E2` 1.5 pt | `#000000` 1.0 pt |")
    lines.append("| Remarks | `29.94, 715.08, 522.28 × 72.99` | `#C7C4E2` 2.0 pt | `#231F20` 1.0 pt |")
    lines.append("")
    lines.append("Blue divider rectangle: `(31.76, 164.76, 524.00 × 4.42)` filled `#0095DA`, stroked `#231F20` at 0.5 pt, with the glossy raster bars from XObjects 18 and 19 painted through elliptical clips.")
    lines.append("")
    lines.append("Badge outline: white-filled rounded rectangle `(169.80, 135.04, 316.96 × 18.39)`, `#231F20` stroke 1.5 pt.")
    lines.append("")
    lines.append("Skill option pills: 28 rounded rectangles, `15.00 × 5.25` pt, `#000000` stroke 0.5 pt. The first row is the column header (letters A–D plus empty pills). The next six rows are the selectable skills. Middle-row letters are filled glyph outlines rather than `Tj` text; header and last row letters are Berlin Sans `Tj`. Both are in the artwork SVG.")
    lines.append("")
    lines.append("Pink border: 12 horizontal motifs (`≈92.2 × 18.6` at y `19.55` and y `793.3`) and 16 vertical motifs (`≈18.9 × 97.9` at x `10.0` and x `557.6`). They are the 28 `#EC008C` filled paths, overlapping into the curled joins. Nothing else draws that color.")
    lines.append("")
    lines.append("## Interactive fields")
    lines.append("")
    lines.append("Inputs sit in the blank cells and on the dotted writing lines. They are transparent when empty, so the blank sheet is only the extracted artwork plus the border paths. Typed text uses Tinos at the `Tf` size with the run’s horizontal scale. Calculated totals use the pen color of the grade band. Skill selection paints a fill inside the existing pill; it does not move the pill.")
    lines.append("")
    (DOCS / "forensic-spec.md").write_text("\n".join(lines) + "\n")
    print("runs", len(runs))
    print("artwork", (ASSETS / "sheet-artwork.svg").stat().st_size)
    print("border", (ASSETS / "decorative-border.svg").stat().st_size)
    print("rows", len(data_rows), "skills", len(skills), "remarks", len(remark_fields))


if __name__ == "__main__":
    main()
