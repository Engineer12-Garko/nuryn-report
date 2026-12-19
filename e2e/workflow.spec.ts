import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("app-ready")).toHaveAttribute("data-ready", "true");
}

async function configure(page: Page) {
  await page.getByRole("button", { name: "Configuration" }).click();
  await page.getByRole("textbox", { name: "Configuration class", exact: true }).fill("Nursery 2");
  await page.getByRole("textbox", { name: "Configuration term", exact: true }).fill("Third Term");
  await page.getByRole("textbox", { name: "Configuration class highest score", exact: true }).fill("98");
  await page.getByRole("textbox", { name: "Configuration next term begins", exact: true }).fill("Monday, 12 January 2026");
  await page.getByRole("button", { name: "Save configuration" }).click();
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
  await expect(page.getByTestId("field-term")).toHaveValue("Third Term");
}

async function records(page: Page): Promise<Array<{ id: string; name: string; className: string; term: string }>> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open("nuryn-assessment");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction("records").objectStore("records").getAll();
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            db.close();
            resolve(req.result as Array<{ id: string; name: string; className: string; term: string }>);
          };
        };
      }),
  );
}

test("TEST 1: Enter through all 23 CA fields lands on Exam 1", async ({ page }) => {
  await ready(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("field-name").press("Enter");
  await expect(page.getByTestId("ca-1")).toBeFocused();
  await page.getByTestId("ca-1").press("Enter");
  await expect(page.getByTestId("ca-2")).toBeFocused();
  await page.getByTestId("ca-2").press("Shift+Enter");
  await expect(page.getByTestId("ca-1")).toBeFocused();
  await page.getByTestId("ca-1").press("ArrowDown");
  await expect(page.getByTestId("ca-2")).toBeFocused();
  await page.getByTestId("ca-2").press("ArrowRight");
  await expect(page.getByTestId("exam-2")).toBeFocused();
  await page.getByTestId("ca-1").focus();
  for (let index = 1; index <= 22; index += 1) {
    await page.getByTestId(`ca-${index}`).press("Enter");
  }
  await expect(page.getByTestId("ca-23")).toBeFocused();
  await page.getByTestId("ca-23").press("Enter");
  await expect(page.getByTestId("exam-1")).toBeFocused();
  await expect(page.getByTestId("entry-stage")).toContainText("Stage C");
});

test("TEST 2: Enter through all 23 exam fields opens the save dialog", async ({ page }) => {
  await ready(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("exam-1").focus();
  for (let index = 1; index <= 22; index += 1) {
    await page.getByTestId(`exam-${index}`).press("Enter");
  }
  await expect(page.getByTestId("exam-23")).toBeFocused();
  await page.getByTestId("exam-23").press("Enter");
  await expect(page.getByRole("dialog", { name: "Save student result" })).toBeVisible();
  await expect(page.getByRole("button", { name: "SAVE RESULT" })).toBeFocused();
});

test("TEST 3: Save stores the student name verbatim", async ({ page }) => {
  await ready(page);
  await configure(page);
  const name = "Amina  Yusuf";
  await page.getByTestId("field-name").fill(name);
  await page.getByTestId("ca-1").fill("20");
  await page.getByTestId("exam-1").fill("20");
  await page.getByTestId("exam-23").focus();
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(page.getByRole("dialog", { name: "Save student result" })).toBeHidden();
  const saved = await records(page);
  expect(saved).toHaveLength(1);
  expect(saved[0].name).toBe(name);
  expect(saved[0].className).toBe("Nursery 2");
  expect(saved[0].term).toBe("Third Term");
});

test("TEST 4: A confirmed save clears the student and keeps configuration", async ({ page }) => {
  await ready(page);
  await configure(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-1").fill("10");
  await page.getByTestId("exam-1").fill("10");
  await page.getByTestId("bottom-teacherRemark").fill("Tries hard");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await expect(page.getByTestId("ca-1")).toHaveValue("");
  await expect(page.getByTestId("exam-1")).toHaveValue("");
  await expect(page.getByTestId("total-1")).toHaveText("");
  await expect(page.getByTestId("bottom-teacherRemark")).toHaveValue("");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
  await expect(page.getByTestId("field-term")).toHaveValue("Third Term");
  await expect(page.getByTestId("field-highest")).toHaveValue("98");
  await expect(page.getByTestId("bottom-nextTermBegins")).toHaveValue("Monday, 12 January 2026");
  await expect(page.getByTestId("field-name")).toBeFocused();
});

test("TEST 5: The next student reuses class and term", async ({ page }) => {
  await ready(page);
  await configure(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await page.getByTestId("field-name").fill("Bala Musa");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
  await expect(page.getByTestId("field-term")).toHaveValue("Third Term");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  const saved = await records(page);
  expect(saved.map((record) => record.name).sort()).toEqual(["Amina Yusuf", "Bala Musa"]);
  expect(saved.every((record) => record.className === "Nursery 2" && record.term === "Third Term")).toBe(true);
});

test("TEST 6: Opening a saved student recalculates totals and remarks", async ({ page }) => {
  await ready(page);
  await configure(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-1").fill("20");
  await page.getByTestId("exam-1").fill("20");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await page.getByRole("button", { name: "Saved students" }).click();
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("Amina Yusuf");
  await expect(page.getByTestId("exam-1")).toHaveValue("20");
  await expect(page.getByTestId("total-1")).toHaveText("40");
  await expect(page.getByTestId("remark-1")).toHaveValue("Fair");
  await page.getByTestId("exam-1").fill("50");
  await expect(page.getByTestId("exam-1")).toHaveValue("50");
  await expect(page.getByTestId("total-1")).toHaveText("70");
  await expect(page.getByTestId("total-1")).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(page.getByTestId("remark-1")).toHaveValue("Excellent");
  await expect(page.getByTestId("remark-1")).toHaveCSS("color", "rgb(35, 31, 32)");
});

test("TEST 7: Saved records and configuration survive a reload", async ({ page }) => {
  await ready(page);
  await configure(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await page.reload();
  await expect(page.getByTestId("app-ready")).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
  await expect(page.getByTestId("field-term")).toHaveValue("Third Term");
  await page.getByRole("button", { name: "Saved students" }).click();
  await page.getByLabel("Search saved students").fill("Amina");
  await expect(page.getByTestId("students-drawer")).toContainText("Amina Yusuf");
});

test("TEST 8: Scores above 40 or 60 stay editable and are not counted", async ({ page }) => {
  await ready(page);
  await page.getByTestId("ca-1").fill("41");
  await page.getByTestId("exam-1").fill("10");
  await expect(page.getByTestId("ca-1")).toHaveValue("41");
  await expect(page.getByTestId("ca-1")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("total-1")).toHaveText("");
  await page.getByTestId("ca-1").press("Enter");
  await expect(page.getByTestId("ca-1")).toBeFocused();
  await expect(page.getByTestId("entry-error")).toContainText("0 to 40");
  await page.getByTestId("exam-1").fill("61");
  await expect(page.getByTestId("exam-1")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("total-1")).toHaveText("");
  await page.getByTestId("ca-1").fill("");
  await page.getByTestId("exam-1").fill("10");
  await expect(page.getByTestId("total-1")).toHaveText("");
});

test("TEST 9: Boundary totals use the printed pen colors on the remark", async ({ page }) => {
  await ready(page);
  const cases = [
    ["19", "20", "39", "Poor", "rgb(237, 28, 36)"],
    ["20", "20", "40", "Fair", "rgb(100, 123, 152)"],
    ["20", "29", "49", "Fair", "rgb(100, 123, 152)"],
    ["20", "30", "50", "Good", "rgb(100, 123, 152)"],
    ["20", "39", "59", "Good", "rgb(100, 123, 152)"],
    ["20", "40", "60", "V.Good", "rgb(59, 132, 118)"],
    ["30", "39", "69", "V.Good", "rgb(59, 132, 118)"],
    ["30", "40", "70", "Excellent", "rgb(35, 31, 32)"],
    ["40", "60", "100", "Excellent", "rgb(35, 31, 32)"],
  ] as const;
  for (const [ca, exam, total, remark, color] of cases) {
    await page.getByTestId("ca-1").fill(ca);
    await page.getByTestId("exam-1").fill(exam);
    await expect(page.getByTestId("total-1")).toHaveText(total);
    await expect(page.getByTestId("total-1")).toHaveCSS("color", "rgb(0, 0, 0)");
    await expect(page.getByTestId("remark-1")).toHaveValue(remark);
    await expect(page.getByTestId("remark-1")).toHaveCSS("color", color);
  }
});

test("TEST 10: Print and named PDF export keep a single A4 sheet", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    Object.defineProperty(window, "showSaveFilePicker", { configurable: true, writable: true, value: undefined });
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, writable: true, value: undefined });
  });
  await ready(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-1").fill("20");
  await page.getByTestId("exam-1").fill("25");
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
  const dir = path.join(process.cwd(), "qa-output");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "workflow-print.pdf");
  writeFileSync(file, pdf);
  const info = execFileSync("pdfinfo", [file], { encoding: "utf8" });
  expect(info).toMatch(/Pages:\s+1\b/);
  expect(info).toMatch(/\(A4\)/);
  const text = execFileSync("pdftotext", [file, "-"], { encoding: "utf8" });
  expect(text).not.toContain("SAVE RESULT");
  expect(text).not.toContain("Configuration");
  expect(text).not.toContain("Stage B");
  await page.emulateMedia({ media: "screen" });
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await page.getByRole("button", { name: "Saved students" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export PDF" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("Amina Yusuf.pdf");
});

test("TEST 11: Repeated Enter does not save twice or reload the page", async ({ page }) => {
  await ready(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-1").focus();
  await page.getByTestId("ca-1").dispatchEvent("keydown", { key: "Enter", repeat: true });
  await expect(page.getByTestId("ca-1")).toBeFocused();
  await page.getByTestId("exam-23").press("Enter");
  await expect(page.getByRole("dialog", { name: "Save student result" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Save student result" })).toBeHidden();
  await expect(page.getByTestId("field-name")).toBeFocused();
  expect(await records(page)).toHaveLength(1);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("ca-1")).toBeFocused();
  expect(page.url()).not.toContain("undefined");
  expect(await records(page)).toHaveLength(1);
});

test("TEST 12: An interrupted entry is restored after reload", async ({ page }) => {
  await ready(page);
  await configure(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-4").fill("12.5");
  await page.getByTestId("exam-4").fill("7");
  await expect(page.getByTestId("total-4")).toHaveText("19.5");
  await expect
    .poll(async () =>
      page.evaluate(
        () =>
          new Promise<string>((resolve, reject) => {
            const open = indexedDB.open("nuryn-assessment");
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const db = open.result;
              const req = db.transaction("draft").objectStore("draft").get("current");
              req.onerror = () => reject(req.error);
              req.onsuccess = () => {
                const draft = req.result as { sheet?: { subjects?: Array<{ ca?: string }> } } | undefined;
                db.close();
                resolve(draft?.sheet?.subjects?.[3]?.ca ?? "");
              };
            };
          }),
      ),
    )
    .toBe("12.5");
  await page.reload();
  await expect(page.getByTestId("app-ready")).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("field-name")).toHaveValue("Amina Yusuf");
  await expect(page.getByTestId("ca-4")).toHaveValue("12.5");
  await expect(page.getByTestId("exam-4")).toHaveValue("7");
  await expect(page.getByTestId("total-4")).toHaveText("19.5");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
});

test("inline class, term, highest score, and next term stay in configuration", async ({ page }) => {
  await ready(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-1").fill("10");
  await page.getByTestId("exam-1").fill("10");
  await page.getByTestId("field-class").fill("Nursery 2");
  await page.getByTestId("field-term").fill("Third Term");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await page.getByTestId("field-class").fill("Primary 1");
  await page.getByTestId("field-term").fill("First Term");
  await page.getByTestId("field-highest").fill("88");
  await page.getByTestId("bottom-nextTermBegins").fill("Monday, 6 April 2026");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string>((resolve, reject) => {
            const open = indexedDB.open("nuryn-assessment");
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
              const db = open.result;
              const req = db.transaction("config").objectStore("config").get("school");
              req.onerror = () => reject(req.error);
              req.onsuccess = () => {
                const stored = req.result as { className?: string } | undefined;
                db.close();
                resolve(stored?.className ?? "");
              };
            };
          }),
      ),
    )
    .toBe("Primary 1");
  await page.reload();
  await expect(page.getByTestId("app-ready")).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("field-class")).toHaveValue("Primary 1");
  await expect(page.getByTestId("field-term")).toHaveValue("First Term");
  await expect(page.getByTestId("field-highest")).toHaveValue("88");
  await expect(page.getByTestId("bottom-nextTermBegins")).toHaveValue("Monday, 6 April 2026");
  await page.getByRole("button", { name: "Saved students" }).click();
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("Amina Yusuf");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
  await expect(page.getByTestId("field-term")).toHaveValue("Third Term");
});

test("Enter on a blank score leaves it blank and advances", async ({ page }) => {
  await ready(page);
  await expect(page.getByTestId("ca-1")).toHaveValue("");
  await expect(page.getByTestId("ca-2")).toHaveValue("");
  await page.getByTestId("ca-1").press("Enter");
  await expect(page.getByTestId("ca-1")).toHaveValue("");
  await expect(page.getByTestId("ca-2")).toBeFocused();
  await expect(page.getByTestId("ca-2")).toHaveValue("");
  await expect(page.getByTestId("total-1")).toHaveText("");
  await page.getByTestId("ca-1").fill("0");
  await page.getByTestId("exam-1").fill("0");
  await page.getByTestId("exam-1").press("Enter");
  await expect(page.getByTestId("exam-2")).toBeFocused();
  await expect(page.getByTestId("total-1")).toHaveText("0");
  await expect(page.getByTestId("remark-1")).toHaveValue("Poor");
  await expect(page.getByTestId("remark-1")).toHaveCSS("text-align", "center");
  await expect(page.getByTestId("total-1")).toHaveCSS("text-align", "center");
});

test("a focused row does not leave a highlight in the downloaded PDF", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    Object.defineProperty(window, "showSaveFilePicker", { configurable: true, writable: true, value: undefined });
  });
  await ready(page);
  await page.getByTestId("ca-1").focus();
  await expect(page.locator(".active-row-highlight")).toHaveCount(1);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  const file = path.join(process.cwd(), "qa-output", "focused-export.pdf");
  mkdirSync(path.dirname(file), { recursive: true });
  await download.saveAs(file);
  const png = path.join(process.cwd(), "qa-output", "focused-export.png");
  execFileSync("pdftoppm", ["-png", "-r", "72", "-singlefile", file, png.replace(/\.png$/, "")]);
  const count = execFileSync(
    "python3",
    [
      "-c",
      `from PIL import Image
import numpy as np
im=np.asarray(Image.open(${JSON.stringify(png)}).convert("RGB"))
crop=im[266:282, 330:394]
pale=((crop[:,:,0]<248)&(crop[:,:,2]>crop[:,:,0]+8)&(crop[:,:,1]>230)&(crop[:,:,2]>245)).sum()
print(int(pale))`,
    ],
    { encoding: "utf8" },
  );
  expect(Number(count.trim())).toBe(0);
  await expect(page.locator(".active-row-highlight")).toHaveCount(0);
});

