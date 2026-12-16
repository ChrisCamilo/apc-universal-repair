import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_ITEM_FILTERS } from "./itemFilters.ts";
import {
  compareSections,
  fnv1a,
  inventoryView,
  itemSections,
  NO_LOCATION_COLOR,
  NO_LOCATION_KEY,
  sectionColor,
  sectionKey,
  sectionLabel,
  sectionNumber,
  sectionRowTint,
  sectionTint,
  steppedStock,
} from "./itemSections.ts";
import type { ItemBrand } from "./items.ts";
import { testItem } from "./testItems.ts";

const BRAND = { color: "N/A", unitPriceCents: 1000, photos: [] };

/**
 * Builds a brand for a test item.
 * @param code Its code, which also names it.
 * @param location Its location.
 * @param quantity Its quantity.
 * @param partBrand Its part brand.
 * @returns The brand.
 */
function brand(code: string, location: string | null, quantity = 1, partBrand = "Bosch"): ItemBrand {
  return { ...BRAND, id: `00000000-0000-4000-b000-${code.padStart(12, "0")}`, code, location, quantity, partBrand };
}

/**
 * Fills in the list's choices for a test: no filter, stock status, search or sort, unless given.
 * @param given The choices that matter for the test.
 * @returns Every choice itemSections takes.
 */
function choices(given: Partial<Parameters<typeof itemSections>[1]> = {}): Parameters<typeof itemSections>[1] {
  return { filters: EMPTY_ITEM_FILTERS, status: null, search: "", sort: null, ...given };
}

/**
 * Lists each section's name and its rows' codes.
 * @param sections The sections.
 * @returns E.g. ["Seção 02: 3", "Seção 10: 1 2"].
 */
function layout(sections: ReturnType<typeof itemSections>): string[] {
  return sections.map((section) => `${section.name ?? "-"}: ${section.rows.map((row) => row.brand.code).join(" ")}`);
}

// The view's order: numbered sections by number then name, then the unnumbered by name, then no location, so the
// shelves read in the order they stand, whatever order the locations were typed in.
test("Shared: sections come by number, then by name, then no location", () => {
  const stock = [
    testItem({ brands: [brand("1", "Seção 10"), brand("2", "Mezanino")] }),
    testItem({ brands: [brand("3", "Seção 02")] }),
    testItem({ brands: [brand("4", null), brand("5", "Box 2")] }),
    testItem({ brands: [brand("6", "Almoxarifado"), brand("7", "Mezanino 2")] }),
  ];
  assert.deepEqual(layout(itemSections(stock, choices())), [
    "Box 2: 5",
    "Mezanino 2: 7",
    "Seção 02: 3",
    "Seção 10: 1",
    "Almoxarifado: 6",
    "Mezanino: 2",
    "-: 4",
  ]);
});

// The same location typed in other cases, accents or spaces is one section, under its first spelling; "Seção 6" and
// "Seção 06" stay apart, as the spec says, for the user to join by editing them. With no sort, the newest come first.
test("Shared: a location typed differently is one section, a different number of zeros is not", () => {
  const stock = [
    testItem({ brands: [brand("1", "Seção 06")] }),
    testItem({ brands: [brand("2", "  SECAO   06 ")] }),
    testItem({ brands: [brand("3", "seção 06")] }),
    testItem({ brands: [brand("4", "Seção 6")] }),
  ];
  assert.deepEqual(layout(itemSections(stock, choices())), ["Seção 06: 3 2 1", "Seção 6: 4"]);
});

// Empty, spaces only and "Sem local" in any spelling all go to the one section with no location.
test("Shared: an empty location, spaces or Sem local is no location", () => {
  for (const location of [null, "", "   ", "Sem local", "SEM LOCAL", " sem  local "]) {
    assert.equal(sectionKey(location), NO_LOCATION_KEY, String(location));
  }
  assert.equal(sectionKey("Seção 06"), "secao 06");
});

