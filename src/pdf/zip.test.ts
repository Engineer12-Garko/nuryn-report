import { describe, expect, it } from "vitest";
import { buildZip } from "./zip";

describe("buildZip", () => {
  it("packs stored PDF bytes under their file names", async () => {
    const blob = await buildZip([
      { name: "Amina Yusuf.pdf", blob: new Blob(["%PDF-1"]) },
      { name: "Bala Musa.pdf", blob: new Blob(["%PDF-2"]) },
    ]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("Amina Yusuf.pdf");
    expect(text).toContain("Bala Musa.pdf");
    expect(text).toContain("%PDF-1");
    expect(text).toContain("%PDF-2");
  });
});