test("dark mode restyles the workspace and leaves the sheet white", async ({ page }) => {
  await ready(page);
  await page.getByTestId("theme-toggle").click();
  await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-pressed", "true");
  const workspace = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const paper = await page.evaluate(() => getComputedStyle(document.getElementById("result-sheet")).backgroundColor);
  expect(workspace).not.toBe(paper);
  expect(paper).toBe("rgb(255, 255, 255)");
  await page.reload();
  await expect(page.getByTestId("app-ready")).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("theme-toggle").click();
  await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-pressed", "false");
});

test("auto-advance moves on two valid digits and stays on an invalid pair", async ({ page }) => {
  await ready(page);
  await page.getByTestId("auto-advance-toggle").click();
  await expect(page.getByTestId("auto-advance-toggle")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("ca-1").focus();
  await page.keyboard.type("25");
  await expect(page.getByTestId("ca-1")).toHaveValue("25");
  await expect(page.getByTestId("ca-2")).toBeFocused();
  await page.keyboard.type("45");
  await expect(page.getByTestId("ca-2")).toHaveValue("45");
  await expect(page.getByTestId("ca-2")).toBeFocused();
  await expect(page.getByTestId("ca-2")).toHaveAttribute("aria-invalid", "true");
  await page.keyboard.press("Backspace");
  await expect(page.getByTestId("ca-2")).toBeFocused();
  await page.getByTestId("ca-3").focus();
  await page.keyboard.type("8");
  await expect(page.getByTestId("ca-3")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("ca-4")).toBeFocused();
  await page.reload();
  await expect(page.getByTestId("app-ready")).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("auto-advance-toggle")).toHaveAttribute("aria-pressed", "true");
});

