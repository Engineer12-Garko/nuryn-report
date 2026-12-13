import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const outDir = process.argv[2] ?? "/opt/cursor/artifacts";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1400, height: 1900 }, deviceScaleFactor: 1 });

async function shoot(url, file, width, height) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  // Pin the sheet to the viewport origin so the bitmap is not shifted by a
  // fractional device pixel. Element screenshots have been rounding one extra row.
  await page.evaluate(() => {
    const sheet = document.getElementById("result-sheet");
    sheet.style.position = "fixed";
    sheet.style.left = "0px";
    sheet.style.top = "0px";
    sheet.style.margin = "0";
  });
  await page.screenshot({
    path: path.join(outDir, file),
    clip: { x: 0, y: 0, width, height },
    animations: "disabled",
  });
}

await page.setViewportSize({ width: 1300, height: 1900 });
await shoot("http://127.0.0.1:5173/?capture=1", "rendered-blank.png", 1241, 1754);
await shoot("http://127.0.0.1:5173/?capture=1&sample=1", "rendered-filled.png", 1241, 1754);
await page.setViewportSize({ width: 2600, height: 3600 });
await shoot("http://127.0.0.1:5173/?capture=300", "rendered-blank-300dpi.png", 2480, 3508);

await page.setViewportSize({ width: 1400, height: 1900 });
await page.goto("http://127.0.0.1:5173/?sample=1", { waitUntil: "networkidle" });
await page.emulateMedia({ media: "print" });
const pdfPath = path.join(outDir, "print-sample.pdf");
await page.pdf({
  path: pdfPath,
  format: "A4",
  printBackground: true,
  preferCSSPageSize: true,
});

await browser.close();
console.log("captured", outDir);
