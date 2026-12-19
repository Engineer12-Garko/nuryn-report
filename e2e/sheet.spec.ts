import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

async function ready(page: import("@playwright/test").Page) {
  await page.goto("/");
  await expect(page.getByTestId("app-ready")).toHaveAttribute("data-ready", "true");
}

test("enters marks and colors the remark while the total stays black", async ({ page }) => {
  await ready(page);
  await page.getByTestId("ca-1").fill("20");
  await page.getByTestId("exam-1").fill("25");
  await expect(page.getByTestId("total-1")).toHaveText("45");
  await expect(page.getByTestId("remark-1")).toHaveValue("Fair");
  await expect(page.getByTestId("total-1")).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(page.getByTestId("remark-1")).toHaveCSS("color", "rgb(100, 123, 152)");
  await expect(page.getByTestId("field-total-score")).toHaveText("45");

  await page.getByTestId("exam-1").fill("45");
  await expect(page.getByTestId("total-1")).toHaveText("65");
  await expect(page.getByTestId("remark-1")).toHaveValue("V.Good");
  await expect(page.getByTestId("total-1")).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(page.getByTestId("remark-1")).toHaveCSS("color", "rgb(59, 132, 118)");
});

test("selects a skill from the keyboard and toggles it off", async ({ page }) => {
  await ready(page);
  const neatness = page.getByRole("button", { name: "Neatness B" });
  await neatness.focus();
  await page.keyboard.press("Enter");
  await expect(neatness).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Neatness C" })).toHaveAttribute("aria-pressed", "true");
  await expect(neatness).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Neatness C" }).click();
  await expect(page.getByRole("button", { name: "Neatness C" })).toHaveAttribute("aria-pressed", "false");
});

test("loads a sample sheet and clears it", async ({ page }) => {
  await ready(page);
  await page.getByRole("button", { name: "Load sample" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("Amina Yusuf");
  await expect(page.getByTestId("total-17")).not.toHaveText("");
  await page.getByRole("button", { name: "Clear sheet" }).click();
  await page.getByTestId("discard-and-new").click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await expect(page.getByTestId("total-17")).toHaveText("");
  await expect(page.getByRole("button", { name: "Pronunciation A" })).toHaveAttribute("aria-pressed", "false");
});

test("grading-scale caption stays clipped and out of the downloaded PDF", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    Object.defineProperty(window, "showSaveFilePicker", { configurable: true, writable: true, value: undefined });
  });
  await ready(page);

  const captionText = "Grading scale. Columns are Score, Pen, Grande, and Key.";
  const wrapper = page.locator("#result-sheet .sr-only").filter({ has: page.locator("caption", { hasText: captionText }) });
  await expect(wrapper).toHaveCount(1);
  const wrapperBox = await wrapper.boundingBox();
  const sheetBox = await page.locator("#result-sheet").boundingBox();
  expect(wrapperBox).toBeTruthy();
  expect(sheetBox).toBeTruthy();
  expect(wrapperBox!.width).toBeLessThanOrEqual(1);
  expect(wrapperBox!.height).toBeLessThanOrEqual(1);
  expect(wrapperBox!.y).toBeGreaterThanOrEqual(sheetBox!.y - 1);

  const clip = await wrapper.evaluate((node) => {
    const style = getComputedStyle(node);
    const caption = node.querySelector("caption");
    return {
      overflow: style.overflow,
      clip: style.clip,
      clipPath: style.clipPath,
      tableHasSrOnly: caption?.closest("table")?.classList.contains("sr-only") ?? false,
    };
  });
  expect(clip.tableHasSrOnly).toBe(false);
  expect(clip.overflow).toBe("hidden");
  expect(clip.clip).toBe("rect(0px, 0px, 0px, 0px)");
  expect(clip.clipPath).toBe("inset(50%)");
  await expect(page.getByRole("table", { name: captionText })).toHaveCount(1);

  const dir = path.join(process.cwd(), "qa-output");
  mkdirSync(dir, { recursive: true });
  const above = path.join(dir, "grading-scale-above-sheet.png");
  await page.screenshot({
    path: above,
    clip: {
      x: sheetBox!.x,
      y: Math.max(0, sheetBox!.y - 22),
      width: Math.min(430, sheetBox!.width),
      height: 22,
    },
  });
  const aboveInk = execFileSync(
    "python3",
    [
      "-c",
      `from PIL import Image
import numpy as np
im=np.asarray(Image.open(${JSON.stringify(above)}).convert("RGB"))
print(int(((im[:,:,0]<80)&(im[:,:,1]<80)&(im[:,:,2]<80)).sum()))`,
    ],
    { encoding: "utf8" },
  );
  expect(Number(aboveInk.trim())).toBe(0);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  const file = path.join(dir, "grading-scale-export.pdf");
  await download.saveAs(file);
  const png = path.join(dir, "grading-scale-export.png");
  execFileSync("pdftoppm", ["-png", "-r", "150", "-singlefile", file, png.replace(/\.png$/, "")]);
  const extracted = execFileSync("pdftotext", [file, "-"], { encoding: "utf8" });
  expect(extracted).not.toContain("Grading scale");
  expect(extracted).not.toContain("Columns are Score");
  const pdfInk = execFileSync(
    "python3",
    [
      "-c",
      `from PIL import Image
import numpy as np
im=np.asarray(Image.open(${JSON.stringify(png)}).convert("RGB"))
top=im[:36]
print(int(((top[:,:,0]<80)&(top[:,:,1]<80)&(top[:,:,2]<80)).sum()))`,
    ],
    { encoding: "utf8" },
  );
  expect(Number(pdfInk.trim())).toBe(0);
});

test("prints to a single A4 page", async ({ page }) => {
  await page.goto("/?sample=1");
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
  });
  const dir = path.join(process.cwd(), "qa-output");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "print-sample.pdf");
  writeFileSync(file, pdf);
  const info = execFileSync("pdfinfo", [file], { encoding: "utf8" });
  expect(info).toMatch(/Pages:\s+1\b/);
  expect(info).toMatch(/\(A4\)/);
});
