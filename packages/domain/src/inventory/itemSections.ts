import { compareNames, type Locale } from "../platform/locale/locale.ts";
import type { FilterValues, Sort } from "../platform/query/listQuery.ts";
import { rowChecks } from "./itemChecks.ts";
import { INVENTORY_SCREEN_TEXTS } from "./inventoryTexts.ts";
import { EMPTY_ITEM_FILTERS, listItems } from "./itemFilters.ts";
import { matchesSearch, optionKey, STOCK_STATUS_LABELS, type Item, type ItemBrand, type ItemSortKey, type ItemStatus } from "./items.ts";

// The Inventory by section (docs/specs/inventory-by-section.md), as web, mobile and the printed cards share it. A
// section is the brands of the items that share a location: no table holds it, so it shows while some brand has the
// location and leaves with the last one. Two locations are one section when they are the same ignoring case, accents
// and extra spaces (optionKey), shown under the first spelling found in stock. A brand with no location, only spaces,
// or one typed as "Sem local" is in the section with no location. A section's number is the first run of digits in
// its name ("Seção 06" is 6); the sections with one come first, by it and then by name, then those without one, by
// name, then the one with no location. Its color is computed, never stored: the number times the golden angle gives
// the hue, so neighbors differ; a name with no number takes its number from a hash of its key; the section with no
// location is gray. In the view each brand is checked on its own: the item's filters take or leave all its brands,
// the part brand, color and location filters each brand by its own value, and the search a brand whose item's name or
// original codes match, or its own code. A brand row's quantity steps with − and +: the steps still on their way to the
// API show at once, added to the stock as it was last loaded (steppedStock).

/** The golden angle, in degrees: the hue moves this much from one section number to the next. */
export const GOLDEN_ANGLE = 137.508;
/** Where a device keeps the Inventory's view, "list" or "sections". */
export const INVENTORY_VIEW_KEY = "apc.inventory.view";
/** The Inventory's two views: the list, by default, and the stock by section. */
export const INVENTORY_VIEWS = ["list", "sections"] as const;
/** The color of the section with no location: a neutral gray, not a hue. */
export const NO_LOCATION_COLOR = "#6B7280";
/** The section with no location's key. */
export const NO_LOCATION_KEY = "";
/** The key of a location typed as the section with no location's name, which joins that section. */
export const NO_LOCATION_NAME = "sem local";
/** The tint of the section with no location on its printed card: a light neutral gray. */
export const NO_LOCATION_TINT = "hsl(0 0% 93%)";
/** The swatch and the bar's lightness, in percent: white text, large and bold, reads on it. */
export const SECTION_LIGHTNESS = 38;
/** How a section's row writes its item's position: D, T, D/T for both, a dash when it doesn't apply. */
export const SECTION_POSITIONS: Record<Item["position"], string> = { "N/A": "—", D: "D", T: "T", Ambos: "D/T" };
/** The swatch and the bar's saturation, in percent. */
export const SECTION_SATURATION = 58;
/** The color of a swatch's number, white in every style and mode: large and bold, it reads at 3:1 on every hue. */
export const SECTION_TEXT_COLOR = "#FFFFFF";
/** The printed card's tint's lightness, in percent: dark text reads on it, at the swatch's hue and saturation. */
export const SECTION_TINT_LIGHTNESS = 93;

/** One of the Inventory's views. */
export type InventoryView = (typeof INVENTORY_VIEWS)[number];
/** A section's row: one brand of an item, with the item it belongs to. */
export type SectionRow = { item: Item; brand: ItemBrand };
/** A section of the stock, with the rows on screen and what the whole section holds. */
export type ItemSection = {
  /** What tells sections apart; NO_LOCATION_KEY for the brands with no location. */
  key: string;
  /** The location as first spelled in stock, trimmed; null for the brands with no location. */
  name: string | null;
  /** The first run of digits in the name, e.g. 6 for "Seção 06"; null when it has none. */
  number: number | null;
  /** What its swatch shows: the digits as typed ("06"), the name's first letter, or a dash with no location. */
  label: string;
  /** Its color, e.g. "hsl(105.1 58% 38%)". */
  color: string;
  /** The rows the search and the filters let through, in the list's order. */
  rows: SectionRow[];
  /** The pieces of those rows: their quantities added up. */
  pieces: number;
  /** How many rows the whole section has, whatever the search and the filters. */
  total: number;
};

