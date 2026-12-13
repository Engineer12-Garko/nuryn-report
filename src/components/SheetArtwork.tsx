import artwork from "../assets/sheet-artwork.svg?raw";

/**
 * Page artwork extracted from the CorelDRAW PDF: glyph outlines from the
 * seven embedded fonts, the crest, the inner plate, the watermark, the
 * frames, and the grid. The pink border is mounted separately.
 */
export function SheetArtwork() {
  return (
    <div
      className="sheet-layer sheet-artwork"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: artwork }}
    />
  );
}
