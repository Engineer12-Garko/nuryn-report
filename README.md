# Nuryn Super Kids Academy Kano — End of Term Academic Assessment

Interactive A4 reconstruction of the CorelDRAW result sheet. The blank page is the PDF’s own vectors: glyph outlines from the seven embedded fonts, the crest, the watermark, and the 28 pink border paths. Typed marks, grades, and skill selections sit in the empty cells.

Geometry, colors, and type are recorded in [docs/forensic-spec.md](docs/forensic-spec.md). The comparison against the 150 DPI reference render is in [docs/visual-validation.md](docs/visual-validation.md).

## Local development

```bash
npm install
npm run dev
```

The Vite dev server listens on `127.0.0.1`. Print hides the toolbar. Download PDF rasterizes the sheet onto one A4 page.

## Testing

```bash
npm test
npx playwright test
```

`npm test` runs the Vitest unit tests (grading, sheet totals, keyboard navigation, and the PDF zip). `npx playwright test` runs the Playwright checks (entry, skills, sample data, single-page A4 print) in Chrome. `npm run test:e2e` is the same Playwright suite.

## Production build

```bash
npm run build
```

`npm run build` typechecks with `tsc --noEmit`, then writes the production bundle to `dist/`. Preview that bundle with `npm run preview`.
