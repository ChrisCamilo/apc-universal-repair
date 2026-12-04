import { by, device, element, expect } from 'detox';
import { CATALOG_SCREEN_TEXTS } from '@apc/domain/catalog-texts';
import { DASHBOARD_TEXTS } from '@apc/domain/app-texts';
import { DEFAULT_LOCALE } from '@apc/domain/locale';
import { TEST_TAGS } from '@apc/domain/test-tags';
import { TEST_USERS } from '@apc/domain/test-users';
import { logIn } from './locators/auth';
import { dashboard, notifications, userMenu } from './locators/dashboard';
import { useTestServer } from './support/server';
import { tagged } from './support/tags';

const tabs = DASHBOARD_TEXTS[DEFAULT_LOCALE].tabs;

describe('Mobile: bottom bar', () => {
  const server = useTestServer();
  beforeEach(() => logIn(server()));

  // The bottom bar takes the user to each tab, the header naming it, and opens Alertas and Conta over them: the
  // notifications, with the low-stock alert of the server's items, and the user menu, with the user logged in.
  it(tagged('Mobile: the bottom bar opens each tab, Alertas and Conta', TEST_TAGS.dashboard), async () => {
    const bar = dashboard();
    await expect(bar.title(tabs.inventory)).toBeVisible();
    await bar.catalogTab.tap();
    await expect(bar.title(tabs.catalog)).toBeVisible();
    await bar.inventoryTab.tap();
    await expect(bar.title(tabs.inventory)).toBeVisible();
    await bar.alerts.tap();
    await expect(notifications().screen).toBeVisible();
    await notifications().close.tap();
    await bar.account.tap();
    await expect(userMenu().sheet).toBeVisible();
    await expect(userMenu().user(TEST_USERS[0].username)).toBeVisible();
  });

  // Choosing English in Conta turns the whole app to English at once: the menu, then, once Android's back closes it,
  // the bottom bar and the tab it opens, as the screens read their texts from the same catalogs.
  it(tagged('Mobile: in English: the user menu, the bottom bar and its tabs', TEST_TAGS.dashboard), async () => {
    await dashboard().account.tap();
    await userMenu().language('en-US').tap();
    await expect(userMenu('en-US').sheet).toBeVisible();
    await device.pressBack();
    const bar = dashboard('en-US');
    await expect(bar.title(DASHBOARD_TEXTS['en-US'].tabs.inventory)).toBeVisible();
    await bar.catalogTab.tap();
    await expect(bar.title(DASHBOARD_TEXTS['en-US'].tabs.catalog)).toBeVisible();
    await expect(element(by.label(CATALOG_SCREEN_TEXTS['en-US'].searchModel))).toBeVisible();
  });
});