test("all four bottom remarks stay in separate writing lines", async ({ page }) => {
  await ready(page);
  const lines = ["Teachers gym", "Class jumping", "Head yearly", "Next pyjama"];
  const ids = ["bottom-teacherRemark", "bottom-attendance", "bottom-headTeacherRemark", "bottom-nextTermBegins"];
  for (let i = 0; i < ids.length; i += 1) await page.getByTestId(ids[i]).fill(lines[i]);
  const boxes = [];
  for (const id of ids) boxes.push(await page.getByTestId(id).boundingBox());
  for (let i = 0; i < boxes.length - 1; i += 1) {
    const current = boxes[i];
    const next = boxes[i + 1];
    expect(current && next).toBeTruthy();
    expect(current!.y + current!.height).toBeLessThanOrEqual(next!.y + 1);
  }
});

test("the last five saved records roll back into the sheet for editing", async ({ page }) => {
  await ready(page);
  await configure(page);
  for (const name of ["Ada", "Bala", "Chika", "Danjuma", "Efe", "Fatima"]) {
    await page.getByTestId("field-name").fill(name);
    await page.getByTestId("ca-1").fill("20");
    await page.getByTestId("exam-1").fill("20");
    await page.getByTestId("exam-23").press("Enter");
    await page.getByRole("button", { name: "SAVE RESULT" }).click();
    await expect(page.getByTestId("field-name")).toHaveValue("");
  }
  await expect(page.getByTestId("recent-record")).toHaveCount(5);
  await expect(page.getByTestId("recent-students")).toContainText("Fatima · 40");
  await expect(page.getByTestId("recent-students")).not.toContainText("Ada ·");
  await page.getByRole("button", { name: "Last student" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("Fatima");
  await page.getByTestId("exam-1").fill("50");
  await expect(page.getByTestId("total-1")).toHaveText("70");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  const saved = await records(page);
  expect(saved).toHaveLength(6);
  const fatima = saved.find((record) => record.name === "Fatima");
  expect(fatima).toBeTruthy();
  await page.getByRole("button", { name: "Fatima · 70" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("Fatima");
  await expect(page.getByTestId("total-1")).toHaveText("70");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
});

test("New student keeps configuration, clears the sheet, and asks before discarding", async ({ page }) => {
  await ready(page);
  await configure(page);
  await page.getByTestId("new-student").click();
  await expect(page.getByRole("dialog", { name: "Start a new student" })).toHaveCount(0);
  await expect(page.getByTestId("field-name")).toBeFocused();
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-1").fill("12");
  await page.getByTestId("exam-1").fill("8");
  await page.getByTestId("bottom-teacherRemark").fill("Tries hard");
  await page.getByTestId("new-student").click();
  await expect(page.getByRole("dialog", { name: "Start a new student" })).toBeVisible();
  await expect(page.getByTestId("save-and-new")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Start a new student" })).toBeHidden();
  await expect(page.getByTestId("field-name")).toHaveValue("Amina Yusuf");
  await page.getByTestId("new-student").click();
  await page.getByTestId("cancel-new-student").click();
  await expect(page.getByTestId("ca-1")).toHaveValue("12");
  await page.getByTestId("new-student").click();
  await page.getByTestId("discard-and-new").click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await expect(page.getByTestId("ca-1")).toHaveValue("");
  await expect(page.getByTestId("exam-1")).toHaveValue("");
  await expect(page.getByTestId("bottom-teacherRemark")).toHaveValue("");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
  await expect(page.getByTestId("field-term")).toHaveValue("Third Term");
  await expect(page.getByTestId("field-highest")).toHaveValue("98");
  await expect(page.getByTestId("bottom-nextTermBegins")).toHaveValue("Monday, 12 January 2026");
  await expect(page.getByTestId("field-name")).toBeFocused();
  await page.getByTestId("field-name").fill("Bala Musa");
  await page.getByTestId("ca-1").fill("10");
  await page.getByTestId("new-student").click();
  await page.getByTestId("save-and-new").click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
  const saved = await records(page);
  expect(saved.map((record) => record.name)).toContain("Bala Musa");
});

test("a typed sheet survives an immediate reload", async ({ page }) => {
  await ready(page);
  await configure(page);
  await page.getByTestId("field-name").fill("Crash Test");
  await page.getByTestId("ca-1").fill("12");
  await page.getByTestId("exam-1").fill("15");
  await page.getByTestId("bottom-teacherRemark").fill("Still here");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("nuryn-draft-v1") ?? ""))
    .toContain("Crash Test");
  await page.reload();
  await expect(page.getByTestId("app-ready")).toHaveAttribute("data-ready", "true");
  await expect(page.getByTestId("field-name")).toHaveValue("Crash Test");
  await expect(page.getByTestId("ca-1")).toHaveValue("12");
  await expect(page.getByTestId("exam-1")).toHaveValue("15");
  await expect(page.getByTestId("total-1")).toHaveText("27");
  await expect(page.getByTestId("bottom-teacherRemark")).toHaveValue("Still here");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
  await expect(page.getByTestId("field-term")).toHaveValue("Third Term");
  await expect(page.getByTestId("field-highest")).toHaveValue("98");
  await expect(page.getByTestId("bottom-nextTermBegins")).toHaveValue("Monday, 12 January 2026");
  await expect(page.getByTestId("save-status")).toHaveText("Auto-saved");
});

test("Export all writes one PDF per saved student and keeps the open draft", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const target = window as Window & { __exportFiles?: Record<string, { size: number; header: string }> };
    target.__exportFiles = {};
    window.showDirectoryPicker = async () => ({
      async getFileHandle(name: string) {
        return {
          async createWritable() {
            const chunks: BlobPart[] = [];
            return {
              async write(data: Blob) {
                chunks.push(data);
              },
              async close() {
                const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
                target.__exportFiles![name] = {
                  size: bytes.length,
                  header: String.fromCharCode(...bytes.slice(0, 5)),
                };
              },
            };
          },
        };
      },
    });
  });
  await ready(page);
  await configure(page);
  for (const name of ["Amina Yusuf", "Bala Musa"]) {
    await page.getByTestId("field-name").fill(name);
    await page.getByTestId("ca-1").fill("20");
    await page.getByTestId("exam-1").fill("20");
    await page.getByTestId("exam-23").press("Enter");
    await page.getByRole("button", { name: "SAVE RESULT" }).click();
    await expect(page.getByTestId("field-name")).toHaveValue("");
  }
  await page.getByTestId("field-name").fill("In Progress");
  await page.getByTestId("ca-1").fill("7");
  await page.getByRole("button", { name: "Saved students" }).click();
  await page.getByTestId("export-all").click();
  await expect(page.getByTestId("export-progress")).toHaveText("Exported 2 PDFs to the selected folder.");
  const exported = await page.evaluate(() => {
    const target = window as Window & { __exportFiles?: Record<string, { size: number; header: string }> };
    return target.__exportFiles ?? {};
  });
  expect(Object.keys(exported).sort()).toEqual(["Amina Yusuf.pdf", "Bala Musa.pdf"]);
  expect(exported["Amina Yusuf.pdf"].header).toBe("%PDF-");
  expect(exported["Bala Musa.pdf"].size).toBeGreaterThan(1000);
  await expect(page.getByTestId("field-name")).toHaveValue("In Progress");
  await expect(page.getByTestId("ca-1")).toHaveValue("7");
  await expect(page.getByTestId("field-class")).toHaveValue("Nursery 2");
});

