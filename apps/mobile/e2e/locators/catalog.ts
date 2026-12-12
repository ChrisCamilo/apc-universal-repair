import { by, element, waitFor } from 'detox';
import { CATALOG_TEXTS } from '@apc/domain/catalog';
import { CATALOG_SCREEN_TEXTS } from '@apc/domain/catalog-texts';
import { DEFAULT_LOCALE, type Locale } from '@apc/domain/locale';
import { PHONE_TEXTS } from '../../src/app/phoneTexts';

// The Catalog tab (src/features/catalog/CatalogTab.tsx): its brand lines, a brand's tree of models down to the engines
// (src/components/TreeView/), an engine's sheet, and the ← of the header that goes back up.

/**
 * Finds the Catalog's elements.
 * @param locale The language the screen is in.
 * @returns The scrolling tab, the model search, a brand's line, a tree row by the name Android reads out (its label and
 * years), the chevron that opens a model's or a version's branch, a sheet's path and its title, which its style shows in
 * capitals, and the header's ←.
 */
export function catalog(locale: Locale = DEFAULT_LOCALE) {
  const texts = CATALOG_TEXTS[locale];
  return {
    tab: by.id('catalog.catalog-tab'),
    search: element(by.label(CATALOG_SCREEN_TEXTS[locale].searchModel)),
    brand: (name: string) => element(by.id('catalog.catalog-tab.screen.brands.brand.text.name').and(by.text(name))),
    row: (name: string) => element(by.id('common.tree-view.item.row').and(by.label(name))),
    open: (name: string) => element(by.label(PHONE_TEXTS[locale].components.toggleNode(false, name))),
    path: (path: string) => element(by.id('catalog.catalog-tab.screen.path').and(by.text(path))),
    sheetTitle: (title: string) => element(by.text(title.toLocaleUpperCase(locale))),
    backToModels: element(by.label(texts.backToModels)),
    backToBrands: element(by.label(texts.backToBrands)),
  };
}

/**
 * Scrolls the Catalog's tab down until an element shows.
 * @param target The element.
 */
export async function reach(target: Detox.IndexableNativeElement): Promise<void> {
  await waitFor(target).toBeVisible().whileElement(catalog().tab).scroll(300, 'down');
}
