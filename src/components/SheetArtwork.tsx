import { useEntry } from "../entry/useAssessment";

/**
 * Page artwork extracted from the CorelDRAW PDF for the active template:
 * glyph outlines from the embedded fonts, crest, inner plate, watermark,
 * frames, and grid. The pink border is mounted separately.
 */
export function SheetArtwork() {
  const { template } = useEntry();
  return (
    <div
      className="sheet-layer sheet-artwork"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: template.artwork }}
    />
  );
}
