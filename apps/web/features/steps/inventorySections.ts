import { INVENTORY_SCREEN_TEXTS } from "@apc/domain/inventory-texts";
import { dataTable } from "../../e2e/locators/common.ts";
import { inventory, sectionView } from "../../e2e/locators/inventory.ts";
import { SECTION_ITEMS } from "../../e2e/data/items.ts";
import { serveItems } from "../../e2e/stubs/items.ts";
import { expect, Given, Then, When } from "./fixtures.ts";

// The steps of the Inventory by section (inventory-sections.feature), over the stock by section (e2e/data/items.ts):
// the test stock in C-1, A-2, A-10 and B-10, a belt of two brands in A-2 and C-1, and spark plugs with no location.

const texts = INVENTORY_SCREEN_TEXTS["pt-BR"].sections;
/** The sections in order, and what each holds: its items (brands) and pieces. */
const SECTIONS = [
  { name: "C-1", items: 2, pieces: 3 },
  { name: "A-2", items: 2, pieces: 15 },
  { name: "A-10", items: 1, pieces: 4 },
  { name: "B-10", items: 1, pieces: 2 },
  { name: texts.noLocation, items: 1, pieces: 12 },
];

Given("the Inventory is open with the stock by section", async ({ page }) => {
  await serveItems(page, SECTION_ITEMS);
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

Then("it shows the stock by section", async ({ page }) => {
  await expect(sectionView(page).bySection).toHaveAttribute("aria-checked", "true");
  await expect(sectionView(page).names).toHaveText(SECTIONS.map((section) => section.name));
});
