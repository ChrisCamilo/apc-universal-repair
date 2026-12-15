import { by, element, waitFor } from 'detox';
import { COMMON_TEXTS } from '@apc/domain/app-texts';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { BRAND_FIELD_LABELS, ITEM_FIELD_LABELS, VEHICLE_FIELD_LABELS } from '@apc/domain/item-form';
import { STOCK_STATUS_SHORT } from '@apc/domain/items';
import { DEFAULT_LOCALE, type Locale } from '@apc/domain/locale';
import { PHONE_TEXTS } from '../../src/app/phoneTexts';
import { button, field } from './common';

// The Inventory tab (src/features/inventory/InventoryTab.tsx), its cards, and the item's form and details
// (src/features/inventory/item/ItemFormDialog.tsx); and the view by section (src/features/inventory/browse/SectionView.tsx).

/** A stock status, as a card and the quick filters show it. */
type Status = keyof (typeof STOCK_STATUS_SHORT)[Locale];

/**
 * Finds the Inventory's elements.
 * @param locale The language the screen is in.
 * @returns The scrolling page, the round +, the copy's notice and its "Resolver conflitos", a text such as the counter,
 * a card's name, a card's quantity or status, and a quick status filter with its count.
 */
export function inventory(locale: Locale = DEFAULT_LOCALE) {
  const card = (name: string) => by.id('common.data-table.table.row').withDescendant(by.text(name));
  return {
    page: by.id('inventory.inventory-tab.scroll'),
    newItem: element(by.label(INVENTORY_SCREEN_TEXTS[locale].newItem)),
    copy: element(by.id('inventory.inventory-tab.copy')),
    settleConflicts: button(PHONE_TEXTS[locale].inventory.settleConflicts, locale),
    text: (text: string) => element(by.text(text)),
    item: (name: string) => element(by.id('inventory.inventory-tab.name').and(by.text(name))),
    quantity: (name: string) => element(by.id('inventory.inventory-tab.quantity.value').withAncestor(card(name))),
    status: (name: string, status: Status) =>
      element(by.id('inventory.inventory-tab.quantity.tag').and(by.text(STOCK_STATUS_SHORT[locale][status].toLocaleUpperCase(locale))).withAncestor(card(name))),
    statusFilter: (status: Status, count: number) => element(by.label(`${STOCK_STATUS_SHORT[locale][status]} · ${count}`)),
  };
}

/** A part of the view by section, as its − and + name it. */
type Part = { name: string; code: string };

/**
 * Finds the Inventory's view by section.
 * @param locale The language the screen is in.
 * @returns "Por seção", the search, a section's row, the open section's ←, and a part's − and +.
 */
export function inventorySections(locale: Locale = DEFAULT_LOCALE) {
  const texts = INVENTORY_SCREEN_TEXTS[locale];
  return {
    sections: element(by.label(texts.sections.sections)),
    search: element(by.label(texts.search)),
    row: (name: string) => element(by.id('inventory.section-view.list.row').withDescendant(by.text(name.toLocaleUpperCase(locale)))),
    back: element(by.label(texts.sections.back)),
    decrease: ({ name, code }: Part) => element(by.label(texts.sections.decrease(`${name} ${code}`))),
    increase: ({ name, code }: Part) => element(by.label(texts.sections.increase(`${name} ${code}`))),
  };
}

/**
 * Finds the item's form and details, open over the Inventory.
 * @param locale The language the screen is in.
 * @returns The scrolling body, the fields, the open list and its options, the vehicle's draft, and the actions.
 */
export function itemForm(locale: Locale = DEFAULT_LOCALE) {
  const texts = INVENTORY_SCREEN_TEXTS[locale].form;
  return {
    body: by.id('common.dialog.body'),
    name: field(ITEM_FIELD_LABELS[locale].name),
    category: field(ITEM_FIELD_LABELS[locale].category),
    minQuantity: field(ITEM_FIELD_LABELS[locale].minQuantity),
    list: by.id('common.combobox.list'),
    option: (name: string) => element(by.id('common.combobox.list.option.text').and(by.text(name))),
    addVehicle: button(texts.addVehicle, locale),
    vehicleBrand: field(VEHICLE_FIELD_LABELS[locale].vehicleBrand),
    keepVehicle: button(COMMON_TEXTS[locale].add, locale),
    partBrand: field(BRAND_FIELD_LABELS[locale].partBrand),
    code: field(BRAND_FIELD_LABELS[locale].code),
    quantity: field(BRAND_FIELD_LABELS[locale].quantity),
    price: field(BRAND_FIELD_LABELS[locale].price),
    save: button(texts.saveItem, locale),
    saveChanges: button(texts.saveChanges, locale),
    edit: button(COMMON_TEXTS[locale].edit, locale),
  };
}

/** A new item as the form fills it in: names from the server's lists, and its one brand. */
export type ItemFill = { name: string; category: string; vehicleBrand: string; partBrand: string; code: string; quantity: string; price: string };

/**
 * Fills in the open form for a new item, scrolling down to each field. A list opens under its field, and is scrolled
 * down to the option to pick.
 * @param item What to fill in.
 * @param locale The language the screen is in.
 */
export async function fillItem(item: ItemFill, locale: Locale = DEFAULT_LOCALE): Promise<void> {
  const form = itemForm(locale);
  const reach = (target: Detox.IndexableNativeElement) => waitFor(target).toBeVisible().whileElement(form.body).scroll(300, 'down');
  const pick = async (list: Detox.IndexableNativeElement, name: string) => {
    await list.tap();
    await waitFor(form.option(name)).toBeVisible().whileElement(form.list).scroll(150, 'down');
    await form.option(name).tap();
  };
  await form.name.typeText(item.name);
  await pick(form.category, item.category);
  await reach(form.addVehicle);
  await form.addVehicle.tap();
  await pick(form.vehicleBrand, item.vehicleBrand);
  await form.keepVehicle.tap();
  await reach(form.partBrand);
  await pick(form.partBrand, item.partBrand);
  await reach(form.code);
  await form.code.typeText(item.code);
  await reach(form.price);
  await form.quantity.typeText(item.quantity);
  await form.price.typeText(item.price);
  // The keyboard's ✓ closes it, which covers the form's actions.
  await form.price.tapReturnKey();
}
