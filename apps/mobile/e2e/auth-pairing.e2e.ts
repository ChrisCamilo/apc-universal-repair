import { by, element, expect, waitFor } from 'detox';
import { DASHBOARD_TEXTS } from '@apc/domain/app-texts';
import { PAIRING_REFUSED } from '@apc/domain/auth';
import { DEFAULT_LOCALE } from '@apc/domain/locale';
import { TEST_TAGS } from '@apc/domain/test-tags';
import { connectScreen, pair, typeInvite } from './locators/auth';
import { tour } from './locators/common';
import { dashboard } from './locators/dashboard';
import { pairingInvite } from './support/computer';
import { launchFreshApp } from './support/device';
import { useTestServer } from './support/server';
import { step } from './support/step';
import { tagged } from './support/tags';

describe('Mobile: pairing', () => {
  const server = useTestServer();
  beforeEach(launchFreshApp);

  // A phone with no server pairs over HTTPS by typing in the address, the fingerprint and the entry code the computer
  // shows, trusting that certificate alone, and logs in: the Dashboard opens on the Inventory, with its tutorial.
  it(tagged('Mobile: pairs with the server by typing in its codes, and logs in', TEST_TAGS.auth, TEST_TAGS.smoke), async () => {
    await step('the codes typed in pair the phone, and the Inventory opens with its tutorial', async () => {
      await pair(await pairingInvite(server()));
      await expect(dashboard().title(DASHBOARD_TEXTS[DEFAULT_LOCALE].tabs.inventory)).toBeVisible();
      await expect(tour().skip).toBeVisible();
    });
  });

  // An entry code the computer didn't hand out is refused by the server: the screen says so and stays, its title over
  // the fields, paired to nothing, so the user reads the code again.
  it(tagged('Mobile: an entry code the server refuses is said, and nothing pairs', TEST_TAGS.auth), async () => {
    const invite = await pairingInvite(server());
    await step('the refusal shows on the connect screen, its title over the fields', async () => {
      await typeInvite({ ...invite, entry: invite.entry === 'ABCDEFGH' ? 'HGFEDCBA' : 'ABCDEFGH' });
      await waitFor(element(by.text(PAIRING_REFUSED[DEFAULT_LOCALE]))).toBeVisible().withTimeout(15000);
      await expect(connectScreen().title).toBeVisible();
    });
  });
});
