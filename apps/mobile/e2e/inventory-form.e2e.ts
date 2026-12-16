import assert from 'node:assert/strict';
import { expect, waitFor } from 'detox';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { DEFAULT_LOCALE } from '@apc/domain/locale';
import { TEST_TAGS } from '@apc/domain/test-tags';
import { logIn } from './locators/auth';
import { toast } from './locators/common';
import { fillItem, inventory, itemForm, type ItemFill } from './locators/inventory';
import { serverItemOnceSynced } from './support/computer';
import { unsynced } from './support/device';
import { useTestServer } from './support/server';
import { step } from './support/step';
import { tagged } from './support/tags';

const texts = INVENTORY_SCREEN_TEXTS[DEFAULT_LOCALE].form;
/** The item the test adds: names from the server's seeded lists, and a part code no seeded item has. */
const ITEM: ItemFill = { name: 'Vela de teste', category: 'Motor', vehicleBrand: 'Chevrolet', partBrand: 'NGK', code: 'E2E-100', quantity: '5', price: '3490' };

describe('Mobile: item form', () => {
  const server = useTestServer();
  beforeAll(() => logIn(server()));

  // Adds an item through the round + and its form, picking names from the server's lists, then edits its stock from
  // its details: the card shows each change at once, and the server gets both, as the phone sends what it saved.
  it(tagged('Mobile: adds an item through the form, then edits its stock', TEST_TAGS.inventory, TEST_TAGS.smoke), async () => {
    const list = inventory();
    const form = itemForm();
    await step('the form is filled in', async () => {
      await list.newItem.tap();
      await fillItem(ITEM);
    });

    await step('the item is added, with its card in the list', async () => {
      await unsynced(async () => {
        await form.save.tap();
        await waitFor(toast(texts.created(ITEM.name))).toBeVisible().withTimeout(10000);
      });
      await expect(list.quantity(ITEM.name)).toHaveText('5');
    });

    await step('the server gets the item', async () => {
      const added = await serverItemOnceSynced(server(), ITEM.code);
      assert.equal(added.name, ITEM.name);
      assert.equal(added.category, ITEM.category);
      assert.deepEqual(added.vehicles.map((vehicle) => vehicle.vehicleBrand), [ITEM.vehicleBrand]);
      assert.deepEqual(
        added.brands.map(({ partBrand, code, quantity, unitPriceCents }) => ({ partBrand, code, quantity, unitPriceCents })),
        [{ partBrand: ITEM.partBrand, code: ITEM.code, quantity: 5, unitPriceCents: 3490 }],
      );
    });

    await step('its new quantity is typed in its details', async () => {
      await list.item(ITEM.name).tap();
      await form.edit.tap();
      await waitFor(form.quantity).toBeVisible().whileElement(form.body).scroll(300, 'down');
      await form.quantity.replaceText('8');
      await form.quantity.tapReturnKey();
    });

    await step('the card and the server get the new quantity', async () => {
      await unsynced(async () => {
        await form.saveChanges.tap();
        await waitFor(toast(texts.saved(ITEM.name))).toBeVisible().withTimeout(10000);
      });
      await expect(list.quantity(ITEM.name)).toHaveText('8');
      await serverItemOnceSynced(server(), ITEM.code, (item) => item.brands[0].quantity === 8);
    });
  });
});
