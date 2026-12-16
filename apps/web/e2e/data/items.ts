import type { Item } from "@apc/domain/items";
import { testItem, type FlatItem } from "@apc/domain/test-items";

/**
 * Fills in an item with the fields a test doesn't look at: testItem's, a new random id and a price of R$ 1,00.
 * @param fields The fields that matter for the test, its code and name at least.
 * @returns A complete item.
 */
export function item(fields: FlatItem & Required<Pick<FlatItem, "code" | "name">>): Item {
  return testItem({ id: crypto.randomUUID(), unitPriceCents: 100, ...fields });
}

// The API answers GET /items with these items, newest first, so the list is the same on every run without a database.
export const ITEMS: Item[] = [
  item({ code: "W 712/95", name: "Filtro de óleo", category: "Motor", partBrand: "Mann", vehicleBrand: "Volkswagen", vehicleModel: "Gol", quantity: 8, minQuantity: 2, unitPriceCents: 3990, location: "A-2" }),
  item({ code: "BP-1020", name: "Pastilha de freio", category: "Freios", partBrand: "Cobreq", vehicleBrand: "Chevrolet", vehicleModel: null, position: "D", quantity: 2, minQuantity: 3, unitPriceCents: 123456, location: "B-10" }),
  item({ code: "BA-77", name: "Bomba d'água", category: "Arrefecimento", partBrand: "Urba", vehicleBrand: "Fiat", vehicleModel: "Uno", quantity: 0, minQuantity: 1, unitPriceCents: 13240, location: "C-1" }),
  item({ code: "AM-501", name: "Amortecedor", category: "Suspensão", partBrand: "Cofap", vehicleBrand: "Ford", vehicleModel: "Escort", position: "T", side: "LE", color: "PRETO", quantity: 4, minQuantity: 1, unitPriceCents: 24900, location: "A-10" }),
];
// The fields to check's: the test stock, the oil filter with its code and location to check and the water pump with its
// quantity.
export const CHECK_ITEMS: Item[] = [
  { ...ITEMS[0], brands: [{ ...ITEMS[0].brands[0], check: ["code", "location"] }] },
  ITEMS[1],
  { ...ITEMS[2], brands: [{ ...ITEMS[2].brands[0], check: ["quantity"] }] },
  ITEMS[3],
];
// The stock by section's: the test stock, a belt of two brands kept in two sections, the second with one piece left,
// and spark plugs with no location.
// By section, C-1 (1) comes first, then A-2 (2), A-10 and B-10 (10, by name), then the one with no location.
export const SECTION_ITEMS: Item[] = [
  ...ITEMS,
  testItem({
    id: crypto.randomUUID(),
    name: "Correia dentada",
    brands: [
      { id: crypto.randomUUID(), partBrand: "Gates", code: "CT-488", color: "N/A", location: "A-2", quantity: 7, unitPriceCents: 100, photos: [] },
      { id: crypto.randomUUID(), partBrand: "Dayco", code: "94488", color: "N/A", location: "C-1", quantity: 1, unitPriceCents: 100, photos: [] },
    ],
  }),
  item({ code: "BPR6ES", name: "Vela de ignição", partBrand: "NGK", quantity: 12, minQuantity: 4, location: null }),
];
