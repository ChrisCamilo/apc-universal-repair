import type { Page } from "@playwright/test";
import { DEFAULT_LOCALE, type Locale } from "@apc/domain/locale";
import { expect } from "./fixtures.ts";
import { inventory } from "../locators/inventory.ts";
import { serveItems } from "../stubs/items.ts";
import { ITEMS } from "../data/items.ts";

// The Inventory specs' shared steps: opening the Inventory on the test items, reading its layout and
// waiting for the taps of − and + to be saved.

/**
 * Answers GET /items with the test items and opens the Inventory tab.
 * @param page The test's page.
 * @param locale The language the page is in; Portuguese unless given.
 */
export async function openInventory(page: Page, locale: Locale = DEFAULT_LOCALE) {
  // A copy, which the − and + change, leaving the test items as they are for the next test.
  await serveItems(page, [...ITEMS]);
  await page.goto("/inventory");
  await expect(inventory(page, locale).table).toBeVisible();
}

/**
 * Measures the Inventory's layout: how far the panel's bottom is from the window's, and whether the page scrolls.
 * @param page The test's page.
 * @returns The gap under the panel, in px, and the page's extra height (0 when it doesn't scroll).
 */
export async function layout(page: Page) {
  const panel = (await inventory(page).panel.boundingBox())!;
  const { height, pageExtra } = await page.evaluate(() => ({
    height: window.innerHeight,
    pageExtra: document.scrollingElement!.scrollHeight - window.innerHeight,
  }));
  return { gapBelow: height - (panel.y + panel.height), pageExtra };
}

/**
 * Waits for the API to answer a number of steps of − and +.
 * @param page The test's page.
 * @param count How many.
 * @returns Resolves once they are answered.
 */
export function stepsAnswered(page: Page, count: number): Promise<void> {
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
