import assert from 'node:assert/strict';
import { element, expect, waitFor } from 'detox';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { DEFAULT_LOCALE } from '@apc/domain/locale';
import { CONFLICT_MESSAGES } from '@apc/domain/sync-conflicts';
import { TEST_TAGS } from '@apc/domain/test-tags';
import { PHONE_TEXTS } from '../src/app/phoneTexts';
import { logIn } from './locators/auth';
import { toast } from './locators/common';
import { dashboard } from './locators/dashboard';
import { fillItem, inventory, itemForm, type ItemFill } from './locators/inventory';
import { conflicts } from './locators/sync';
import { changeServerItem, serverItemOnceSynced } from './support/computer';
import { unsynced } from './support/device';
import { pauseServer, resumeServer, useTestServer } from './support/server';
import { step } from './support/step';
import { tagged } from './support/tags';

const texts = INVENTORY_SCREEN_TEXTS[DEFAULT_LOCALE].form;
/** The item the phone adds away from the server: names from the seeded lists, and a part code no seeded item has. */
const ADDED: ItemFill = { name: 'Correia de teste', category: 'Motor', vehicleBrand: 'Chevrolet', partBrand: 'NGK', code: 'E2E-200', quantity: '3', price: '1990' };
/** The seeded item whose stock the phone changes away from the server, from 8. */
const RESTOCKED = { name: 'Filtro de óleo', code: 'W 712/95' };
/**
 * The seeded item whose minimum stock both sides change, from 2. Its 6 in stock stay above both, so no low stock warning
 * takes the place of the toast that says it was saved.
 */
const DISPUTED = { name: 'Bieleta', code: 'BT-2010' };

/**
 * Says what the header shows while the server can't be reached, with changes waiting.
 * @param waiting How many.
 * @returns E.g. "Sem conexão · 2 alterações".
 */
const offlineWith = (waiting: number) => `${PHONE_TEXTS[DEFAULT_LOCALE].sync.offline} · ${PHONE_TEXTS[DEFAULT_LOCALE].sync.changes(waiting)}`;

/**
 * Pulls the Inventory down from its top, which syncs the phone's copy with the server.
 */
async function pullToSync(): Promise<void> {
  const page = element(inventory().page);
  await page.scrollTo('top');
  await page.swipe('down', 'slow', 0.6);
}

/**
 * Opens an item's details from its card, scrolling down to it.
 * @param name The item's name.
 */
async function openItem(name: string): Promise<void> {
  const list = inventory();
  await waitFor(list.item(name)).toBeVisible().whileElement(list.page).scroll(300, 'down');
  await list.item(name).tap();
}

/**
 * Edits a field of the open item's details, and saves it.
 * @param name The item's name, as the toast says it.
 * @param input The field.
 * @param value What to type in.
 */
async function editField(name: string, input: Detox.IndexableNativeElement, value: string): Promise<void> {
  const form = itemForm();
  await form.edit.tap();
  await waitFor(input).toBeVisible().whileElement(form.body).scroll(300, 'down');
  await input.replaceText(value);
  await input.tapReturnKey();
  await unsynced(async () => {
    await form.saveChanges.tap();
    await waitFor(toast(texts.saved(name))).toBeVisible().withTimeout(10000);
  });
}

describe('Mobile: sync away from the server', () => {
  const server = useTestServer();
  beforeAll(() => logIn(server()));

  // With the computer off, the phone still changes an item's stock and adds an item: both show at once, the header
  // says they wait, and once the computer is back on and the list is pulled down, the server gets both.
  it(tagged('Mobile: changes made with the server off reach it once it is back', TEST_TAGS.inventory), async () => {
    const list = inventory();
    await step('with the computer off, a new quantity shows on its card', async () => {
      await pauseServer(server());
      await openItem(RESTOCKED.name);
      await editField(RESTOCKED.name, itemForm().quantity, '5');
      await waitFor(list.quantity(RESTOCKED.name)).toBeVisible().whileElement(list.page).scroll(150, 'down');
      await expect(list.quantity(RESTOCKED.name)).toHaveText('5');
    });

    await step('a new item shows too, and the header says both wait', async () => {
      await list.newItem.tap();
      await fillItem(ADDED);
      await unsynced(async () => {
        await itemForm().save.tap();
        await waitFor(toast(texts.created(ADDED.name))).toBeVisible().withTimeout(10000);
      });
      await element(list.page).scrollTo('top');
      await expect(list.quantity(ADDED.name)).toBeVisible();
      await expect(list.quantity(ADDED.name)).toHaveText('3');
      await waitFor(dashboard().syncStatus).toHaveText(offlineWith(2)).withTimeout(10000);
      await expect(list.copy).toExist();
    });

    await step('the server gets both once it is back, and nothing waits', async () => {
      await resumeServer(server());
      await pullToSync();
      await serverItemOnceSynced(server(), RESTOCKED.code, (item) => item.brands[0].quantity === 5);
      const added = await serverItemOnceSynced(server(), ADDED.code);
      assert.equal(added.name, ADDED.name);
      assert.deepEqual(
        added.brands.map(({ partBrand, quantity, unitPriceCents }) => ({ partBrand, quantity, unitPriceCents })),
        [{ partBrand: ADDED.partBrand, quantity: 3, unitPriceCents: 1990 }],
      );
      await waitFor(dashboard().syncStatus).not.toExist().withTimeout(10000);
    });
  });

  // The computer raises an item's minimum stock while the phone shows it; with the computer then off, the phone sets
  // another one. Once back, the phone lists the conflict with both values, the user keeps the phone's, and the server
  // ends with it. The details stay open until the edit, so the phone's own rounds don't fetch the computer's value.
  it(tagged('Mobile: a conflict with the computer is shown, settled and saved', TEST_TAGS.inventory), async () => {
    const list = inventory();
    const settle = conflicts();
    const title = `“${DISPUTED.name}” · ${CONFLICT_MESSAGES[DEFAULT_LOCALE].itemFields.minQuantity}`;

    await step('the phone changes, with the computer off, what the computer changed', async () => {
      await openItem(DISPUTED.name);
      await changeServerItem(server(), DISPUTED.code, { minQuantity: 3 });
      await pauseServer(server());
      await editField(DISPUTED.name, itemForm().minQuantity, '4');
      await waitFor(dashboard().syncStatus).toHaveText(offlineWith(1)).withTimeout(10000);
    });

    await step('once it is back, the conflict shows both values', async () => {
      await resumeServer(server());
      await pullToSync();
      await waitFor(list.settleConflicts).toBeVisible().withTimeout(30000);
      await list.settleConflicts.tap();
      await expect(settle.card(title)).toBeVisible();
      await expect(settle.value('3')).toBeVisible();
      await expect(settle.value('4')).toBeVisible();
    });

    await step("the phone's value is kept, and the server gets it", async () => {
      await settle.keepMine.tap();
      await waitFor(settle.card(title)).not.toExist().withTimeout(10000);
      await serverItemOnceSynced(server(), DISPUTED.code, (item) => item.minQuantity === 4);
      await waitFor(dashboard().syncStatus).not.toExist().withTimeout(10000);
    });
  });
});