/**
 * Tells whether a brand is among the rows the view shows: its item matches the search by name or original codes, or
 * the brand by its own code, the part brand, color and location filters take it by its own values, and with the items to
 * check chosen it has a field to check.
 * @param item The item, already let through by the list's query.
 * @param brand One of its brands.
 * @param filters The filters chosen.
 * @param search The search typed.
 * @param status The stock status chosen, if any.
 * @returns True when the brand shows.
 */
export function brandShows(item: Item, brand: ItemBrand, filters: FilterValues, search: string, status: ItemStatus | null = null): boolean {
  /** Whether a filter is off, or chose this value. */
  const takes = (chosen: readonly string[] | undefined, value: string | null) => !chosen?.length || (value !== null && chosen.includes(value));
  return (
    (!search.trim() || matchesSearch({ name: item.name, originalCodes: item.originalCodes, brands: [brand] }, search)) &&
    takes(filters.partBrand, brand.partBrand) &&
    takes(filters.color, brand.color) &&
    takes(filters.location, brand.location) &&
    (status !== "check" || rowChecks({ item, brand }).length > 0)
  );
}

/**
 * Compares two sections in section order: those with a number by it, then by name; then those without one, by name;
 * the one with no location last.
 * @param a A section.
 * @param b Another section.
 * @returns Below zero when a comes first, above when b does.
 */
export function compareSections(a: Pick<ItemSection, "name" | "number">, b: Pick<ItemSection, "name" | "number">): number {
  /** Where a section's group comes: with a number, without one, then no location. */
  const group = (section: Pick<ItemSection, "name" | "number">) => (section.name === null ? 2 : section.number === null ? 1 : 0);
  return group(a) - group(b) || (a.number ?? 0) - (b.number ?? 0) || compareNames(a.name ?? "", b.name ?? "");
}

/**
 * Hashes a text with 32-bit FNV-1a, for the number of a section whose name has none.
 * @param text The section's key.
 * @returns A whole number from 0 to 2³² − 1.
 */
export function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/**
 * Reads what a device keeps as the Inventory's view.
 * @param stored What INVENTORY_VIEW_KEY holds, or null.
 * @returns The view kept, or the list when none or an unknown one is.
 */
export function inventoryView(stored: string | null): InventoryView {
  return INVENTORY_VIEWS.find((view) => view === stored) ?? "list";
}

/**
 * Lays out the stock by section: the brands the view shows, grouped by their location, in section order, each section
 * with its rows, its pieces and how many rows it has in all. The items are those the list would show for the filters,
 * the stock status and the search, every one at once, in the list's sort; a section with no row on screen is left out.
 * @param stock Every item in stock.
 * @param list The list's filters, stock status, search and sort.
 * @returns The sections, in order.
 */
export function itemSections(
  stock: readonly Item[],
  list: { filters: FilterValues; status: ItemStatus | null; search: string; sort: Sort | null },
): ItemSection[] {
  const { filters, search } = list;
  const { items: shown } = listItems(stock, {
    ...EMPTY_ITEM_FILTERS,
    ...filters,
    status: list.status ?? undefined,
    q: search.trim() || undefined,
    sort: list.sort?.key as ItemSortKey | undefined,
    order: list.sort?.dir,
  });
  const names = new Map<string, string>();
  const totals = new Map<string, number>();
  for (const brand of stock.flatMap((item) => item.brands)) {
    const key = sectionKey(brand.location);
    if (key !== NO_LOCATION_KEY && !names.has(key)) {
      names.set(key, brand.location!.trim().replace(/\s+/g, " "));
    }
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }
  const grouped = new Map<string, SectionRow[]>();
  for (const item of shown) {
    for (const brand of item.brands.filter((each) => brandShows(item, each, filters, search, list.status))) {
      const key = sectionKey(brand.location);
      grouped.set(key, [...(grouped.get(key) ?? []), { item, brand }]);
    }
  }
  return [...grouped]
    .map(([key, rows]): ItemSection => {
      const name = key === NO_LOCATION_KEY ? null : (names.get(key) ?? rows[0].brand.location!.trim());
      return {
        key,
        name,
        number: name === null ? null : sectionNumber(name),
        label: sectionLabel(name),
        color: sectionColor(name),
        rows,
        pieces: rows.reduce((sum, row) => sum + row.brand.quantity, 0),
        total: Math.max(totals.get(key) ?? 0, rows.length),
      };
    })
    .sort(compareSections);
}

/**
 * Gives a section its color: the hue its number gives, turned by the golden angle, at the swatch's saturation and
 * lightness; a name with no number takes its number from the hash of its key, modulo 1000; no location is gray.
 * @param name The section's name, or null for the brands with no location.
 * @returns A CSS color, e.g. "hsl(105.1 58% 38%)" for "Seção 06".
 */
