import type { Page } from "@playwright/test";
import type { DataTable } from "playwright-bdd";
import { INVENTORY_SCREEN_TEXTS } from "@apc/domain/inventory-texts";
import { ITEM_FORM_MESSAGES } from "@apc/domain/item-form";
import { FILTER_LABELS } from "@apc/domain/item-filters";
import { ITEM_MESSAGES, QUANTITY_UNIT, SIDE_NAMES, STOCK_STATUS_LABELS, STOCK_STATUS_SHORT, POSITION_NAMES } from "@apc/domain/items";
import { dataTable, toasts } from "../../e2e/locators/common.ts";
import { fillItem, inventory, itemForm, sectionView } from "../../e2e/locators/inventory.ts";
import { ITEMS } from "../../e2e/data/items.ts";
import { savedItem, serveItems } from "../../e2e/stubs/items.ts";
import { openInventory, stepsAnswered } from "../../e2e/support/inventory.ts";
import { expect, Given, Then, When } from "./fixtures.ts";

// The Inventory's steps: its list (inventory-list.feature) and its item form (inventory-form.feature), over the test
// stock (e2e/data/items.ts): an item in stock, the brake pads below their minimum, the water pump out of stock, and the
// shock absorber.

const texts = INVENTORY_SCREEN_TEXTS["pt-BR"];
const [IN_STOCK, BRAKE_PADS, WATER_PUMP, SHOCK_ABSORBER] = ITEMS;
/** The shock absorber as its − and + name it. */
const STEPPED = `${SHOCK_ABSORBER.name} ${SHOCK_ABSORBER.brands[0].code}`;

/**
 * Finds an item's row, or its card on a phone, by the item's name.
 * @param page The test's page.
 * @param name The item's name.
 * @returns The row.
 */
const row = (page: Page, name: string) => dataTable(page).rows.filter({ hasText: name });

Given("the Inventory is open with the test stock", async ({ page }) => {
  await openInventory(page);
});

Given("the Inventory is open", async ({ page }) => {
  await page.goto("/inventory");
});

Then("the counter shows {int} of {int} items, {int} low and {int} out of stock", async ({ page }, shown: number, total: number, low: number, out: number) => {
  await expect(inventory(page).count).toHaveText(ITEM_MESSAGES["pt-BR"].summary(shown, total, low, out));
  await expect(dataTable(page).rows).toHaveCount(total);
});

Then("the low and the out-of-stock rows are tinted, and the out-of-stock one says so", async ({ page }) => {
  await expect(row(page, BRAKE_PADS.name)).toHaveAttribute("data-status", "warn");
  await expect(row(page, WATER_PUMP.name)).toHaveAttribute("data-status", "danger");
  await expect(row(page, IN_STOCK.name)).not.toHaveAttribute("data-status");
  await expect(row(page, WATER_PUMP.name)).toContainText(`${STOCK_STATUS_LABELS["pt-BR"].out}:`);
});

Then("the table shows the default columns, with Material in place of Local", async ({ page }) => {
  const columns = FILTER_LABELS["pt-BR"].columns;
  // The sort arrows are left out, as screen readers leave them out.
  const headers = (await page.getByRole("columnheader").allTextContents()).map((header) => header.replace(/[↕↑↓]/g, ""));
  expect(headers).toEqual([
    texts.expand,
    texts.photo,
    columns.name,
    columns.category,
    columns.partBrand,
    columns.vehicle,
    columns.position,
    columns.side,
    columns.color,
    columns.material,
    texts.priceShort,
    texts.quantityShort,
    texts.actions,
  ]);
});

Then("the brake pads' row shows their price in reais, and that they fit any model", async ({ page }) => {
  await expect(row(page, BRAKE_PADS.name)).toContainText(/R\$\s1\.234,56/);
  await expect(row(page, BRAKE_PADS.name)).toContainText(texts.anyModel);
});

Then("a value that doesn't apply is muted, with its full name as a tooltip", async ({ page }) => {
  const position = row(page, BRAKE_PADS.name).getByTitle(POSITION_NAMES["pt-BR"].D);
  await expect(position).toHaveText("D");
  const side = row(page, BRAKE_PADS.name).getByTitle(SIDE_NAMES["pt-BR"]["N/A"]);
  await expect(side).toHaveText("N/A");
  const color = (cell: typeof side) => cell.evaluate((element) => getComputedStyle(element).color);
  expect(await color(side)).not.toBe(await color(position));
});

Then("the items show as cards, with no table header", async ({ page }) => {
  await expect(dataTable(page).head).toBeHidden();
});

Then("the shock absorber's card shows its code and brand, its vehicle and its price", async ({ page }) => {
  await expect(row(page, SHOCK_ABSORBER.name)).toContainText("AM-501 · Cofap");
  await expect(row(page, SHOCK_ABSORBER.name)).toContainText(/Ford Escort · R\$\s249,00/);
});

