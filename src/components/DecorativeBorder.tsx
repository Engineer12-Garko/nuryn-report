import borderSvg from "../assets/decorative-border.svg?raw";

/**
 * The 28 filled `#EC008C` subpaths taken out of the PDF, in their original
 * order and with the original `matrix(1 0 0 -1 0 841.8898)` transform.
 * This is the perimeter motif; it is not a CSS border.
 */
export function DecorativeBorder() {
  return (
    <div
      className="sheet-layer deco-border"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: borderSvg }}
    />
  );
}
