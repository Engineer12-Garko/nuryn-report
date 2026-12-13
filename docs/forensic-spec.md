# Forensic specification — Nuryn end-of-term assessment

Source: `Nuryn Super Kid Exam Result Primary 23.cdr`, exported by CorelDRAW X8 (Corel PDF Engine 18.0.0.448) on 4 Dec 2025. One A4 page, MediaBox `595.2756 × 841.8898` pt (`210 × 297` mm). No optional content groups, no transparency ca/CA on the ExtGState objects (`GS11` is relative-colorimetric intent only; `GS12` turns overprint off).

All coordinates below are PDF user space with the origin at the **top left** of the page (PyMuPDF convention), in points, unless a value is explicitly a baseline in bottom-left PDF space.

The live sheet does not redraw these vectors by eye. `src/assets/sheet-artwork.svg` and `src/assets/decorative-border.svg` are the MuPDF `text_as_path` export of this file: glyph outlines come from the embedded font programs, and the logo, inner plate, watermark, and blue-bar rasters are the original XObject bytes. Pink paths (28 filled subpaths, `#EC008C`) are mounted separately by `DecorativeBorder` so the border geometry stays an extracted path, not a CSS border.

## Color inventory

Colors in the content stream are **ICCBased CMYK**, profile `U.S. Web Coated (SWOP) v2` (XObject 15, colorspace `CS14` / `DefaultCMYK`). There is no DeviceRGB text. The sRGB values are what the renderer produces and what the SVG fills use. They were checked against solid pixels in the supplied 150 DPI reference render.

| Element | Source CMYK | sRGB | Notes |
| --- | --- | --- | --- |
| School name, address, badge, blue divider | `1.00 0.20 0.00 0.00` | `#0095DA` | ICC CMYK via US Web Coated (SWOP) v2; renderer sRGB |
| Body text, grid, most rules | `0.00 0.00 0.00 1.00` | `#231F20` | 100% K, relative-colorimetric. Not pure #000000 |
| Pink border fills | `0.00 1.00 0.00 0.00` | `#EC008C` | Solid magenta; SVG paths use the rendered sRGB |
| Outer double-frames (lavender) | `0.20 0.20 0.00 0.00` | `#C7C4E2` | Student, table, grade, skills, remarks outer rules |
| Grade red (0–39) | `0.00 1.00 1.00 0.00` | `#ED1C24` | Pen color Red |
| Grade blue (40–59) | `0.40 0.20 0.00 0.40` | `#647B98` | Pen color Blue — a gray-blue, not pure blue |
| Grade green (60–69) | `0.60 0.00 0.40 0.40` | `#3B8476` | Pen color Green — a teal green |
| "Score" header only | `0.40 0.40 0.00 0.00` | `#9B95C9` | Lavender; other grade headers are #231F20 |
| Paper / badge fill | `0.00 0.00 0.00 0.00` | `#FFFFFF` | White |
| Skills inner rule and option strokes | `device / rich black` | `#000000` | Checkbox outlines and the inner skills frame |

Resolved text colors read back from the page (PyMuPDF spans) match that table: school blue `#0095DA`, body `#231F20`, grade red `#ED1C24`, grade blue `#647B98`, grade green `#3B8476`, the word “Score” `#9B95C9`. Solid pink pixels in the reference PNG median to `(236, 0, 140)`.

The watermark is not a transparent fill. It is image XObject 17 (`2199 × 2507`, indexed, 34-color), placed at `(33.87, 203.33, 561.41, 804.82)` pt. The gray is in the pixels. XObjects 18 and 19 carry the glossy blue divider plus the top of a second faint crest, clipped to ellipses. XObject 13 is the blue crest (`571 × 757`) at `(9.00, 7.25)`; XObject 42 is the black inner plate (`830 × 952`) at `(47.63, 52.52)`.

## Typography inventory

Every text showing operator is `Tj` inside `BT/ET` with a `Tm` and a `Tf`. There is no `Tc`, `Tw`, or `Tz`. Tracking is the font’s advance widths multiplied by `Tm.a` (the horizontal scale). `Tm.d` is `1` on every run, so the vertical size is the `Tf` size and the horizontal size is `Tf × Tm.a`. Corel splits some lines into several `Tj` chunks moved with `TD`; those chunks are joined in the table.