Then("each card shows its stock status under its quantity", async ({ page }) => {
  const { status } = inventory(page);
  await expect(status(row(page, IN_STOCK.name))).toHaveText(QUANTITY_UNIT["pt-BR"]);
  await expect(status(row(page, BRAKE_PADS.name))).toHaveText(STOCK_STATUS_SHORT["pt-BR"].low);
  await expect(status(row(page, WATER_PUMP.name))).toHaveText(STOCK_STATUS_SHORT["pt-BR"].out);
});

When("they press plus twice and minus once on an item of the list", async ({ page }) => {
  const { increase, decrease } = sectionView(page);
  const answered = stepsAnswered(page, 3);
  await increase(STEPPED).click();
  await increase(STEPPED).click();
  await decrease(STEPPED).click();
  await answered;
});

Then("the list shows it with one piece more, also after the Inventory loads again", async ({ page }) => {
  const one = new RegExp(`^${SHOCK_ABSORBER.quantity + 1}(un\\.)?$`);
  await expect(sectionView(page).quantity(STEPPED)).toHaveText(one);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(sectionView(page).quantity(STEPPED)).toHaveText(one);
});

Given("an item with one piece in stock shows in the list", async ({ page }) => {
  const last = { ...SHOCK_ABSORBER, quantity: 1, brands: [{ ...SHOCK_ABSORBER.brands[0], quantity: 1 }] };
  await serveItems(page, [last]);
  await page.reload();
  await expect(sectionView(page).quantity(STEPPED)).toHaveText(/^1(Baixo)?$/);
});

When("they press minus on the item in the list", async ({ page }) => {
  await sectionView(page).decrease(STEPPED).click();
});

Then("the list shows the item out of stock and its minus can't go lower", async ({ page }) => {
  await expect(row(page, SHOCK_ABSORBER.name)).toHaveAttribute("data-status", "danger");
  await expect(row(page, SHOCK_ABSORBER.name)).toContainText(`${STOCK_STATUS_LABELS["pt-BR"].out}:`);
  await expect(sectionView(page).decrease(STEPPED)).toBeDisabled();
});

Given("the Inventory is open against an API that keeps what it is sent", async ({ page }) => {
  const stock = [...ITEMS];
  await page.route("**/api/items", async (route) => {
    const saved = savedItem(route.request().postDataJSON());
    stock.unshift(saved);
    return route.fulfill({ status: 201, json: saved });
  });
  await serveItems(page, stock);
  await page.route("**/api/items/*", async (route) => {
    const index = stock.findIndex((it) => route.request().url().endsWith(it.id));
    stock[index] = savedItem(route.request().postDataJSON(), stock[index]);
    return route.fulfill({ json: stock[index] });
  });
  await page.goto("/inventory");
});

When("they open a new item", async ({ page }) => {
  await inventory(page).newItem.click();
});

Then("Save is on screen without scrolling", async ({ page }) => {
  await expect(itemForm(page, "Novo item").save).toBeInViewport();
});

When("they save the form", async ({ page }) => {
  await itemForm(page, "Novo item").save.click();
});

Then("the form asks for the part code", async ({ page }) => {
  await expect(itemForm(page, "Novo item").root.getByText(ITEM_FORM_MESSAGES["pt-BR"].code)).toBeVisible();
});

When("they fill in the new item and save it:", async ({ page }, fields: DataTable) => {
  const { code, name, category, partBrand, vehicleBrand, unitPrice } = fields.rowsHash();
  await fillItem(page, "Novo item", { code, name, category, partBrand, vehicleBrand, unitPrice });
  await itemForm(page, "Novo item").save.click();
});

Then("a toast says {string} was added", async ({ page }, name: string) => {
  await expect(toasts(page).named(texts.form.created(name))).toBeVisible();
  await expect(itemForm(page, "Novo item").root).toBeHidden();
});

Then("the list shows it first, as {string}, without a reload", async ({ page }, code: string) => {
  const { rows } = dataTable(page);
  await expect(rows).toHaveCount(ITEMS.length + 1);
  await expect(rows.first()).toContainText(code);
});

When("they open {string} with its pencil", async ({ page }, name: string) => {
  await inventory(page).edit(name).click();
});

Then("its price shows as {string}", async ({ page }, price: string) => {
  await expect(itemForm(page, "Editar item").unitPrice).toHaveValue(price);
});

When("they change its quantity to {int} and save", async ({ page }, quantity: number) => {
  const edit = itemForm(page, "Editar item");
  await edit.quantity.fill(String(quantity));
  await edit.save.click();
});

Then("a toast says {string} was saved", async ({ page }, name: string) => {
  await expect(toasts(page).named(texts.form.saved(name))).toBeVisible();
});

Then("the list shows its new quantity, {int}", async ({ page }, quantity: number) => {
  await expect(dataTable(page).rows.first()).toContainText(String(quantity));
});
