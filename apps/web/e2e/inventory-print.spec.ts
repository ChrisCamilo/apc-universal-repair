import { TEST_TAGS } from "@apc/domain/test-tags";
import { SECTION_ITEMS } from "./data/items.ts";
import { printCards } from "./locators/inventory.ts";
import { serveItems } from "./stubs/items.ts";
import { expect, test } from "./support/fixtures.ts";

// The "Imprimir cartões" dialog, beside its @smoke flow (features/inventory-sections-print.feature).

// Opens the dialog from the list, a sheet on a phone, which comes with every section chosen, and checks axe finds no
// serious or critical violation on it.
test("Web: the print dialog passes the accessibility check", { tag: [TEST_TAGS.inventory, TEST_TAGS.a11y] }, async ({ page }) => {
  await serveItems(page, [...SECTION_ITEMS]);
  await page.goto("/inventory");
  const cards = printCards(page);
  await cards.open.click();
  await expect(cards.chosen).toHaveCount(5);
  await expect(page).toBeAccessible();
});