| Role | Text | Font | Tf size (pt) | H scale | V size (pt) | H size (pt) | Baseline from top |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| School name | NURYN SUPER KIDS ACADEMY KANO | `CooperBlack` | 36.369 | 0.5611 | 36.369 | 20.407 | 80.17 |
| Address line | No. 749 Zawachiki Unguwar Yamma Bahind Gasau Petroleum Station | `AgencyFB-Reg` | 15.43 | 1.1743 | 15.43 | 18.119 | 101.06 |
| Address line | Along Panshekara Road, kano state | `AgencyFB-Reg` | 15.43 | 1.1743 | 15.43 | 18.119 | 118.38 |
| Assessment badge | END OF TERM ACADEMIC ASSESSMENT | `AlfaSlabOne-Regular` | 11.35 | 1.1662 | 11.35 | 13.236 | 149.1 |
| Student-info label | NAME: | `TimesNewRomanPS-BoldMT` | 10.0 | 1.1662 | 10.0 | 11.662 | 190.86 |
| Student-info label | TERM: | `TimesNewRomanPS-BoldMT` | 10.0 | 1.1662 | 10.0 | 11.662 | 204.66 |
| Student-info label | TOTAL SCORE: | `TimesNewRomanPS-BoldMT` | 10.0 | 1.1662 | 10.0 | 11.662 | 218.06 |
| Student-info label | CLASS: | `TimesNewRomanPS-BoldMT` | 10.0 | 1.1662 | 10.0 | 11.662 | 190.86 |
| Student-info label | REMARK: | `TimesNewRomanPS-BoldMT` | 10.0 | 1.1662 | 10.0 | 11.662 | 204.55 |
| Student-info label | CLASS HIGHEST SCORE: | `TimesNewRomanPS-BoldMT` | 10.0 | 1.1662 | 10.0 | 11.662 | 217.96 |
| Grade header | Score | `BerlinSansFBDemi-Bold` | 10.668 | 0.9381 | 10.668 | 10.008 | 657.15 |
| Grade header | Pen | `BerlinSansFBDemi-Bold` | 10.668 | 0.9381 | 10.668 | 10.008 | 657.48 |
| Grade header | Grande | `BerlinSansFBDemi-Bold` | 10.668 | 0.9381 | 10.668 | 10.008 | 657.38 |
| Grade header | Key | `BerlinSansFBDemi-Bold` | 9.645 | 0.9381 | 9.645 | 9.048 | 656.98 |
| Grade scale cell | 0 - 39 | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 667.07 |
| Grade scale cell | 40 - 49 | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 676.97 |
| Grade scale cell | 50 - 59 | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 687.08 |
| Grade scale cell | 60 - 69 | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 696.77 |
| Grade scale cell | 70 - 100 | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 706.81 |
| Grade scale cell | Red | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 667.51 |
| Grade scale cell | Blue | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 677.21 |
| Grade scale cell | Blue | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 687.04 |
| Grade scale cell | Green | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 696.66 |
| Grade scale cell | Black | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 706.61 |
| Grade scale cell | F | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 667.6 |
| Grade scale cell | D | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 677.11 |
| Grade scale cell | C | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 687.38 |
| Grade scale cell | B | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 697.0 |
| Grade scale cell | A | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 707.01 |
| Grade scale cell | Poor | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 667.24 |
| Grade scale cell | Fair | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 676.97 |
| Grade scale cell | Good | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 686.91 |
| Grade scale cell | V.Good | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 697.09 |
| Grade scale cell | Excellent | `TimesNewRomanPSMT` | 10.668 | 0.9381 | 10.668 | 10.008 | 706.5 |
| Row number | 1. | `BaskOldFace` | 9.732 | 1.7444 | 9.732 | 16.977 | 277.92 |
| Row number | 2. | `BaskOldFace` | 9.732 | 1.7444 | 9.732 | 16.977 | 294.29 |
| Row number | 3. | `BaskOldFace` | 9.732 | 1.7444 | 9.732 | 16.977 | 311.13 |
| Row number | 4. | `BaskOldFace` | 9.732 | 1.7444 | 9.732 | 16.977 | 327.11 |
| Row number | 6. | `BaskOldFace` | 9.732 | 1.7444 | 9.732 | 16.977 | 360.52 |
| Row number | 7. | `BaskOldFace` | 9.732 | 1.7444 | 9.732 | 16.977 | 375.85 |
| Row number | 8. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 392.36 |
| Row number | 9. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 408.58 |
| Row number | 10. | `BaskOldFace` | 9.732 | 1.6696 | 9.732 | 16.249 | 424.35 |
| Row number | 11. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 441.01 |
| Row number | 12. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 456.78 |
| Row number | 13. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 473.3 |
| Row number | 14. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 489.51 |
| Row number | 19. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 570.38 |
| Row number | 15. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 505.58 |
| Row number | 20. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 586.44 |
| Row number | 16. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 521.21 |
| Row number | 21. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 602.07 |
| Row number | 5. | `BaskOldFace` | 9.732 | 1.7444 | 9.732 | 16.977 | 342.66 |
| Row number | 17. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 536.8 |
| Row number | 22. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 617.66 |
| Row number | 18. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 552.3 |
| Row number | 23. | `BaskOldFace` | 9.732 | 1.686 | 9.732 | 16.408 | 633.16 |
| Table header | TOTAL C.A | `BerlinSansFBDemi-Bold` | 7.083 | 1.7444 | 7.083 | 12.356 | 252.4 |
| Table header | EXAMS | `BerlinSansFBDemi-Bold` | 7.083 | 1.7444 | 7.083 | 12.356 | 252.57 |
| Table header | TOTAL | `BerlinSansFBDemi-Bold` | 7.083 | 1.7444 | 7.083 | 12.356 | 252.39 |
| Table header | REMARK | `BerlinSansFBDemi-Bold` | 7.083 | 1.7444 | 7.083 | 12.356 | 252.3 |
| Table header | 100 | `BerlinSansFBDemi-Bold` | 5.666 | 1.7444 | 5.666 | 9.884 | 262.62 |
| Table header | 60 | `BerlinSansFBDemi-Bold` | 5.666 | 1.7444 | 5.666 | 9.884 | 262.58 |
| Table header | 40 | `BerlinSansFBDemi-Bold` | 5.666 | 1.7444 | 5.666 | 9.884 | 262.6 |
| Table header | SUBJECT | `BerlinSansFBDemi-Bold` | 10.624 | 1.7444 | 10.624 | 18.533 | 261.45 |
| Table header | S/N | `BerlinSansFBDemi-Bold` | 10.624 | 1.7444 | 10.624 | 18.533 | 262.38 |
| Subject name | Identification of Alphabet | `BaskOldFace` | 8.734 | 1.9435 | 8.734 | 16.975 | 277.43 |
| Subject name | Identification of Numbers | `BaskOldFace` | 8.734 | 1.9435 | 8.734 | 16.975 | 293.56 |
| Subject name | Writing Alphabet | `BaskOldFace` | 8.734 | 1.9435 | 8.734 | 16.975 | 309.12 |
| Subject name | Writing Number | `BaskOldFace` | 8.734 | 1.9435 | 8.734 | 16.975 | 325.79 |
| Subject name | Reading Number | `BaskOldFace` | 8.734 | 1.9435 | 8.734 | 16.975 | 358.42 |
| Subject name | Moral Instruction/Religious | `BaskOldFace` | 8.734 | 1.8652 | 8.734 | 16.291 | 373.62 |
| Subject name | Social Studies | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 390.19 |
| Subject name | Reading Alphabet | `BaskOldFace` | 8.734 | 1.9435 | 8.734 | 16.975 | 342.22 |
| Subject name | Health Education | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 407.08 |
| Subject name | Nature Study | `BaskOldFace` | 8.734 | 1.8602 | 8.734 | 16.247 | 421.24 |
| Subject name | Spelling/Dictation | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 438.35 |
| Subject name | Hand Writing | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 455.6 |
| Subject name | Rhyme | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 471.13 |
| Subject name | Oral English | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 487.89 |
| Subject name | English Language | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 503.39 |
| Subject name | Fine Art | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 519.25 |
| Subject name | Computer | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 551.16 |
| Subject name | Primer Reading | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 600.54 |
| Subject name | Mathematic | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 534.99 |
| Subject name | Quantitative Reasoning | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 583.93 |
| Subject name | Verbal Reasoning | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 567.94 |
| Subject name | Phonetics | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 616.29 |
| Subject name | Grammar | `BaskOldFace` | 8.734 | 1.8784 | 8.734 | 16.406 | 631.39 |
| Bottom remark line | Teachers Remark: ....................................................… | `TimesNewRomanPS-BoldMT` | 13.0 | 0.9381 | 13.0 | 12.195 | 736.13 |
| Bottom remark line | Class attendance: ...................................................… | `TimesNewRomanPS-BoldMT` | 13.0 | 0.9387 | 13.0 | 12.203 | 750.53 |
| Bottom remark line | Head Teacher ‘s Remark: .............................................… | `TimesNewRomanPS-BoldMT` | 13.0 | 0.9381 | 13.0 | 12.195 | 766.37 |
| Bottom remark line | Next term begins: ...................................................… | `TimesNewRomanPS-BoldMT` | 13.0 | 0.9381 | 13.0 | 12.195 | 780.59 |
| Skills label | Skills | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 653.94 |
| Skills label | Pronunciation | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 662.99 |
| Skills label | Class Participation | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 672.04 |
| Skills label | Neatness | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 681.09 |
| Skills label | Obedience | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 690.14 |
| Skills label | Self-control | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 699.19 |
| Skills label | Punctuality | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 708.25 |
| Skills label | A | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 653.4 |
| Skills label | B | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 653.4 |
| Skills label | C | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 653.36 |
| Skills label | D | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 653.37 |
| Skills label | A | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 708.8 |
| Skills label | B | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 708.8 |
| Skills label | C | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 708.76 |
| Skills label | D | `BerlinSansFBDemi-Bold` | 7.0 | 0.9381 | 7.0 | 6.567 | 708.77 |

