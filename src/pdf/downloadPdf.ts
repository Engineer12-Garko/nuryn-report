/**
 * Rasterize the quiet sheet and place that image on one A4 page.
 * Screen print (`window.print`) stays vector; this blob is what folder
 * export, the save dialog, and the download fallback write to disk.
 */
export async function renderSheetPdf(sheet: HTMLElement): Promise<Blob> {
  const { toCanvas } = await import("html-to-image");
  const { jsPDF } = await import("jspdf");
  const canvas = await toCanvas(sheet, {
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    cacheBust: true,
  });
  try {
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 210, 297, undefined, "FAST");
    return pdf.output("blob");
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
