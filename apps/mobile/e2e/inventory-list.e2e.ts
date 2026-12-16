import { expect, waitFor } from 'detox';
import { resultSummary, stockStatus, type Item } from '@apc/domain/items';
import { DEFAULT_LOCALE } from '@apc/domain/locale';
import { TEST_TAGS } from '@apc/domain/test-tags';
import { logIn } from './locators/auth';
import { inventory } from './locators/inventory';
import { serverItems } from './support/computer';
import { useTestServer } from './support/server';
import { step } from './support/step';
import { tagged } from './support/tags';

/**
 * Picks the items of a stock status.
 * @param items The server's items.
 * @param status The status.
 * @returns Its items.
 */
const withStatus = (items: Item[], status: 'low' | 'out') => items.filter((item) => stockStatus(item.quantity, item.minQuantity) === status);

describe('Mobile: Inventory list', () => {
  const server = useTestServer();
  beforeAll(() => logIn(server()));

  // The Inventory shows what the server holds: the counter adds up its items and their stock, and the cards of a low
  // and an out-of-stock item carry that status under the quantity, as a shop checks its stock at a glance.
  it(tagged('Mobile: lists the server\'s items with their stock alerts and counter', TEST_TAGS.inventory, TEST_TAGS.smoke), async () => {
    const items = await serverItems(server());
    const list = inventory();
    await step("the counter adds up the server's items", async () => {
      await expect(list.text(resultSummary(items.length, items, DEFAULT_LOCALE))).toBeVisible();
    });
    for (const status of ['low', 'out'] as const) {
      const [item] = withStatus(items, status);
      await step(`the card of ${item.name} says it is ${status}`, async () => {
        await waitFor(list.status(item.name, status)).toBeVisible().whileElement(list.page).scroll(300, 'down');
      });
    }
  });

  // A quick status filter leaves only the items of its status, the counter saying how many of the total show, and an
  // item of the other status leaves the list; tapping it again brings every item back.
  it(tagged('Mobile: a stock status filter leaves only its items', TEST_TAGS.inventory), async () => {
    const items = await serverItems(server());
    const low = withStatus(items, 'low');
    const [out] = withStatus(items, 'out');
    const list = inventory();
    await step('the filter leaves only the low items', async () => {
      await waitFor(list.statusFilter('low', low.length)).toBeVisible().whileElement(list.page).scroll(300, 'up');
      await list.statusFilter('low', low.length).tap();
      await expect(list.text(resultSummary(low.length, items, DEFAULT_LOCALE))).toBeVisible();
      await expect(list.item(out.name)).not.toExist();
    });

    await step('tapped again, it brings every item back', async () => {
      await list.statusFilter('low', low.length).tap();
      await expect(list.text(resultSummary(items.length, items, DEFAULT_LOCALE))).toBeVisible();
    });
  });
});