Notable transforms:

- **Cooper Black** school name is `Tf 36.369` with horizontal scale `0.5611`, which is why the line is tall and condensed. The rendered horizontal size is `20.406` pt.
- **Agency FB** address lines are `Tf 15.43`, stretched horizontally (`1.1743` on the first line; see the table for the second).
- **Alfa Slab One** badge is `Tf 11.35` stretched by `1.1662`.
- **Times New Roman Bold** student labels are `Tf 10` stretched by `1.1662` (horizontal size `11.662`). Bottom remark lines are `Tf 13` with a slight horizontal compression (see H scale).
- **Baskerville Old Face** subject names and row numbers use two `Tf` sizes (`9.732` and `8.734`) with their own horizontal scales, which is why a few rows look a hair smaller. That difference is in the outlines, not approximated.
- **Berlin Sans FB Demi** is used for the table headers, the grade headers, and the skills labels, at several `Tf` sizes (`10.668`, `9.645`, `7.083`, `5.666`, `10.624`, `7`).
- **Times New Roman** (regular) is the grade-scale body, `Tf 10.668`.

Alignment: school name, address, and badge are centered as a block by their baseline x positions (they are not CSS-centered). Table headers are centered in their cells by the drawn coordinates. Subject names and row numbers are left-aligned. Grade-scale text is left-leaning inside each cell. Skills letters sit just left of each pill.