// Each brand is a row of its own section, counted once: an item of two brands in one section counts two items there.
test("Shared: a section counts its brands and their pieces", () => {
  const stock = [
    testItem({ brands: [brand("1", "Seção 01", 3), brand("2", "Seção 01", 0), brand("3", "Seção 02", 4)] }),
    testItem({ brands: [brand("4", "Seção 01", 2)] }),
  ];
  const [first, second] = itemSections(stock, choices());
  assert.deepEqual([first.rows.length, first.pieces, first.total], [3, 5, 3]);
  assert.deepEqual([second.rows.length, second.pieces, second.total], [1, 4, 1]);
});

// A code search shows only the brand of that code, in its own section, not the item's other brands elsewhere; the
// section still knows its whole count, for "1 de 2 itens".
test("Shared: a code search shows the brand of that code, not its siblings", () => {
  const stock = [testItem({ name: "Parachoque", brands: [brand("AB-0603", "Seção 06"), brand("CD-0999", "Seção 09")] }), testItem({ brands: [brand("5", "Seção 06")] })];
  const sections = itemSections(stock, choices({ search: "0603" }));
  assert.deepEqual(layout(sections), ["Seção 06: AB-0603"]);
  assert.equal(sections[0].total, 2);
  assert.deepEqual(layout(itemSections(stock, choices({ search: "parachoque" }))), ["Seção 06: AB-0603", "Seção 09: CD-0999"]);
});

// The part brand, color and location filters take each brand by its own value.
test("Shared: the brand filters take each brand by its own value", () => {
  const stock = [testItem({ brands: [brand("1", "Seção 01", 1, "Bosch"), brand("2", "Seção 02", 1, "Cofap")] })];
  assert.deepEqual(layout(itemSections(stock, choices({ filters: { ...EMPTY_ITEM_FILTERS, partBrand: ["Cofap"] } }))), ["Seção 02: 2"]);
  assert.deepEqual(layout(itemSections(stock, choices({ filters: { ...EMPTY_ITEM_FILTERS, location: ["Seção 01"] } }))), ["Seção 01: 1"]);
});

// Inside a section the rows follow the list's sort, and the stock status chips narrow them as they narrow the list.
test("Shared: a section's rows follow the list's sort and stock status", () => {
  const stock = [
    testItem({ name: "Bomba", brands: [brand("1", "Seção 01", 0)] }),
    testItem({ name: "Amortecedor", brands: [brand("2", "Seção 01", 4)] }),
  ];
  assert.deepEqual(layout(itemSections(stock, choices({ sort: { key: "name", dir: "asc" } }))), ["Seção 01: 2 1"]);
  assert.deepEqual(layout(itemSections(stock, choices({ sort: { key: "name", dir: "desc" } }))), ["Seção 01: 1 2"]);
  assert.deepEqual(layout(itemSections(stock, choices({ status: "out" }))), ["Seção 01: 1"]);
  // Of an item with a brand to check and one without, only the first.
  const belt = testItem({ name: "Correia", brands: [{ ...brand("3", "Seção 01"), check: ["code"] }, brand("4", "Seção 02")] });
  assert.deepEqual(layout(itemSections([...stock, belt], choices({ status: "check" }))), ["Seção 01: 3"]);
});

// The number is the first run of digits; the swatch keeps its zeros, or shows the first letter, or a dash.
test("Shared: a section's number and swatch label come from its name", () => {
  assert.deepEqual(
    ["Seção 06", "Seção 26 (A CONFERIR)", "Box 3 - Nível 2", "Prateleira 2B", "Seção 2.5", "Mezanino"].map(sectionNumber),
    [6, 26, 3, 2, 2, null],
  );
  assert.deepEqual(["Seção 06", "mezanino", null].map(sectionLabel), ["06", "M", "—"]);
});

