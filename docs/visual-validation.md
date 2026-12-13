# Visual validation

Blank sheet compared with `nuryn-reference.png` (1241 × 1754, the supplied 150 DPI render of the CorelDRAW PDF). The website capture is a Chromium clip of `#result-sheet` at that same pixel size (`?capture=1`), with no resampling.

| Region | MAE | RMSE | SSIM | Pixel difference | Edge mismatch |
| --- | ---: | ---: | ---: | ---: | ---: |
| Overall | 5.792 | 23.815 | 0.922 | 8.47% | 0.48% |
| Decorative frame | 0.379 | 5.582 | 0.993 | 0.85% | 0.22% |
| Logo | 6.339 | 21.645 | 0.911 | 12.45% | 0.69% |
| Header | 6.192 | 25.646 | 0.876 | 11.25% | 1.94% |
| Assessment title | 5.722 | 17.727 | 0.937 | 15.68% | 0.42% |
| Student panel | 4.690 | 21.403 | 0.947 | 7.28% | 0.15% |
| Academic table | 6.713 | 25.905 | 0.912 | 8.39% | 0.42% |
| Watermark | 5.212 | 21.842 | 0.937 | 6.07% | 0.25% |
| Grading table | 14.897 | 38.341 | 0.838 | 22.48% | 0.29% |
| Skills section | 11.052 | 32.949 | 0.897 | 16.38% | 0.03% |
| Remarks section | 8.400 | 30.458 | 0.884 | 10.52% | 0.59% |

Pixel difference counts a pixel when any channel moves by more than 12 levels. Edge mismatch is the share of reference edge pixels (Sobel magnitude above 28) that have no rendered edge within 1 px. MAE and RMSE are per channel, 0–255.

Floors, same metric, same reference PNG:

| Render | MAE | SSIM | Pixel difference | Edge mismatch |
| --- | ---: | ---: | ---: | ---: |
| PyMuPDF re-render of the PDF | 4.637 | 0.939 | 7.09% | 0.18% |
| Chrome raster of the extracted SVG alone | 5.792 | 0.922 | 8.47% | 0.48% |
| This sheet (blank) | 5.792 | 0.922 | 8.47% | 0.48% |

The blank sheet matches the Chrome raster of the extracted SVG to the reported precision (SSIM 0.922275 vs 0.922276). Empty inputs do not add pixels.

## What was checked besides the diff

- High-resolution blank capture at 2480 × 3508 (`rendered-blank-300dpi.png`) for inspection. It is not resized into the metric.
- Filled capture (`rendered-filled.png`) with a full sample: pen colors on totals, skill fills inside the existing pills, remarks on the dotted lines.
- Chromium `page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })` of the filled sheet: **1 page**, page size reported as A4, pink border and blue type present, border inside the page on all four sides.

## Remaining deviations

1. **Antialiasing against the supplied PNG.** The blank sheet is the PDF’s own vectors and embedded images, rasterized by Chrome. Against the supplied PNG it scores the same as rasterizing that SVG on its own, and about 0.017 SSIM below a PyMuPDF re-render of the PDF. The gap is gray-level on glyph and rule edges, not a moved line: overall edge mismatch is 0.48%, and the decorative frame is 0.22% (SSIM 0.993). The grading table is the lowest region (SSIM 0.838) because it is small serif text; its edge mismatch is 0.29%.

2. **One device pixel on the left pink edge.** The reference file is 1241 × 1754, which is the integer rounding of 150 DPI A4 (1240.16 × 1753.94). The SVG uses `preserveAspectRatio="xMidYMid meet"` so it is not stretched onto that grid. The leftmost solid pink pixel lands in column 22; the reference’s is in column 21. The same column shows up when the extracted SVG is rasterized by itself.

3. **Typed text is Tinos, not the embedded commercial fonts.** Static labels are the original glyph outlines (Cooper Black, Agency FB, Alfa Slab One, Times, Berlin Sans, Baskerville Old Face), including each run’s horizontal scale. Text the user types is Tinos (metric-compatible with Times New Roman) at the PDF `Tf` size, with the same `scaleX`. The embedded CFF fonts are CID-keyed, several are subsets, and Cooper Black, Agency FB, Times New Roman, Berlin Sans FB, and Baskerville Old Face are commercial, so the font binaries are not shipped. This does not affect the blank comparison.

4. **Chrome’s A4 box is 594.96 × 841.92 pt**, not the PDF MediaBox 595.2756 × 841.8898. Print CSS locks the sheet to the PDF point size with zero page margin. The export is still one A4 page and the border is not clipped.