test("cancelling the folder picker leaves the sheet untouched", async ({ page }) => {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => {
      throw new DOMException("The user aborted a request.", "AbortError");
    };
  });
  await ready(page);
  await configure(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await page.getByTestId("field-name").fill("In Progress");
  await page.getByRole("button", { name: "Saved students" }).click();
  await page.getByTestId("export-all").click();
  await expect(page.getByTestId("export-progress")).toHaveText("");
  await expect(page.getByTestId("entry-error")).toHaveCount(0);
  await expect(page.getByTestId("field-name")).toHaveValue("In Progress");
});

test("browsers without a folder picker download one results zip", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, writable: true, value: undefined });
  });
  await ready(page);
  await configure(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-1").fill("20");
  await page.getByTestId("exam-1").fill("20");
  await page.getByTestId("exam-23").press("Enter");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(page.getByTestId("field-name")).toHaveValue("");
  await page.getByTestId("field-name").fill("In Progress");
  await page.getByTestId("ca-1").fill("4");
  await page.getByRole("button", { name: "Saved students" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("export-all").click(),
  ]);
  expect(download.suggestedFilename()).toBe("Nursery 2 - Third Term Results.zip");
  const zipPath = await download.path();
  expect(zipPath).toBeTruthy();
  const names = execFileSync("python3", ["-c", `import zipfile; print("\\n".join(zipfile.ZipFile(${JSON.stringify(zipPath)}).namelist()))`], {
    encoding: "utf8",
  });
  expect(names.trim()).toBe("Amina Yusuf.pdf");
  await expect(page.getByTestId("field-name")).toHaveValue("In Progress");
  await expect(page.getByTestId("ca-1")).toHaveValue("4");
});

