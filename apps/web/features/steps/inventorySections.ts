import type { Page } from "@playwright/test";
import { INVENTORY_SCREEN_TEXTS } from "@apc/domain/inventory-texts";
import { STOCK_STATUS_LABELS } from "@apc/domain/items";
import { dataTable } from "../../e2e/locators/common.ts";
import { inventory, sectionView } from "../../e2e/locators/inventory.ts";
import { SECTION_ITEMS } from "../../e2e/data/items.ts";
import { serveItems } from "../../e2e/stubs/items.ts";
import { expect, Given, Then, When } from "./fixtures.ts";

// The steps of the Inventory by section (inventory-sections.feature), over the stock by section (e2e/data/items.ts):
// the test stock in C-1, A-2, A-10 and B-10, a belt of two brands in A-2 and C-1, and spark plugs with no location.
// The − and + step the shock absorber, in A-10, and the belt's brand with one piece left, in C-1. On a phone a part's
// section is opened first.

const texts = INVENTORY_SCREEN_TEXTS["pt-BR"].sections;
/** The sections in order, and what each holds: its items (brands) and pieces. */
const SECTIONS = [
  { name: "C-1", items: 2, pieces: 1 },
  { name: "A-2", items: 2, pieces: 15 },
  { name: "A-10", items: 1, pieces: 4 },
  { name: "B-10", items: 1, pieces: 2 },
  { name: texts.noLocation, items: 1, pieces: 12 },
];
/** The part + and − step, in A-10, with 4 pieces. */
const STEPPED = { part: "Amortecedor AM-501", section: "A-10", quantity: 4 };
/** The part with one piece left, in C-1. */
const LAST = { part: "Correia dentada 94488", section: "C-1" };

/**
 * Opens a part's section on a phone, where the sections are a list; on the desktop every section shows already.
 * @param page The test's page.
 * @param name The section's name.
 */
async function showSection(page: Page, name: string) {
  const view = sectionView(page);
  await expect(view.names.first()).toBeVisible();
  if (await view.open(name).isVisible()) {
    await view.open(name).click();
  }
}

/**
 * Waits for the API to answer a number of steps of − and +.
 * @param page The test's page.
 * @param count How many.
 * @returns Resolves once they are answered.
 */
function stepsAnswered(page: Page, count: number): Promise<void> {
  return new Promise((resolve) => {
    let answered = 0;
    const listen = (response: { url: () => string }) => {
      if (new URL(response.url()).pathname.endsWith("/quantity") && ++answered === count) {
        page.off("response", listen);
        resolve();
      }
    };
    page.on("response", listen);
  });
}

Given("the Inventory is open with the stock by section", async ({ page }) => {
  // A copy, which the − and + change, leaving the stock as it is for the next test.
  await serveItems(page, [...SECTION_ITEMS]);
  await page.goto("/inventory");
  await expect(inventory(page).table).toBeVisible();
});

Given("the Inventory shows the stock by section", async ({ page }) => {
  await sectionView(page).bySection.click();
  await expect(sectionView(page).names.first()).toBeVisible();
});

Given("they chose the view by section", async ({ page }) => {
  await sectionView(page).bySection.click();
  await expect(sectionView(page).bySection).toHaveAttribute("aria-checked", "true");
});

Given("a part with one piece in stock shows in its section", async ({ page }) => {
  await sectionView(page).bySection.click();
  await showSection(page, LAST.section);
  await expect(sectionView(page).quantity(LAST.part)).toHaveText(/^1(un\.)?$/);
});

When("they press plus twice and minus once on a part", async ({ page }) => {
  const view = sectionView(page);
  await showSection(page, STEPPED.section);
  const answered = stepsAnswered(page, 3);
  await view.increase(STEPPED.part).click();
  await view.increase(STEPPED.part).click();
  await view.decrease(STEPPED.part).click();
  await answered;
});

When("they press minus on it", async ({ page }) => {
  await sectionView(page).decrease(LAST.part).click();
});

When("they switch to the view by section", async ({ page }) => {
  await sectionView(page).bySection.click();
});

When("they turn a section off in the section bar", async ({ page }) => {
  await sectionView(page).chip("A-2").click();
});

When("they type part of a code", async ({ page }) => {
  await inventory(page).search.fill("T-48");
});

When("they open the Inventory again", async ({ page }) => {
  await page.reload();
});

Then("the sections show in the order of their numbers, the one with no location last", async ({ page }) => {
  await expect(sectionView(page).names).toHaveText(SECTIONS.map((section) => section.name));
});

Then("each section counts its items and pieces", async ({ page }) => {
  await expect(sectionView(page).counts).toHaveText(SECTIONS.map((section) => texts.counts(section.items, section.pieces)));
});

Then("that section's items leave the screen and the other sections stay", async ({ page }) => {
  const view = sectionView(page);
  await expect(view.chip("A-2")).toHaveAttribute("aria-pressed", "false");
  await expect(view.section("A-2")).toHaveCount(0);
  await expect(view.names).toHaveText(SECTIONS.filter((section) => section.name !== "A-2").map((section) => section.name));
  await expect(dataTable(page).rows.filter({ hasText: "CT-488" })).toHaveCount(0);
});

Then("only the sections holding a matching code show, each with only those items", async ({ page }) => {
  // "T-48" is in CT-488 alone: its section shows with that brand alone, and the belt's other brand, 94488 in C-1, stays
  // out.
  const rows = dataTable(page).rows;
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("CT-488");
  await expect(rows.filter({ hasText: "94488" })).toHaveCount(0);
  if (await sectionView(page).section("A-2").isVisible()) {
    await expect(sectionView(page).names).toHaveText(["A-2"]);
    await expect(sectionView(page).counts).toHaveText(texts.partial(1, 2, 7));
  } else {
    // A phone shows the parts found as cards, each naming its section.
    await expect(rows).toContainText("A-2");
  }
});

Then("its quantity is one more than before, and stays so after the Inventory loads again", async ({ page }) => {
  const one = new RegExp(`^${STEPPED.quantity + 1}(un\\.)?$`);
  await expect(sectionView(page).quantity(STEPPED.part)).toHaveText(one);
  await page.reload();
  await showSection(page, STEPPED.section);
  await expect(sectionView(page).quantity(STEPPED.part)).toHaveText(one);
});

Then("its row shows it out of stock and its minus can't go lower", async ({ page }) => {
  const view = sectionView(page);
  await expect(view.row(LAST.part)).toHaveAttribute("data-status", "danger");
  await expect(view.row(LAST.part)).toContainText(`${STOCK_STATUS_LABELS["pt-BR"].out}:`);
  await expect(view.decrease(LAST.part)).toBeDisabled();
});

Then("it shows the stock by section", async ({ page }) => {
  await expect(sectionView(page).bySection).toHaveAttribute("aria-checked", "true");
  await expect(sectionView(page).names).toHaveText(SECTIONS.map((section) => section.name));
});
