import { device, element, expect, waitFor } from 'detox';
import { DEFAULT_LOCALE } from '@apc/domain/locale';
import { TEST_TAGS } from '@apc/domain/test-tags';
import { PHONE_TEXTS } from '../src/app/phoneTexts';
import { logIn } from './locators/auth';
import { dashboard } from './locators/dashboard';
import { inventory, inventorySections } from './locators/inventory';
import { serverItemOnceSynced } from './support/computer';
import { pauseServer, resumeServer, useTestServer } from './support/server';
import { tagged } from './support/tags';

/** The seeded part whose stock the test steps, from 8, alone in its section. */
const STEPPED = { name: 'Filtro de óleo', code: 'W 712/95', section: 'A-2' };
/** Another seeded part, found by its code. */
const FOUND = { name: 'Vela de ignição', code: 'BKR6E', typed: 'bkr6' };

describe('Mobile: Inventory by section', () => {
  const server = useTestServer();
  beforeAll(() => logIn(server()));

  // A shelf is checked from the phone: the view by section lists the sections, one opens with its parts, and each tap
  // of + and − shows at once and reaches the server; with the computer off a tap waits on the phone, and goes once it
  // is back. Android's back leaves the section, and a code finds its part with its section's name.
  it(tagged('Mobile: the stock is stepped by section, also with the server off', TEST_TAGS.inventory), async () => {
    const list = inventory();
    const view = inventorySections();
    const { sync } = PHONE_TEXTS[DEFAULT_LOCALE];

    await view.sections.tap();
    await waitFor(view.row(STEPPED.section)).toBeVisible().whileElement(list.page).scroll(300, 'down');
    await view.row(STEPPED.section).tap();
    await view.increase(STEPPED).tap();
    await view.increase(STEPPED).tap();
    await view.decrease(STEPPED).tap();
    await expect(list.quantity(STEPPED.name)).toHaveText('9');
    await serverItemOnceSynced(server(), STEPPED.code, (item) => item.brands[0].quantity === 9);

    await pauseServer(server());
    await view.increase(STEPPED).tap();
    await expect(list.quantity(STEPPED.name)).toHaveText('10');
    await waitFor(dashboard().syncStatus).toHaveText(`${sync.offline} · ${sync.changes(1)}`).withTimeout(10000);
    await resumeServer(server());
    await element(list.page).swipe('down', 'slow', 0.6);
    await serverItemOnceSynced(server(), STEPPED.code, (item) => item.brands[0].quantity === 10);

    await device.pressBack();
    await expect(view.back).not.toExist();
    await element(list.page).scrollTo('top');
    await view.search.replaceText(FOUND.typed);
    await expect(list.item(FOUND.name)).toBeVisible();
    await expect(list.item(STEPPED.name)).not.toExist();
  });
});