test("Download PDF uses the save picker and keeps the open draft", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const target = window as Window & { __saved?: Array<{ name: string; size: number; header: string }> };
    target.__saved = [];
    window.showSaveFilePicker = async (options) => {
      const record = { name: options?.suggestedName ?? "", size: 0, header: "" };
      target.__saved!.push(record);
      return {
        async createWritable() {
          const chunks: BlobPart[] = [];
          return {
            async write(data: Blob) {
              chunks.push(data);
            },
            async close() {
              const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
              record.size = bytes.length;
              record.header = String.fromCharCode(...bytes.slice(0, 5));
            },
          };
        },
      };
    };
  });
  await ready(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByTestId("ca-1").fill("11");
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect.poll(async () => page.evaluate(() => {
    const target = window as Window & { __saved?: Array<{ name: string; size: number; header: string }> };
    return target.__saved?.[0]?.header ?? "";
  })).toBe("%PDF-");
  const saved = await page.evaluate(() => {
    const target = window as Window & { __saved?: Array<{ name: string; size: number; header: string }> };
    return target.__saved?.[0];
  });
  expect(saved?.name).toBe("Amina Yusuf.pdf");
  expect(saved?.size).toBeGreaterThan(1000);
  await expect(page.getByTestId("field-name")).toHaveValue("Amina Yusuf");
  await expect(page.getByTestId("ca-1")).toHaveValue("11");
});

