import type { Page } from "@playwright/test";
import { INVENTORY_SCREEN_TEXTS } from "@apc/domain/inventory-texts";
import { testItem } from "@apc/domain/test-items";
import { printCards, sectionView } from "../../e2e/locators/inventory.ts";
import { serveItems } from "../../e2e/stubs/items.ts";
import { expect, Given, Then, When } from "./fixtures.ts";

// The steps of the sections printed as cards (inventory-sections-print.feature), over the stock by section
// (e2e/data/items.ts). The browser's print dialog can't open in a test, so window.print only says it closed; the page
// it would print is then read as it is, and saved as a PDF to count its A4 sheets.

/** A4 in a PDF, in points, rounded: 210 × 297 mm. */
const A4 = "595x842";
/** The two sections printed, in section order, and the codes of their items, by name. */
const CHOSEN = [
  { name: "A-2", codes: ["CT-488", "W 712/95"] },
  { name: "A-10", codes: ["AM-501"] },
];
/** A section of more items than a sheet holds. */
const LONG = { name: "Seção 01", items: 50 };
const texts = INVENTORY_SCREEN_TEXTS["pt-BR"].sections;

/**
 * Presses a section's own print button: on its header, or, on a phone, in the footer of the section opened.
 * @param page The test's page.
 * @param name The section's name.
 */
async function pressPrint(page: Page, name: string) {
  const view = sectionView(page);
  await expect(view.names.first()).toBeVisible();
  if (await view.open(name).isVisible()) {
    await view.open(name).click();
    await view.printOpen.click();
  } else {
    await view.print(name).click();
  }
}

/**
 * Presses "Gerar PDF" with the browser's print dialog stood in by one that closes at once, and waits for the page.
 * @param page The test's page.
 */
async function print(page: Page) {
  await page.evaluate(() => {
    window.print = () => void window.dispatchEvent(new Event("afterprint"));
  });
  await printCards(page).submit.click();
  await expect(printCards(page).root).toBeHidden();
  await expect(printCards(page).sheets.first()).toBeAttached();
}

/**
 * Prints the page as a PDF and reads its pages' sizes.
 * @param page The test's page.
 * @returns Each page's width and height in points, rounded, e.g. "595x842".
 */
async function pdfPages(page: Page): Promise<string[]> {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  return [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map(([, width, height]) => `${Math.round(Number(width))}x${Math.round(Number(height))}`);
}

Given("a section with more items than one sheet holds", async ({ page }) => {
  const items = Array.from({ length: LONG.items }, (_, index) =>
    testItem({ id: crypto.randomUUID(), name: `Peça ${String(index + 1).padStart(2, "0")}`, code: `P-${index + 1}`, location: LONG.name }),
  );
  await serveItems(page, items);
  await page.reload();
  await sectionView(page).bySection.click();
});

When("they print the cards of two sections", async ({ page }) => {
  const dialog = printCards(page);
  await dialog.open.click();
  await dialog.none.click();
  for (const { name } of CHOSEN) {
    await dialog.section(name).click();
  }
  await print(page);
});

When("they press print on a section", async ({ page }) => {
  await pressPrint(page, CHOSEN[1].name);
});

When("they print its card", async ({ page }) => {
  await pressPrint(page, LONG.name);
  await print(page);
});

Then("the print page holds one card for each of them with their items, and no other section", async ({ page }) => {
  const { cards, names, codes, blanks } = printCards(page);
  await expect(names(page)).toHaveText(CHOSEN.map(({ name }) => name));
  for (const [index, section] of CHOSEN.entries()) {
    await expect(codes(cards.nth(index))).toHaveText(section.codes);
    await expect(blanks(cards.nth(index))).toHaveCount(2);
  }
  expect(await pdfPages(page)).toEqual([A4]);
});

Then("the print dialog has only that section chosen", async ({ page }) => {
  const { root, chosen, section } = printCards(page);
  await expect(root).toBeVisible();
  await expect(chosen).toHaveCount(1);
  await expect(section(CHOSEN[1].name)).toHaveAttribute("aria-checked", "true");
});

Then("the card goes on to the next sheet marked as its continuation, and its blank rows come only at its end", async ({ page }) => {
  const { sheets, cards, names, codes, blanks } = printCards(page);
  await expect(sheets).toHaveCount(2);
  await expect(names(page)).toHaveText([LONG.name, texts.cards.continued(LONG.name)]);
  await expect(cards.nth(0)).toContainText(texts.cards.continues);
  await expect(blanks(cards.nth(0))).toHaveCount(0);
  await expect(blanks(cards.nth(1))).toHaveCount(2);
  await expect(codes(page)).toHaveCount(LONG.items);
  expect(await pdfPages(page)).toEqual([A4, A4]);
});
