import { device, expect } from 'detox';
import { DASHBOARD_TEXTS } from '@apc/domain/app-texts';
import { engineLabel } from '@apc/domain/catalog';
import { DEFAULT_LOCALE } from '@apc/domain/locale';
import { TEST_TAGS } from '@apc/domain/test-tags';
import { logIn } from './locators/auth';
import { catalog, reach } from './locators/catalog';
import { dashboard } from './locators/dashboard';
import { useTestServer } from './support/server';
import { step } from './support/step';
import { tagged } from './support/tags';

/** The engine the test opens: the Opala Diplomata's 4.1 of 1986, in the Catalog the API's migrations write. */
const ENGINE = engineLabel({ displacementDl: 41, cylinders: 6 }, DEFAULT_LOCALE);

describe('Mobile: Catalog', () => {
  const server = useTestServer();
  beforeEach(() => logIn(server()));

  // From the bottom bar, the Catalog goes down from Chevrolet to the Opala's 1986 4.1 engine sheet, by the model's and
  // the version's chevrons and the generation's and the year's rows. ← goes back to the models, open on that engine,
  // and Android's back to the brands.
  it(tagged('Mobile: the Catalog goes from a brand to an engine sheet and back', TEST_TAGS.catalog, TEST_TAGS.smoke), async () => {
    const bar = dashboard();
    const tab = catalog();
    await step('the bottom bar opens the Catalog', async () => {
      await bar.catalogTab.tap();
      await expect(bar.title(DASHBOARD_TEXTS[DEFAULT_LOCALE].tabs.catalog)).toBeVisible();
    });

    await step('a brand opens its models', async () => {
      await reach(tab.brand('Chevrolet'));
      await tab.brand('Chevrolet').tap();
      await expect(bar.title('Chevrolet')).toBeVisible();
    });

    await step('the tree goes down to the engine sheet, with its path', async () => {
      await reach(tab.open('Opala'));
      await tab.open('Opala').tap();
      await reach(tab.row('G3 1980–1992'));
      await tab.row('G3 1980–1992').tap();
      await reach(tab.open('Diplomata'));
      await tab.open('Diplomata').tap();
      await reach(tab.row('1986'));
      await tab.row('1986').tap();
      await reach(tab.row(ENGINE));
      await tab.row(ENGINE).tap();
      await expect(tab.path('Opala › G3 › Diplomata › 1986')).toBeVisible();
      await expect(tab.sheetTitle('1986 · Chevrolet Opala Diplomata 4.1')).toBeVisible();
      await expect(bar.catalogTab).toBeVisible();
    });

    await step('← goes back to the models, open on that engine', async () => {
      await tab.backToModels.tap();
      await expect(bar.title('Chevrolet')).toBeVisible();
      await reach(tab.row(ENGINE));
    });

    await step("Android's back goes back to the brands", async () => {
      await device.pressBack();
      await expect(bar.title(DASHBOARD_TEXTS[DEFAULT_LOCALE].tabs.catalog)).toBeVisible();
      await expect(tab.search).toBeVisible();
      await expect(tab.backToBrands).not.toExist();
    });
  });
});
