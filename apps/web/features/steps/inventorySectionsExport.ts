import { readFile } from "node:fs/promises";
import type { Download } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { strFromU8, unzipSync } from "fflate";
import { INVENTORY_SCREEN_TEXTS } from "@apc/domain/inventory-texts";
import { SPREADSHEET_TEXTS } from "@apc/domain/stock-spreadsheet";
import { SECTION_ITEMS } from "../../e2e/data/items.ts";
import { dataTable, toasts } from "../../e2e/locators/common.ts";
import { exportDialog, inventory } from "../../e2e/locators/inventory.ts";
import { serveItems } from "../../e2e/stubs/items.ts";
import { expect, test } from "./fixtures.ts";

// The steps of the stock exported as a spreadsheet (inventory-sections-export.feature), over the stock by section
// (e2e/data/items.ts). An .xlsx is a zip of XML: the file downloaded is unzipped and its two sheets read.

/** The features' test with the file the export downloads, kept from one step to the next. */
export const exportTest = test.extend<{ exported: { file?: Download } }>({
  // It takes the page because Playwright wants a pattern and the lint refuses an empty one.
  exported: async ({ page: _page }, provide) => provide({}),
});
const { Given, When, Then } = createBdd(exportTest);

/** The two sections exported, in section order, their items' codes, by name, and their pieces: the pump has none. */
const CHOSEN = [
  { name: "C-1", codes: ["BA-77", "94488"], pieces: 1 },
  { name: "A-2", codes: ["CT-488", "W 712/95"], pieces: 15 },
];
const texts = INVENTORY_SCREEN_TEXTS["pt-BR"].export;
const { columns, items, pieces: piecesTitle, total } = SPREADSHEET_TEXTS["pt-BR"];

Given("the Inventory has items in several sections", async ({ page }) => {
  await serveItems(page, [...SECTION_ITEMS]);
  await page.goto("/inventory");
  await inventory(page).search.fill("Vela");
  await expect(dataTable(page).rows).toHaveCount(1);
});

When("they export two sections as a spreadsheet", async ({ page, exported }) => {
  await inventory(page).exportParts.click();
  const dialog = exportDialog(page);
  await dialog.spreadsheet.click();
  await dialog.none.click();
  await expect(dialog.submit).toBeDisabled();
  for (const { name } of CHOSEN) {
    await dialog.section(name).click();
  }
  const download = page.waitForEvent("download");
  await dialog.submit.click();
  exported.file = await download;
  await expect(toasts(page).named(texts.spreadsheet.exported(CHOSEN.length))).toBeVisible();
  await expect(dialog.root).toBeHidden();
});

Then("the file has those sections' items on the stock sheet and their totals on the summary sheet", async ({ exported }) => {
  const file = exported.file!;
  expect(file.suggestedFilename()).toMatch(/^estoque-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const files = unzipSync(new Uint8Array(await readFile(await file.path())));
  const [stock, totals] = [1, 2].map((sheet) => strFromU8(files[`xl/worksheets/sheet${sheet}.xml`]));
  const written = (xml: string) => [...xml.matchAll(/<t [^>]*>(.*?)<\/t>/g)].map(([, text]) => text);
  const everyCode = SECTION_ITEMS.flatMap(({ brands }) => brands.map(({ code }) => code));
  expect(written(stock).filter((text) => everyCode.includes(text))).toEqual(CHOSEN.flatMap(({ codes }) => codes));
  expect(written(totals)).toEqual([columns.section, items, piecesTitle, ...CHOSEN.map(({ name }) => name), total]);
  const counts = CHOSEN.map(({ codes, pieces }) => [codes.length, pieces]);
  const sums = [0, 1].map((column) => counts.reduce((sum, count) => sum + count[column], 0));
  expect([...totals.matchAll(/<v>(\d+)<\/v>/g)].map(([, value]) => Number(value))).toEqual([...counts, sums].flat());
});
