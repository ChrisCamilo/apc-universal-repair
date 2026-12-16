import { checkLabel } from "@apc/domain/item-checks";
import { INVENTORY_SCREEN_TEXTS } from "@apc/domain/inventory-texts";
import { dataTable, toasts } from "../../e2e/locators/common.ts";
import { inventory, itemChecks, itemDetails } from "../../e2e/locators/inventory.ts";
import { CHECK_ITEMS } from "../../e2e/data/items.ts";
import { serveItems } from "../../e2e/stubs/items.ts";
import { expect, Given, Then, When } from "./fixtures.ts";

// The steps of the fields to check (inventory-check.feature), over the test stock with two of its items to check
// (e2e/data/items.ts): the oil filter's code and location, and the water pump's quantity.

const texts = INVENTORY_SCREEN_TEXTS["pt-BR"].checks;
const [FILTER, , PUMP] = CHECK_ITEMS;
const CODE = checkLabel("code", "pt-BR");

Given(/^the Inventory shows (?:an item whose code is to be checked|items with and without fields to check)$/, async ({ page }) => {
  // A copy, which confirming a field changes, leaving the stock as it is for the next test.
  await serveItems(page, [...CHECK_ITEMS]);
  await page.goto("/inventory");
  await expect(itemChecks(page).note(FILTER.name)).toHaveText(texts.fields("código, local"));
});

When("they open its details and confirm the code", async ({ page }) => {
  await inventory(page).name(FILTER.name).click();
  await itemChecks(page).confirm(CODE).click();
});

When("they filter by the items to check", async ({ page }) => {
  await inventory(page).toCheck.click();
});

Then("the code no longer shows as to be checked in its details and in the list", async ({ page }) => {
  const details = itemDetails(page);
  await expect(toasts(page).named(texts.confirmed(CODE))).toBeVisible();
  await expect(itemChecks(page).confirm(CODE)).toHaveCount(0);
  await expect(itemChecks(page).marks).toHaveCount(1);
  await details.closeText.or(details.back).click();
  await expect(itemChecks(page).note(FILTER.name)).toHaveText(texts.fields("local"));
});

Then("only the items with fields to check show", async ({ page }) => {
  await expect(dataTable(page).rows).toHaveCount(2);
  await expect(dataTable(page).rows.filter({ hasText: FILTER.name })).toBeVisible();
  await expect(dataTable(page).rows.filter({ hasText: PUMP.name })).toBeVisible();
});
