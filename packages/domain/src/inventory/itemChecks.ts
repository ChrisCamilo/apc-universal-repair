import { catalog, type Locale } from "../platform/locale/locale.ts";
import { INVENTORY_SCREEN_TEXTS } from "./inventoryTexts.ts";
import { CHECK_FIELDS, ITEM_CHECK_FIELDS, ITEM_STATUSES, stockCounts, type CheckField, type Item, type ItemBrand, type ItemStatus } from "./items.ts";

// The fields of an item still to check on the shelf, as the web, the desktop and the phone share them. Each brand of an
// item holds its own list; the name and the description are the item's, so a mark of theirs on any brand counts for the
// whole item, and confirming one takes it off every brand. The screens show a field to check in the danger color, with
// "Conferir" beside it, until someone confirms it there or changes it in the form (see editedForm), and the printed
// cards show a "?" after it (see cardCell).

/** What each field to check is called, in short. */
const CHECK_LABELS = catalog<Record<CheckField, string>>(
  { name: "Nome", partBrand: "Marca", code: "Código", color: "Cor", quantity: "Quantidade", location: "Local", description: "Descrição" },
  { name: "Name", partBrand: "Brand", code: "Code", color: "Color", quantity: "Quantity", location: "Location", description: "Description" },
);

/**
 * Finds the brand that holds the mark of one of the item's own fields to check, for confirming it.
 * @param item The item.
 * @param field The field, marked on one of its brands at least.
 * @returns The first such brand's id.
 */
export function checkHolder(item: Item, field: CheckField): string {
  return item.brands.find((brand) => brand.check?.includes(field))!.id;
}

/**
 * Names a field to check, in short.
 * @param field The field.
 * @param locale The language.
 * @returns E.g. "Código".
 */
export function checkLabel(field: CheckField, locale: Locale): string {
  return CHECK_LABELS[locale][field];
}

/**
 * Names the fields to check in one line, for a row or a card: a brand's, with its item's own, or the whole item's.
 * @param fields The fields, from itemChecks or rowChecks.
 * @param locale The language.
 * @returns E.g. "código, cor"; empty for none.
 */
export function checkNames(fields: readonly CheckField[], locale: Locale): string {
  return fields.map((field) => checkLabel(field, locale).toLocaleLowerCase(locale)).join(", ");
}

/**
 * Confirms a field to check, as POST /items/:id/brands/:brandId/confirm does: takes it off the brand's list, or off
 * every brand's when the field is the item's own.
 * @param item The item.
 * @param brandId The brand.
 * @param field The field confirmed.
 * @returns The item without the mark, its other brands and fields as they were.
 */
export function confirmedItem<Confirmed extends { brands: { id?: string; check?: CheckField[] }[] }>(item: Confirmed, brandId: string, field: CheckField): Confirmed {
  const everyBrand = ITEM_CHECK_FIELDS.includes(field);
  return {
    ...item,
    brands: item.brands.map((brand) =>
      brand.check && (everyBrand || brand.id === brandId) ? { ...brand, check: brand.check.filter((held) => held !== field) } : brand,
    ),
  };
}

/**
 * Lists the fields to check of an item, those of any of its brands.
 * @param item The item.
 * @returns The fields, each once, in CHECK_FIELDS' order.
 */
export function itemChecks(item: { brands: readonly Pick<ItemBrand, "check">[] }): CheckField[] {
  return CHECK_FIELDS.filter((field) => item.brands.some((brand) => brand.check?.includes(field)));
}

/**
 * Lists the fields to check of one brand's row: the brand's, and its item's own ones, whichever brand holds them.
 * @param row The item and the brand.
 * @returns The fields, in CHECK_FIELDS' order.
 */
export function rowChecks({ item, brand }: { item: { brands: readonly Pick<ItemBrand, "check">[] }; brand: Pick<ItemBrand, "check"> }): CheckField[] {
  const own = itemChecks(item).filter((field) => ITEM_CHECK_FIELDS.includes(field));
  return CHECK_FIELDS.filter((field) => own.includes(field) || brand.check?.includes(field));
}

/**
 * Lists the stock statuses the list's chips offer, each with how many items it finds: low and out of stock always, and
 * the items to check only while there are any, or while that chip is on.
 * @param items Every item in stock.
 * @param chosen The chip on, or null.
 * @returns The statuses, in order.
 */
export function statusFilters(items: readonly Item[], chosen: ItemStatus | null): { value: ItemStatus; count: number }[] {
  const counts = { ...stockCounts(items), check: items.filter((item) => itemChecks(item).length > 0).length };
  return ITEM_STATUSES.filter((value) => value !== "check" || counts.check > 0 || chosen === "check").map((value) => ({ value, count: counts[value] }));
}

/**
 * Says what of a row or a card is still to check: the line under its title, and whether the title and the code it shows
 * are part of it.
 * @param fields The row's fields to check, from itemChecks or rowChecks.
 * @param title The field its title shows: the name, or a brand's row's part brand.
 * @param locale The language.
 * @returns E.g. { note: "Conferir: código, cor", title: false, code: true }; undefined for none.
 */
export function titleCheck(fields: readonly CheckField[], title: CheckField, locale: Locale): { note: string; title: boolean; code: boolean } | undefined {
  return fields.length === 0
    ? undefined
    : { note: INVENTORY_SCREEN_TEXTS[locale].checks.fields(checkNames(fields, locale)), title: fields.includes(title), code: fields.includes("code") };
}
