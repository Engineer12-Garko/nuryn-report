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