test("cancelling the save picker does nothing", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    window.showSaveFilePicker = async () => {
      throw new DOMException("The user aborted a request.", "AbortError");
    };
  });
  await ready(page);
  await page.getByTestId("field-name").fill("Amina Yusuf");
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect(page.getByText("Could not build the PDF.")).toHaveCount(0);
  await expect(page.getByTestId("field-name")).toHaveValue("Amina Yusuf");
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
});


test("Class template selector switches between 23 and 18 subjects, persists default, guards dirty sheet, saves, reopens with badge, and exports PDF", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const target = window as Window & { __saved?: Array<{ name: string; size: number; header: string }> };
    target.__saved = [];
    window.showSaveFilePicker = async (options?: { suggestedName?: string }) => {
      const record = { name: options?.suggestedName ?? "", size: 0, header: "" };
      target.__saved?.push(record);
      return {
        async createWritable() {
          return {
            async write(blob: Blob) {
              const bytes = new Uint8Array(await blob.arrayBuffer());
              record.size = bytes.length;
              record.header = String.fromCharCode(...bytes.slice(0, 5));
            },
            async close() {},
          };
        },
      } as unknown as FileSystemFileHandle;
    };
  });

  await ready(page);
  // Default is 23 subjects
  await expect(page.getByTestId("template-23-subjects")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("ca-23")).toBeVisible();

  // Switch cleanly to 18 subjects
  await page.getByTestId("template-18-subjects").click();
  await expect(page.getByTestId("template-18-subjects")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("ca-18")).toBeVisible();
  await expect(page.getByTestId("ca-19")).toHaveCount(0);

  // Stage label reflects 18 subjects
  await page.getByTestId("ca-1").focus();
  await expect(page.getByTestId("entry-stage")).toContainText("1 of 18");

  // Default template persisted in nuryn-config-v1
  const storedCfg = await page.evaluate(() => JSON.parse(localStorage.getItem("nuryn-config-v1") ?? "{}"));
  expect(storedCfg.defaultTemplateId).toBe("18-subjects");

  // Enter student & scores on 18-subject sheet
  await page.getByTestId("field-name").fill("Zainab Musa");
  await page.getByTestId("field-class").fill("Primary 3");
  await page.getByTestId("field-term").fill("First Term");
  await page.getByTestId("ca-1").fill("30");
  await page.getByTestId("exam-1").fill("50");
  await page.getByTestId("ca-18").fill("25");
  await page.getByTestId("exam-18").fill("45");

  // Dirty switch to 23 subjects prompts unsaved-changes confirmation
  await page.getByTestId("template-23-subjects").click();
  await expect(page.getByRole("dialog", { name: "Switch class template" })).toBeVisible();
  await page.getByTestId("cancel-new-student").click();
  await expect(page.getByTestId("template-18-subjects")).toHaveAttribute("aria-pressed", "true");

  // Enter on exam-18 opens save dialog with / 1800
  await page.getByTestId("exam-18").focus();
  await page.getByTestId("exam-18").press("Enter");
  const saveDialog = page.getByRole("dialog", { name: "Save student result" });
  await expect(saveDialog).toBeVisible();
  await expect(saveDialog).toContainText("150 / 1800");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();
  await expect(saveDialog).toBeHidden();

  // Still on 18-subject template after save
  await expect(page.getByTestId("template-18-subjects")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("ca-19")).toHaveCount(0);

  // Switch cleanly to 23 subjects and save a 23-subject student
  await page.getByTestId("template-23-subjects").click();
  await expect(page.getByTestId("ca-23")).toBeVisible();
  await page.getByTestId("field-name").fill("Ibrahim Sani");
  await page.getByTestId("ca-1").fill("20");
  await page.getByTestId("exam-1").fill("30");
  await page.getByTestId("exam-23").focus();
  await page.getByTestId("exam-23").press("Enter");
  await expect(page.getByRole("dialog", { name: "Save student result" })).toContainText("50 / 2300");
  await page.getByRole("button", { name: "SAVE RESULT" }).click();

  // Open Saved Students drawer and verify badges
  await page.getByRole("button", { name: /Saved students/ }).click();
  const drawer = page.getByTestId("students-drawer");
  await expect(drawer).toBeVisible();
  const zainabCard = drawer.locator(".student-card", { hasText: "Zainab Musa" });
  const ibrahimCard = drawer.locator(".student-card", { hasText: "Ibrahim Sani" });
  await expect(zainabCard.getByTestId("template-badge")).toHaveText("18 subj");
  await expect(ibrahimCard.getByTestId("template-badge")).toHaveText("23 subj");

  // Reopening Zainab automatically switches back to 18-subject template
  await zainabCard.getByRole("button", { name: "Open" }).click();
  await expect(page.getByTestId("template-18-subjects")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("ca-18")).toHaveValue("25");
  await expect(page.getByTestId("ca-19")).toHaveCount(0);

  // Download PDF for the 18-subject student
  await page.getByRole("button", { name: "Download PDF" }).click();
  await expect.poll(async () => page.evaluate(() => {
    const target = window as Window & { __saved?: Array<{ name: string; size: number; header: string }> };
    return target.__saved?.[0]?.header ?? "";
  })).toBe("%PDF-");
  const exported = await page.evaluate(() => {
    const target = window as Window & { __saved?: Array<{ name: string; size: number; header: string }> };
    return target.__saved?.[0];
  });
  expect(exported?.name).toBe("Zainab Musa.pdf");
  expect(exported?.size).toBeGreaterThan(1000);
});