export function sectionColor(name: string | null): string {
  return name === null ? NO_LOCATION_COLOR : `hsl(${sectionHue(name)} ${SECTION_SATURATION}% ${SECTION_LIGHTNESS}%)`;
}

/**
 * Works out a section's hue: its number turned by the golden angle, or its key's hash, modulo 1000, with no number.
 * @param name The section's name.
 * @returns The hue in degrees, to one decimal.
 */
function sectionHue(name: string): number {
  const number = sectionNumber(name) ?? fnv1a(optionKey(name)) % 1000;
  return Math.round(((number * GOLDEN_ANGLE) % 360) * 10) / 10;
}

/**
 * Tells which section a location is in: its key, ignoring case, accents and extra spaces; an empty location, only
 * spaces, or one typed as "Sem local" is in the section with no location.
 * @param location A brand's location, or null.
 * @returns The section's key, NO_LOCATION_KEY for no location.
 */
export function sectionKey(location: string | null): string {
  const key = optionKey(location ?? "");
  return key === NO_LOCATION_NAME ? NO_LOCATION_KEY : key;
}

/**
 * Writes what a section's swatch shows: its number's digits as the name writes them, the name's first letter in
 * uppercase when it has none, or a dash for the brands with no location.
 * @param name The section's name, or null for no location.
 * @returns E.g. "06" for "Seção 06", "M" for "Mezanino", "—" for no location.
 */
export function sectionLabel(name: string | null): string {
  if (name === null) {
    return "—";
  }
  return /[0-9]+/.exec(name)?.[0] ?? [...name][0].toLocaleUpperCase("pt-BR");
}

/**
 * Writes a section's name: the location as first spelled, or "Sem local" in the language.
 * @param section The section.
 * @param locale The language.
 * @returns E.g. "Seção 06".
 */
export function sectionName(section: Pick<ItemSection, "name">, locale: Locale): string {
  return section.name ?? INVENTORY_SCREEN_TEXTS[locale].sections.noLocation;
}

/**
 * Reads a section's number: the first run of the digits 0 to 9 in its name, without its leading zeros.
 * @param name The section's name.
 * @returns E.g. 6 for "Seção 06", 26 for "Seção 26 (A CONFERIR)", 3 for "Box 3 - Nível 2"; null for "Mezanino".
 */
export function sectionNumber(name: string): number | null {
  const digits = /[0-9]+/.exec(name);
  return digits ? Number(digits[0]) : null;
}

/**
 * Tells how a section's row is tinted, by its own quantity: danger when it has none, warn when it has some but its
 * item's total is at or below the item's minimum, as the list tints an item.
 * @param row The row.
 * @param locale The language of the status read out with it.
 * @returns The tone and the status's name, or undefined when the stock is fine.
 */
export function sectionRowTint(row: SectionRow, locale: Locale): { tone: "warn" | "danger"; label: string } | undefined {
  if (row.brand.quantity === 0) {
    return { tone: "danger", label: STOCK_STATUS_LABELS[locale].out };
  }
  return row.item.quantity <= row.item.minQuantity ? { tone: "warn", label: STOCK_STATUS_LABELS[locale].low } : undefined;
}

/**
 * Gives the light tint of a section's color, behind its name on its printed card.
 * @param name The section's name, or null for the brands with no location.
 * @returns A CSS color, e.g. "hsl(105 58% 93%)" for "Seção 06".
 */
export function sectionTint(name: string | null): string {
  return name === null ? NO_LOCATION_TINT : `hsl(${sectionHue(name)} ${SECTION_SATURATION}% ${SECTION_TINT_LIGHTNESS}%)`;
}

/**
 * Adds to the stock the steps of − and + still on their way to the API, so each tap shows at once on its row, its
 * item's total, the section's counts and the summary. An item with no step is kept as it is.
 * @param stock The items, as last loaded or as the API last answered a step.
 * @param steps How many pieces each brand moved, by the brand's id, not yet answered.
 * @returns The stock with the steps added.
 */
export function steppedStock(stock: readonly Item[], steps: ReadonlyMap<string, number>): readonly Item[] {
  if (steps.size === 0) {
    return stock;
  }
  return stock.map((item) => {
    if (!item.brands.some((brand) => steps.has(brand.id))) {
      return item;
    }
    const brands = item.brands.map((brand) => ({ ...brand, quantity: brand.quantity + (steps.get(brand.id) ?? 0) }));
    return { ...item, brands, quantity: brands.reduce((sum, brand) => sum + brand.quantity, 0) };
  });
}