## Font programs

All seven fonts are embedded CIDFontType0C (CFF) with `/Encoding /Identity-H` and an external ToUnicode CMap. The CFF charset names glyphs `cid00001` … rather than Unicode names, so the font programs themselves have no cmap a browser can use. `pdffonts` reports `sub=no`, but the glyph counts show the display faces are partial:

| Font | Glyphs in the embedded CFF | Web use |
| --- | ---: | --- |
| `CooperBlack` | 252 | Outlines in the sheet SVG |
| `AgencyFB-Reg` | 298 | Outlines in the sheet SVG |
| `AlfaSlabOne-Regular` | 264 | Outlines in the sheet SVG |
| `TimesNewRomanPS-BoldMT` | 4685 | Outlines in the sheet SVG |
| `BerlinSansFBDemi-Bold` | 364 | Outlines in the sheet SVG |
| `TimesNewRomanPSMT` | 4685 | Outlines in the sheet SVG |
| `BaskOldFace` | 269 | Outlines in the sheet SVG |

Licensing and why typed text does not load these files:

- Cooper Black, Agency FB, Times New Roman, Berlin Sans FB, and Baskerville Old Face are commercial. The PDF embeds them for printing this page; this repo does not redistribute the font binaries.
- Alfa Slab One is SIL Open Font License, but the embedded copy is the same CID-keyed subset (264 glyphs, no Unicode cmap). The badge is the extracted outline, which already includes the `1.1662` horizontal scale.
- Static text is therefore the exact glyph outlines from those font programs (MuPDF `text_as_path`), including size, scale, and position. That is stricter than substituting a webfont and reflowing.
- Text the user types is not in the PDF. It is set in **Tinos** (SIL OFL, metric-compatible with Times New Roman — the face used for the student labels, totals, and remark lines), at the PDF `Tf` size, with the same horizontal scale applied via `scaleX` so typed Times text picks up the Corel stretch. Tinos is bundled with `@fontsource/tinos` and does not need the network at runtime.