// The color is the same every time for a section, neighbors get clearly different hues, a name with no number gets
// one from its hash, and no location is gray.
test("Shared: a section's color comes from its number", () => {
  const hue = (name: string) => Number(/hsl\(([\d.]+) /.exec(sectionColor(name))![1]);
  assert.equal(sectionColor("Seção 06"), sectionColor("seção 6"));
  assert.equal(sectionColor("Seção 06"), "hsl(105 58% 38%)");
  for (let number = 1; number < 30; number += 1) {
    const step = Math.abs(hue(`Seção ${number}`) - hue(`Seção ${number + 1}`));
    assert.ok(Math.min(step, 360 - step) > 30, `Seção ${number}`);
  }
  assert.equal(sectionColor("Mezanino"), sectionColor("MEZANINO"));
  assert.equal(hue("Mezanino"), Math.round(((fnv1a("mezanino") % 1000) * 137.508) % 360 * 10) / 10);
  assert.equal(sectionColor(null), NO_LOCATION_COLOR);
});

// The printed card's tint has the swatch's hue, light enough for dark text; no location is a light gray.
test("Shared: a section's tint is a light shade of its color", () => {
  assert.equal(sectionTint("Seção 06"), "hsl(105 58% 93%)");
  assert.equal(sectionTint("Mezanino"), sectionColor("mezanino").replace("38%", "93%"));
  assert.equal(sectionTint(null), "hsl(0 0% 93%)");
});

// FNV-1a's published value for "a", so the hash is the standard one any app can repeat.
test("Shared: the hash is 32-bit FNV-1a", () => {
  assert.equal(fnv1a(""), 0x811c9dc5);
  assert.equal(fnv1a("a"), 0xe40c292c);
});

// The comparison alone, as the cards and the spreadsheet sort the sections they print with it.
test("Shared: sections compare with no location last", () => {
  assert.ok(compareSections({ name: "Zeta", number: null }, { name: null, number: null }) < 0);
  assert.ok(compareSections({ name: "Seção 9", number: 9 }, { name: "Alfa", number: null }) < 0);
});

// A row is tinted by its own quantity: out at 0 even when the item's other brands have stock, low when it has some
// but the item's total is at its minimum.
test("Shared: a row is tinted by its own quantity", () => {
  const item = testItem({ minQuantity: 2, brands: [brand("1", "Seção 01", 0), brand("2", "Seção 02", 2)] });
  assert.equal(sectionRowTint({ item, brand: item.brands[0] }, "pt-BR")?.tone, "danger");
  assert.equal(sectionRowTint({ item, brand: item.brands[1] }, "pt-BR")?.label, "Estoque baixo");
  const plenty = testItem({ minQuantity: 2, brands: [brand("3", "Seção 01", 5)] });
  assert.equal(sectionRowTint({ item: plenty, brand: plenty.brands[0] }, "pt-BR"), undefined);
});

// The taps on their way to the API show at once: each brand moves by its own steps, its item's total with it, and an
// item with no step is the same object, so nothing else changes.
test("Shared: the steps not yet saved are added to their brands and items", () => {
  const stepped = testItem({ brands: [brand("1", "Seção 01", 2), brand("2", "Seção 02", 3)] });
  const still = testItem({ brands: [brand("3", "Seção 01", 4)] });
  const stock = [stepped, still];
  assert.equal(steppedStock(stock, new Map()), stock);
  const [moved, same] = steppedStock(stock, new Map([[stepped.brands[0].id, -2], [stepped.brands[1].id, 1]]));
  assert.deepEqual([moved.brands[0].quantity, moved.brands[1].quantity, moved.quantity], [0, 4, 4]);
  assert.equal(same, still);
  assert.equal(stepped.brands[0].quantity, 2);
});

// A device keeps the view chosen; anything else it holds, or nothing, is the list.
test("Shared: the view kept is read back, the list by default", () => {
  assert.deepEqual(["sections", "list", null, "grid"].map(inventoryView), ["sections", "list", "list", "list"]);
});
