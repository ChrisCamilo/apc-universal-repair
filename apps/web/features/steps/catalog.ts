import { CATALOG_TEXTS } from "@apc/domain/catalog";
import type { TEST_ENGINES } from "@apc/domain/test-catalog";
import { catalog } from "../../e2e/locators/catalog.ts";
import { dashboard } from "../../e2e/locators/dashboard.ts";
import { expect, Given, Then, When } from "./fixtures.ts";

// The Catalog's steps (catalog.feature), over the test catalog (@apc/domain/test-catalog): Chevrolet, Fiat and
// Volkswagen with their models down to an engine's sheet, and Ford with no sheet.

const texts = CATALOG_TEXTS["pt-BR"];
/** The engines' sheets, by the name a feature gives them. */
const SHEETS: Record<string, keyof typeof TEST_ENGINES> = { "Opala 2.5": "opala25", "Opala 4.1": "opala41", "Uno Mille": "unoMille" };
/** The test catalog's brands, as a phone lists them. */
const BRANDS = 4;

Given("the Catalog is open", async ({ page }) => {
  await page.goto("/catalog");
});

When("they open the Catalog tab", async ({ page }) => {
  await dashboard(page).tab("catalog").click();
  await expect(page).toHaveURL(/\/catalog$/);
});

Then("it starts on Chevrolet, with the {string} sheet", async ({ page }, sheet: string) => {
  await expect(catalog(page).brand("Chevrolet", true)).toBeChecked();
  await expect(catalog(page).sheet(SHEETS[sheet])).toBeVisible();
});

When("they pick the model {string}", async ({ page }, name: string) => {
  await catalog(page).model(name).click();
});

When("they pick the brand {string}", async ({ page }, name: string) => {
  await catalog(page).brand(name).click();
});

Then("the {string} sheet shows", async ({ page }, sheet: string) => {
  await expect(catalog(page).sheet(SHEETS[sheet])).toBeVisible();
});

Then("Fiat's models show, with the {string} sheet", async ({ page }, sheet: string) => {
  await expect(catalog(page).models("Fiat")).toBeVisible();
  await expect(catalog(page).sheet(SHEETS[sheet])).toBeVisible();
});

Then("the Catalog says it has no sheet yet", async ({ page }) => {
  await expect(catalog(page).noSheet).toBeVisible();
});

Then("it lists the brands, with no brand search", async ({ page }) => {
  await expect(catalog(page).brandLines).toHaveCount(BRANDS);
  await expect(catalog(page).brandSearch).toBeHidden();
});

When("they tap the brand {string}", async ({ page }, name: string) => {
  await catalog(page).brandLine(name).click();
});

Then("the header turns to {string}", async ({ page }, title: string) => {
  await expect(catalog(page).title).toHaveText(title);
});

When("they open the Opala down to its 1986 4.1 L 6-cylinder engine", async ({ page }) => {
  const tab = catalog(page);
  await tab.toggle("Opala").click();
  await tab.model("Terceira geração").click();
  await tab.toggle("Diplomata").click();
  await tab.model("1986").click();
  await tab.model("4.1 L 6 cilindros").click();
});

Then("the {string} sheet shows under its path, {string}", async ({ page }, sheet: string, path: string) => {
  await expect(catalog(page).sheet(SHEETS[sheet])).toBeVisible();
  await expect(catalog(page).path(path)).toBeVisible();
});

Then("the bottom bar stays", async ({ page }) => {
  await expect(dashboard(page).bar).toBeVisible();
});

When("they go back to the models", async ({ page }) => {
  await catalog(page).back(texts.backToModels).click();
});

Then("the {string} engine is the one selected", async ({ page }, name: string) => {
  await expect(catalog(page).model(name)).toHaveAttribute("aria-selected", "true");
});

When("they go back to the brands", async ({ page }) => {
  await catalog(page).back(texts.backToBrands).click();
});

Then("the Catalog's title and its brands show", async ({ page }) => {
  await expect(dashboard(page).title("catalog")).toBeVisible();
  await expect(catalog(page).brandLines).toHaveCount(BRANDS);
});