## Geometry

Page `595.2756 × 841.8898` pt.

Table columns (header-row rectangles, stroke width 1.5 pt on `#231F20`):

| Column | x | width |
| --- | ---: | ---: |
| sn | 37.71 | 38.80 |
| subject | 76.77 | 182.08 |
| ca | 258.85 | 69.60 |
| exams | 328.47 | 68.11 |
| total | 396.58 | 67.88 |
| remark | 464.46 | 80.55 |

Header row y `243.26` height `22.44`. Data rows:

| Row | y | height |
| --- | ---: | ---: |
| 1 | 265.60 | 16.17 |
| 2 | 281.77 | 16.17 |
| 3 | 297.95 | 16.17 |
| 4 | 314.12 | 16.17 |
| 5 | 330.29 | 16.17 |
| 6 | 346.46 | 16.17 |
| 7 | 362.64 | 16.17 |
| 8 | 378.81 | 16.17 |
| 9 | 394.98 | 16.17 |
| 10 | 411.16 | 16.17 |
| 11 | 427.33 | 16.17 |
| 12 | 443.50 | 16.17 |
| 13 | 459.82 | 16.17 |
| 14 | 476.00 | 16.17 |
| 15 | 492.17 | 16.17 |
| 16 | 508.34 | 16.17 |
| 17 | 524.51 | 16.17 |
| 18 | 540.69 | 16.17 |
| 19 | 556.86 | 16.17 |
| 20 | 573.03 | 16.17 |
| 21 | 589.21 | 16.17 |
| 22 | 605.38 | 16.17 |
| 23 | 621.55 | 16.17 |

Frames (outer lavender stroke, then inner dark stroke):

| Frame | Outer rect (x, y, w, h) | Outer stroke | Inner stroke |
| --- | --- | --- | --- |
| Student info | `31.69, 173.44, 521.96 × 57.98` | `#C7C4E2` 1.5 pt | `#231F20` 1.5 pt at `35.32, 176.89, 514.70 × 51.08` |
| Academic table | `29.97, 238.11, 523.40 × 403.66` | `#C7C4E2` 2.0 pt | cell grid 1.5 pt |
| Grade scale | `62.57, 644.82, 197.82 × 67.69` | `#C7C4E2` 1.5 pt | `#231F20` 0.75 pt |
| Skills | `311.51, 644.82, 197.82 × 67.69` | `#C7C4E2` 1.5 pt | `#000000` 1.0 pt |
| Remarks | `29.94, 715.08, 522.28 × 72.99` | `#C7C4E2` 2.0 pt | `#231F20` 1.0 pt |

Blue divider rectangle: `(31.76, 164.76, 524.00 × 4.42)` filled `#0095DA`, stroked `#231F20` at 0.5 pt, with the glossy raster bars from XObjects 18 and 19 painted through elliptical clips.

Badge outline: white-filled rounded rectangle `(169.80, 135.04, 316.96 × 18.39)`, `#231F20` stroke 1.5 pt.

Skill option pills: 28 rounded rectangles, `15.00 × 5.25` pt, `#000000` stroke 0.5 pt. The first row is the column header (letters A–D plus empty pills). The next six rows are the selectable skills. Middle-row letters are filled glyph outlines rather than `Tj` text; header and last row letters are Berlin Sans `Tj`. Both are in the artwork SVG.

Pink border: 12 horizontal motifs (`≈92.2 × 18.6` at y `19.55` and y `793.3`) and 16 vertical motifs (`≈18.9 × 97.9` at x `10.0` and x `557.6`). They are the 28 `#EC008C` filled paths, overlapping into the curled joins. Nothing else draws that color.

## Interactive fields

Inputs sit in the blank cells and on the dotted writing lines. They are transparent when empty, so the blank sheet is only the extracted artwork plus the border paths. Typed text uses Tinos at the `Tf` size with the run’s horizontal scale. Calculated totals use the pen color of the grade band. Skill selection paints a fill inside the existing pill; it does not move the pill.

