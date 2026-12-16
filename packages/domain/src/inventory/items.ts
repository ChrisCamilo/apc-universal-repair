import { z } from "zod";
import { catalog, DEFAULT_LOCALE, type Locale } from "../platform/locale/locale.ts";
import { PAGE_SIZES, sortRows, type Sort } from "../platform/query/listQuery.ts";
import { ITEM_PHOTO_LIMIT } from "./photos.ts";

// Inventory items as the API sends and receives them, and the rules web, mobile and the API apply alike:
// how text is written (first letter capital, codes uppercase), how a search matches names and part codes,
// how "Ambos" fits both front and rear (or both sides) in the filters, and how the list sorts by a column. An item is
// a part made by one brand or more, which replace each other, that fits one vehicle or more: the item holds what its
// brands share (name, category, the vehicles it fits, position, side, the minimum stock and the vehicle maker's
// original codes) and each brand its own part code,
// color, location, quantity, price and photos. Every code, original or a brand's, finds the item in the search and is
// used once in the stock. The item's quantity is its brands' sum, against its minimum; a column of the list reads the brands as
// one value: the first brand's (the cover's), every brand's when they agree, or the lowest price. A vehicle is a
// vehicle brand with, optionally, one of its models; without one, any model of the brand. "Universal" fits any vehicle
// and stands alone in an item's list. A vehicle may also say its generation, a first and a last year shown with their
// last two digits ("85/90"), the last one left out while it is still made, and its version ("1.6 GLX"); neither is part
// of the item's name or its row, only of its details and filters. An item may also say what its part is made of
// (its material) and carry a short description, up to 30 characters, that tells it apart from a similar part; both
// show in its details, the material also in its row and its phone card, and the description under its photo in the
// photo viewer.

/**
 * The fields a brand of an item can have to check: copied from somewhere and not looked at on the shelf yet. The name and
 * the description are the item's, so they count for every brand of it (see ITEM_CHECK_FIELDS).
 */
export const CHECK_FIELDS = ["name", "partBrand", "code", "color", "quantity", "location", "description"] as const;
/** The fields to check that belong to the item, not to one of its brands. */
export const ITEM_CHECK_FIELDS: readonly CheckField[] = ["name", "description"];
/** The columns the inventory list sorts by, as the list query's `sort` names them. */
export const ITEM_SORT_KEYS = ["name", "category", "partBrand", "vehicle", "position", "side", "color", "material", "location", "price", "quantity"] as const;
/** The value each column sorts by: the vehicle by its first vehicle's brand (then its model), the price in cents. */
const ITEM_SORT_VALUES: Record<ItemSortKey, (item: SortableItem) => string | number> = {
  name: (item) => item.name,
  category: (item) => item.category,
  partBrand: (item) => item.partBrand,
  vehicle: (item) => item.vehicleBrand,
  position: (item) => item.position,
  side: (item) => item.side,
  color: (item) => item.color,
  material: (item) => item.material ?? "",
  location: (item) => item.location ?? "",
  price: (item) => item.unitPriceCents,
  quantity: (item) => item.quantity,
};
/** The most characters an item's short description has. */
export const ITEM_DESCRIPTION_MAX = 30;
/** What ends the generation of a vehicle still made, as "19/atual". */
export const GENERATION_ONGOING = "atual";
/**
 * The status filter values: low stock (at or under the minimum, not zero), out of stock (zero), and the items with any
 * field to check.
 */
export const ITEM_STATUSES = ["low", "out", "check"] as const;
/** The most a unit price can be, in cents: R$ 1.000.000,00. */
export const MAX_PRICE_CENTS = 100_000_000;
/** The most an item's quantity, or its minimum, can be: far above any stock, and well within the database's column. */
export const MAX_QUANTITY = 1_000_000;
/** What a column of the list shows for the brands of an item when they differ, e.g. in color. */
export const MIXED_VALUES = catalog("Várias", "Mixed");
const optionalText = z.string().trim().optional();
/** Full names of the positions, for tooltips and screen readers. */
export const POSITION_NAMES = catalog<Record<(typeof POSITIONS)[number], string>>(
  { "N/A": "Posição não se aplica", D: "Dianteiro", T: "Traseiro", Ambos: "Dianteiro e traseiro" },
  { "N/A": "Position doesn't apply", D: "Front", T: "Rear", Ambos: "Front and rear" },
);
/** Positions an item fits: not applicable, front, rear, or both. */
export const POSITIONS = ["N/A", "D", "T", "Ambos"] as const;
const requiredText = z.string().trim().min(1, "Required.");
/** Full names of the sides, for tooltips and screen readers. */
export const SIDE_NAMES = catalog<Record<(typeof SIDES)[number], string>>(
  { "N/A": "Lado não se aplica", LD: "Lado direito", LE: "Lado esquerdo", Ambos: "Os dois lados" },
  { "N/A": "Side doesn't apply", LD: "Right side", LE: "Left side", Ambos: "Both sides" },
);
/** Sides an item fits: not applicable, right, left, or both. */
export const SIDES = ["N/A", "LD", "LE", "Ambos"] as const;
/** The vehicle brand of the parts that fit any vehicle, alone in an item's vehicles. */
export const UNIVERSAL_BRAND = "Universal";
/** The most characters a vehicle's version has, e.g. "Hatch GLX 1.5". */
export const VEHICLE_VERSION_MAX = 30;
/** The years a vehicle's generation can start and end in, as the catalog's. */
export const VEHICLE_YEARS = { min: 1900, max: 2100 } as const;
const vehicleYear = z.int().min(VEHICLE_YEARS.min).max(VEHICLE_YEARS.max);
/** What each stock status is called on screen and read out. */
export const STOCK_STATUS_LABELS = catalog<Record<(typeof ITEM_STATUSES)[number], string>>(
  { low: "Estoque baixo", out: "Esgotado", check: "A conferir" },
  { low: "Low stock", out: "Out of stock", check: "To check" },
);
/** The stock statuses in short, as a phone's card and quick filters show them: "Baixo · 5". */
export const STOCK_STATUS_SHORT = catalog<Record<(typeof ITEM_STATUSES)[number], string>>(
  { low: "Baixo", out: "Esgotado", check: "A conferir" },
  { low: "Low", out: "Out", check: "To check" },
);
/** What a phone's card shows under the quantity of an item in stock. */
export const QUANTITY_UNIT = catalog("un.", "pcs");
/** What the item cards and the result counter say. */
export const ITEM_MESSAGES = catalog(
  {
    brands: (count: number) => `${count} marcas`,
    summary: (shown: number, total: number, low: number, out: number) =>
      `${shown} de ${total} ${total === 1 ? "item" : "itens"} · ${low} ${low === 1 ? "baixo" : "baixos"} · ${out} ${out === 1 ? "esgotado" : "esgotados"}`,
  },
  {
    brands: (count) => `${count} brands`,
    summary: (shown, total, low, out) => `${shown} of ${total} ${total === 1 ? "item" : "items"} · ${low} low · ${out} out of stock`,
  },
);
// The fields of a brand to check, each once and in CHECK_FIELDS' order, however they are sent.
const checkSchema = z.array(z.enum(CHECK_FIELDS)).transform((fields) => CHECK_FIELDS.filter((field) => fields.includes(field)));
/** A brand of an item as it is sent: on an edit, with the id of the brand it keeps; without one, a new brand. */
export const itemBrandCreateSchema = z.object({
  id: z.uuid().optional(),
  partBrand: requiredText,
  code: requiredText,
  color: optionalText,
  location: optionalText,
  quantity: z.int().min(0).max(MAX_QUANTITY).optional(),
  unitPriceCents: z.int().positive("Must be greater than zero.").max(MAX_PRICE_CENTS),
  /** The fields to check; left out, a kept brand keeps the ones it has and a new one has none. */
  check: checkSchema.optional(),
});
// An item's brands: at least one, each part brand and each part code once, as the search compares codes.
const brandsSchema = z
  .array(itemBrandCreateSchema)
  .min(1, "An item has at least one brand.")
  .superRefine((brands, context) => {
    for (const [field, key] of [
      ["partBrand", optionKey],
      ["code", codeKey],
    ] as const) {
      const seen = new Set<string>();
      brands.forEach((brand, index) => {
        if (seen.has(key(brand[field]))) {
          context.addIssue({ code: "custom", path: [index, field], message: `Repeated in the item's brands.` });
        }
        seen.add(key(brand[field]));
      });
    }
  });
/**
 * A vehicle an item fits as it is sent: a vehicle brand and, optionally, a model of it (any model without one), its
 * generation's first and last year (no last year while it is still made) and its version.
 */
export const itemVehicleCreateSchema = z
  .object({
    vehicleBrand: requiredText,
    vehicleModel: optionalText,
    firstYear: vehicleYear.nullish(),
    lastYear: vehicleYear.nullish(),
    version: z.string().trim().max(VEHICLE_VERSION_MAX).optional(),
  })
  .refine((vehicle) => vehicle.lastYear == null || (vehicle.firstYear != null && vehicle.lastYear >= vehicle.firstYear), {
    path: ["lastYear"],
    message: "The last year comes after the first one.",
  })
  .refine((vehicle) => !vehicle.version?.trim() || (vehicle.firstYear != null && Boolean(vehicle.vehicleModel?.trim())), {
    path: ["version"],
    message: "A version belongs to a generation of the model.",
  });
// An item's vehicles: at least one, each pair once, compared ignoring case and accents, and Universal alone.
const vehiclesSchema = z
  .array(itemVehicleCreateSchema)
  .min(1, "An item fits at least one vehicle.")
  .superRefine((vehicles, context) => {
    const seen = new Set<string>();
    vehicles.forEach((vehicle, index) => {
      const key = vehicleKey(vehicle);
      if (seen.has(key)) {
        context.addIssue({ code: "custom", path: [index], message: "Repeated in the item's vehicles." });
      }
      seen.add(key);
      if (vehicles.length > 1 && optionKey(vehicle.vehicleBrand) === optionKey(UNIVERSAL_BRAND)) {
        context.addIssue({ code: "custom", path: [index, "vehicleBrand"], message: "Universal fits any vehicle and stands alone." });
      }
    });
  });
// An item's original codes: each once, as the search compares codes.
const originalCodesSchema = z.array(requiredText).superRefine((codes, context) => {
  const seen = new Set<string>();
  codes.forEach((code, index) => {
    if (seen.has(codeKey(code))) {
      context.addIssue({ code: "custom", path: [index], message: "Repeated in the item's original codes." });
    }
    seen.add(codeKey(code));
  });
});
// The fields of an item as it is sent, before the check that its original codes aren't its brands' codes too.
const itemFieldsSchema = z.object({
  name: requiredText,
  category: requiredText,
  /** The vehicles the part fits, in order. */
  vehicles: vehiclesSchema,
  position: z.enum(POSITIONS).optional(),
  side: z.enum(SIDES).optional(),
  minQuantity: z.int().min(0).max(MAX_QUANTITY).optional(),
  /** The vehicle maker's original codes (OEM), in order; none when left out. */
  originalCodes: originalCodesSchema.optional(),
  /** What the part is made of, e.g. "Alumínio"; empty or left out for none. */
  material: optionalText,
  /** A short note that tells the part apart, under its photo; empty or left out for none. */
  description: z.string().trim().max(ITEM_DESCRIPTION_MAX).optional(),
  brands: brandsSchema,
});
/**
 * Refuses an original code that is also a code of one of the item's brands, when both are sent.
 * @param item The item as sent.
 * @param context Where the issue goes, on the original code.
 */
function checkCodesApart(item: { originalCodes?: string[]; brands?: { code: string }[] }, context: z.RefinementCtx): void {
  const brandCodes = new Set((item.brands ?? []).map((brand) => codeKey(brand.code)));
  item.originalCodes?.forEach((code, index) => {
    if (brandCodes.has(codeKey(code))) {
      context.addIssue({ code: "custom", path: ["originalCodes", index], message: "Also a code of one of the item's brands." });
    }
  });
}
export const itemCreateSchema = itemFieldsSchema.superRefine(checkCodesApart);
export const itemIdParamsSchema = z.object({ id: z.uuid() });
// A filter given once arrives as a string and given several times as an array; both become a list.
const manyValues = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((value) => (value === undefined ? [] : [value].flat()));
export const itemListQuerySchema = z.object({
  q: z.string().trim().optional(),
  category: manyValues,
  partBrand: manyValues,
  vehicleBrand: manyValues,
  vehicleModel: manyValues,
  position: manyValues,
  side: manyValues,
  color: manyValues,
  location: manyValues,
  /** A vehicle's generation, as generationText writes it ("1985-1990"). */
  generation: manyValues,
  /** A vehicle's version, e.g. "1.6 GLX". */
  version: manyValues,
  status: z.enum(ITEM_STATUSES).optional(),
  /** Page to send, from 1; only with pageSize. */
  page: z.coerce.number().int().min(1).optional(),
  /** Items per page, one of PAGE_SIZES; without it every matching item is sent. */
  pageSize: z.coerce
    .number()
    .refine((size) => (PAGE_SIZES as readonly number[]).includes(size), `Must be one of ${PAGE_SIZES.join(", ")}.`)
    .optional(),
  /** Column to sort by; without it the newest items come first. */
  sort: z.enum(ITEM_SORT_KEYS).optional(),
  /** Direction of the sort, ascending by default. */
  order: z.enum(["asc", "desc"]).optional(),
});
/**
 * A saved photo of an item: its id, and where the API serves the original and the thumbnail, as paths on the API
 * (e.g. "/photos/<id>.jpg"), which the web reaches under /api and the phone under API_URL.
 */
export const itemPhotoSchema = z.object({ id: z.uuid(), url: z.string(), thumbUrl: z.string() });
/** A brand that makes an item's part, with what is its own. */
export const itemBrandSchema = z.object({
  id: z.uuid(),
  partBrand: z.string(),
  code: z.string(),
  color: z.string(),
  location: z.string().nullable(),
  quantity: z.int().min(0),
  unitPriceCents: z.int().positive(),
  /** Photos in order, the first one the cover. */
  photos: z.array(itemPhotoSchema).max(ITEM_PHOTO_LIMIT),
  /** The fields to check, until someone confirms them; left out for none. */
  check: z.array(z.enum(CHECK_FIELDS)).optional(),
});
/**
 * The field POST /items/:id/brands/:brandId/confirm takes off a brand's fields to check; the item's own ones
 * (ITEM_CHECK_FIELDS) are taken off every brand of it.
 */
export const confirmFieldSchema = z.object({ field: z.enum(CHECK_FIELDS) });
export const itemBrandIdParamsSchema = z.object({ id: z.uuid(), brandId: z.uuid() });
/**
 * A change of a brand's quantity by a number of pieces, in (positive) or out (negative), as − and + send it to
 * POST /items/:id/brands/:brandId/quantity: never 0, and never more than the quantity can hold.
 */
export const quantityStepSchema = z.object({
  delta: z
    .int()
    .min(-MAX_QUANTITY)
    .max(MAX_QUANTITY)
    .refine((delta) => delta !== 0, "A quantity changes by at least one piece."),
});
/**
 * A vehicle an item fits: a vehicle brand, and its model, or null for any model of the brand; its generation's first
 * and last year, the last null while it is still made, and its version, each null or left out when not given.
 */
/**
 * A vehicle of an item as the API sends it: its generation's years, its number among the model's generations in the
 * Catalog (1 for the first) and its version's name, all read from the Catalog.
 */
export const itemVehicleSchema = z.object({
  vehicleBrand: z.string(),
  vehicleModel: z.string().nullable(),
  firstYear: z.int().nullish(),
  lastYear: z.int().nullish(),
  generationNumber: z.int().nullish(),
  version: z.string().nullish(),
});
export const itemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  category: z.string(),
  /** The vehicles the part fits, in order. */
  vehicles: z.array(itemVehicleSchema).min(1),
  position: z.enum(POSITIONS),
  side: z.enum(SIDES),
  /** The brands' quantities added up. */
  quantity: z.int().min(0),
  minQuantity: z.int().min(0),
  /** The vehicle maker's original codes (OEM), in order, the same for every brand. */
  originalCodes: z.array(z.string()),
  /** What the part is made of; null or left out for none. */
  material: z.string().nullish(),
  /** A short note that tells the part apart, up to ITEM_DESCRIPTION_MAX characters; null or left out for none. */
  description: z.string().nullish(),
  /** The brands in the order they were added, the first one the item's cover. */
  brands: z.array(itemBrandSchema).min(1),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
/** A list of items, newest first: one page of them when a page size was asked, and how many match in all. */
export const itemListResponseSchema = z.object({ items: z.array(itemSchema), total: z.int().min(0) });
/**
 * An edit: the fields sent change; brands, when sent, is the whole new set (see itemBrandCreateSchema), and so are the
 * original codes.
 */
export const itemUpdateSchema = itemFieldsSchema.partial().superRefine(checkCodesApart);
/** The "doesn't apply" value of position, side and color, the default when nothing is chosen. */
export const NOT_APPLICABLE = "N/A";

/** A field a brand of an item can have to check. */
export type CheckField = (typeof CHECK_FIELDS)[number];
export type Item = z.infer<typeof itemSchema>;
export type ItemBrand = z.infer<typeof itemBrandSchema>;
export type ItemBrandCreate = z.infer<typeof itemBrandCreateSchema>;
export type ItemCreate = z.infer<typeof itemCreateSchema>;
export type ItemListQuery = z.infer<typeof itemListQuerySchema>;
export type ItemListResponse = z.infer<typeof itemListResponseSchema>;
export type ItemPhoto = z.infer<typeof itemPhotoSchema>;
/** A column the inventory list sorts by. */
export type ItemSortKey = (typeof ITEM_SORT_KEYS)[number];
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export type ItemUpdate = z.infer<typeof itemUpdateSchema>;
export type ItemVehicle = z.infer<typeof itemVehicleSchema>;
export type ItemVehicleCreate = z.infer<typeof itemVehicleCreateSchema>;
/** How an item stands against its minimum. */
export type StockStatus = Exclude<ItemStatus, "check">;
/**
 * What sorting an item looks at (see sortableOf): its first vehicle, its material, its brands read as one value each,
 * the first brand's code, part brand, color and location and the lowest price; position and side as any text, as the
 * database keeps them.
 */
export type SortableItem = Pick<Item, "name" | "category" | "quantity"> & { material: string | null } &
  ItemVehicle &
  Pick<ItemBrand, "code" | "partBrand" | "color" | "location" | "unitPriceCents"> & { position: string; side: string };

/**
 * Lists every code of an item, as the search and the stock's uniqueness see them: its brands' codes, in their order,
 * then its original codes.
 * @param item The item.
 * @returns E.g. ["N-1210", "PD/1210", "5U0 698 151"].
 */
export function allCodes(item: { originalCodes: readonly string[]; brands: readonly Pick<ItemBrand, "code">[] }): string[] {
  return [...item.brands.map((brand) => brand.code), ...item.originalCodes];
}

/**
 * Reads a field of an item's brands as one value, for a column of the list: the value every brand has, or "Várias"
 * when they differ.
 * @param item The item.
 * @param field The brands' field, e.g. "color".
 * @param locale The language of "Várias".
 * @returns E.g. "Preto", or null for a location none of them has.
 */
export function brandsValue(
  item: { brands: readonly Pick<ItemBrand, "color" | "location">[] },
  field: "color" | "location",
  locale: Locale,
): string | null {
  const values = new Set(item.brands.map((brand) => brand[field]));
  return values.size === 1 ? [...values][0] : MIXED_VALUES[locale];
}

/**
 * Applies the writing rule to a text value: trimmed, first letter capital, the rest as typed, so acronyms
 * like NGK or XR3 stay intact ("l" becomes "L", "bomba d'água" becomes "Bomba d'água").
 * @param text Text as typed.
 * @returns The text as it is saved.
 */
export function capitalizeFirst(text: string): string {
  const trimmed = text.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Applies the color's writing rule: all uppercase, accents kept, so the same color is never saved twice in different
 * cases ("preto" and "Preto" are "PRETO", "bordô" is "BORDÔ"). It leaves the spaces, for the field as it is typed.
 * @param text A color as typed.
 * @returns The color in uppercase.
 */
export function colorText(text: string): string {
  return text.toLocaleUpperCase("pt-BR");
}

/**
 * Reduces a part code to what a search compares: letters and digits only, uppercase, so "w712" finds
 * "W 712/95".
 * @param code A part code or a search.
 * @returns The code without spaces or separators such as - / .
 */
export function codeKey(code: string): string {
  return code.toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * Finds the option a typed text stands for, ignoring case, accents and extra spaces, so "freios" is saved as
 * "Freios" and the filter lists don't split.
 * @param options The existing options, e.g. the categories.
 * @param text Text as typed.
 * @returns The option's own spelling, or undefined when no option matches.
 */
export function findOption(options: readonly string[], text: string): string | undefined {
  const key = optionKey(text);
  return key ? options.find((option) => optionKey(option) === key) : undefined;
}

/**
 * Writes a price in cents in reais, in a language's way.
 * @param cents Price in cents.
 * @param locale The language; Portuguese unless given.
 * @returns E.g. "R$ 1.234,56", or "R$1,234.56" in English.
 */
export function formatPrice(cents: number, locale: Locale = DEFAULT_LOCALE): string {
  return (cents / 100).toLocaleString(locale, { style: "currency", currency: "BRL" });
}

/**
 * Writes an item's unit price: its one price, or the range from its lowest to its highest brand's.
 * @param item The item.
 * @param locale The language; Portuguese unless given.
 * @returns E.g. "R$ 89,90", or "R$ 80,00 – R$ 120,00".
 */
export function formatPriceRange(item: { brands: readonly Pick<ItemBrand, "unitPriceCents">[] }, locale: Locale = DEFAULT_LOCALE): string {
  const { lowest, highest } = priceRange(item);
  return lowest === highest ? formatPrice(lowest, locale) : `${formatPrice(lowest, locale)} – ${formatPrice(highest, locale)}`;
}

/**
 * Writes a vehicle's generation with its years' last two digits, after its number in the Catalog when it has one, the
 * way the item form, the details and the filters show it.
 * @param vehicle The vehicle's first and last year, and its generation's number.
 * @returns E.g. "G1 - 85/90", "85/90" without a number, "85" for a single year, "19/atual" while it is still made, or ""
 * without a generation.
 */
export function generationLabel(vehicle: Pick<ItemVehicle, "firstYear" | "lastYear"> & { generationNumber?: number | null }): string {
  if (vehicle.firstYear == null) {
    return "";
  }
  if (vehicle.generationNumber) {
    return `G${vehicle.generationNumber} - ${generationLabel({ firstYear: vehicle.firstYear, lastYear: vehicle.lastYear })}`;
  }
  const short = (year: number) => String(year % 100).padStart(2, "0");
  if (vehicle.lastYear === vehicle.firstYear) {
    return short(vehicle.firstYear);
  }
  return `${short(vehicle.firstYear)}/${vehicle.lastYear == null ? GENERATION_ONGOING : short(vehicle.lastYear)}`;
}

/**
 * Writes a vehicle's generation with its full years, as the generation filter sends it and the CSV holds it.
 * @param vehicle The vehicle's first and last year.
 * @returns E.g. "1985-1990", "2019-" while it is still made, or "" without a generation.
 */
export function generationText(vehicle: Pick<ItemVehicle, "firstYear" | "lastYear">): string {
  return vehicle.firstYear == null ? "" : `${vehicle.firstYear}-${vehicle.lastYear ?? ""}`;
}

/**
 * Widens a position or side filter so items marked "Ambos" also match a specific front/rear or side,
 * since they fit both; picking only "Ambos" or "N/A" keeps the exact values.
 * @param values Chosen filter values, e.g. ["D"].
 * @param specific The values "Ambos" covers: ["D", "T"] for position, ["LD", "LE"] for side.
 * @returns The values to match, e.g. ["D", "Ambos"].
 */
export function includeBoth(values: readonly string[], specific: readonly string[]): string[] {
  const widened = values.some((value) => specific.includes(value)) && !values.includes("Ambos");
  return widened ? [...values, "Ambos"] : [...values];
}

/**
 * Writes an item's part codes for its row: the first brand's, and how many more the other brands have.
 * @param item The item.
 * @returns E.g. "W 712/95", or "W 712/95 +2".
 */
export function itemCodes(item: { brands: readonly Pick<ItemBrand, "code">[] }): string {
  const [first, ...others] = item.brands;
  return others.length > 0 ? `${first.code} +${others.length}` : first.code;
}

/**
 * Writes an item's vehicles for its row: the first, and how many more it fits.
 * @param item The item.
 * @returns E.g. "Volkswagen Gol", or "Volkswagen Gol +1".
 */
export function itemVehiclesLabel(item: { vehicles: readonly ItemVehicle[] }): string {
  const [first, ...others] = item.vehicles;
  return others.length > 0 ? `${vehicleLabel(first)} +${others.length}` : vehicleLabel(first);
}

/**
 * Writes every vehicle an item fits, for the row's tooltip and the details.
 * @param item The item.
 * @returns E.g. "Volkswagen Gol G5, Volkswagen Voyage".
 */
export function itemVehiclesText(item: { vehicles: readonly ItemVehicle[] }): string {
  return item.vehicles.map(vehicleLabel).join(", ");
}

/**
 * Writes an item's details in one line, such as an import's preview, leaving out what doesn't apply.
 * @param item Inventory item.
 * @param locale The language.
 * @returns E.g. "Freios · Cobreq · Volkswagen Gol · D · A-2 · R$ 89,90", or "… · Volkswagen Gol +1 · …".
 */
export function itemDetails(
  item: Pick<Item, "category" | "position" | "side"> & {
    vehicles: readonly ItemVehicle[];
    brands: readonly Pick<ItemBrand, "partBrand" | "color" | "location" | "unitPriceCents">[];
  },
  locale: Locale,
): string {
  return [
    item.category,
    partBrandsLabel(item),
    itemVehiclesLabel(item),
    item.position,
    item.side,
    brandsValue(item, "color", locale),
    brandsValue(item, "location", locale),
    formatPriceRange(item, locale),
  ]
    .filter((value) => value && value !== NOT_APPLICABLE)
    .join(" · ");
}

/**
 * Writes an item's details for the phone card under its code: where it fits, what it is made of and its price,
 * leaving out what doesn't apply or isn't given; the material takes the place of the location, as in the desktop
 * table's default columns.
 * @param item Inventory item.
 * @param locale The language of the price.
 * @returns E.g. "Volkswagen Gol · Alumínio · R$ 89,90", or "Volkswagen Gol +1 · R$ 79,90 – R$ 112,90".
 */
export function itemCardDetails(
  item: {
    vehicles: readonly ItemVehicle[];
    material?: string | null;
    brands: readonly Pick<ItemBrand, "unitPriceCents">[];
  },
  locale: Locale,
): string {
  return [itemVehiclesLabel(item), item.material, formatPriceRange(item, locale)]
    .filter((value) => value && value !== NOT_APPLICABLE)
    .join(" · ");
}

/**
 * Writes an item's code for the phone card under its name: the first brand's code, then its part brand, or how many
 * brands make it.
 * @param item Inventory item.
 * @param locale The language.
 * @returns E.g. "JH-1260 · Albarus", or "620 3001 00 · 2 marcas".
 */
export function itemCardCode(item: { brands: readonly Pick<ItemBrand, "code" | "partBrand">[] }, locale: Locale): string {
  const [first] = item.brands;
  return `${first.code} · ${item.brands.length > 1 ? ITEM_MESSAGES[locale].brands(item.brands.length) : first.partBrand}`;
}

/**
 * Tells whether an item matches a search, the same way the API's `q` does: its name ignoring case and
 * accents, or any of its codes, its brands' or its original ones, ignoring spaces and separators.
 * @param item The item's name, its original codes and its brands' part codes.
 * @param search The search as typed; an empty search matches every item.
 * @returns True when the item matches.
 */
export function matchesSearch(
  item: Pick<Item, "name" | "originalCodes"> & { brands: readonly Pick<ItemBrand, "code">[] },
  search: string,
): boolean {
  const byCode = codeKey(search);
  return (
    searchKey(item.name).includes(searchKey(search.trim())) ||
    (byCode !== "" && allCodes(item).some((code) => codeKey(code).includes(byCode)))
  );
}

/**
 * Lists the options a Combobox shows for a typed text: every option while the text is empty or names one of
 * them, otherwise the options that contain it, ignoring case and accents.
 * @param options The existing options.
 * @param text Text as typed.
 * @returns The options to list, in their order.
 */
export function matchingOptions(options: readonly string[], text: string): string[] {
  if (findOption(options, text) !== undefined) {
    return [...options];
  }
  const key = searchKey(text.trim());
  return options.filter((option) => searchKey(option).includes(key));
}

/**
 * Reduces an option's name to what tells options apart: lowercase without accents or extra spaces, so "Freios",
 * " freios " and "FREIOS" are the same category.
 * @param text A name as typed or saved.
 * @returns The name's key, e.g. "bomba d'agua".
 */
export function optionKey(text: string): string {
  return searchKey(text.trim().replace(/\s+/g, " "));
}

/**
 * Writes an item's part brands for its row: the first brand, and how many more make the part.
 * @param item The item.
 * @returns E.g. "Cobreq", or "Cobreq +2".
 */
export function partBrandsLabel(item: { brands: readonly Pick<ItemBrand, "partBrand">[] }): string {
  const [first, ...others] = item.brands;
  return others.length > 0 ? `${first.partBrand} +${others.length}` : first.partBrand;
}

/**
 * Finds an item's lowest and highest unit price among its brands.
 * @param item The item.
 * @returns Both prices in cents, the same for an item with one brand.
 */
export function priceRange(item: { brands: readonly Pick<ItemBrand, "unitPriceCents">[] }): { lowest: number; highest: number } {
  const prices = item.brands.map((brand) => brand.unitPriceCents);
  return { lowest: Math.min(...prices), highest: Math.max(...prices) };
}

/**
 * Counts the items low and out of stock, as the result counter and a phone's quick filters show them.
 * @param items Every item in stock.
 * @returns How many are low and how many are out.
 */
export function stockCounts(items: readonly Pick<Item, "quantity" | "minQuantity">[]): Record<StockStatus, number> {
  const count = (status: StockStatus) => items.filter((item) => stockStatus(item.quantity, item.minQuantity) === status).length;
  return { low: count("low"), out: count("out") };
}

/**
 * Reads a vehicle's generation as typed: two years apart by "/" or "-", or one year alone, each with four digits or
 * its last two (up to next year's are this century's, the others the last one's: "05" is 2005, "85" is 1985), and the
 * last one "atual", or nothing after a "-", while it is still made; a number in the Catalog may come first ("G1 - ").
 * @param text E.g. "85/90", "G1 - 85/90", "1985 - 1990", "1985-1990", "88", "19/atual" or "2019-".
 * @returns The first and last year, with the number when one came first, both years null when the text is empty, or
 * null when it isn't a generation, its years out of VEHICLE_YEARS or the last before the first.
 */
export function readGeneration(text: string): { firstYear: number | null; lastYear: number | null; generationNumber?: number } | null {
  const numbered = /^g\s*(\d+)\s*[-–]\s*(.+)$/i.exec(text.trim());
  if (numbered) {
    const years = readGeneration(numbered[2]);
    return years && years.firstYear !== null ? { ...years, generationNumber: Number(numbered[1]) } : null;
  }
  const typed = text.trim().toLowerCase();
  if (!typed) {
    return { firstYear: null, lastYear: null };
  }
  const parts = /^(\d{2}|\d{4})(?:\s*([/–-])\s*(\d{2}|\d{4}|atual)?)?$/.exec(typed);
  if (!parts || (parts[2] === "/" && !parts[3])) {
    return null;
  }
  const pivot = (new Date().getFullYear() + 1) % 100;
  /** Takes a year of two digits to its century. */
  const full = (year: string) => (year.length === 4 ? Number(year) : Number(year) + (Number(year) <= pivot ? 2000 : 1900));
  const firstYear = full(parts[1]);
  const lastYear = !parts[2] ? firstYear : !parts[3] || parts[3] === GENERATION_ONGOING ? null : full(parts[3]);
  const inRange = (year: number) => year >= VEHICLE_YEARS.min && year <= VEHICLE_YEARS.max;
  const valid = inRange(firstYear) && (lastYear === null || (inRange(lastYear) && lastYear >= firstYear));
  return valid ? { firstYear, lastYear } : null;
}

/**
 * Writes the result counter of the inventory: how many items show of the total, and how many of all items
 * are low and out of stock.
 * @param shown How many items the search and filters leave.
 * @param items Every item in stock.
 * @param locale The language.
 * @returns E.g. "3 de 12 itens · 2 baixos · 1 esgotado".
 */
export function resultSummary(shown: number, items: readonly Pick<Item, "quantity" | "minQuantity">[], locale: Locale): string {
  const { low, out } = stockCounts(items);
  return ITEM_MESSAGES[locale].summary(shown, items.length, low, out);
}

/**
 * Reduces a name to what a search compares: lowercase without accents, so "agua" finds "Bomba d'água".
 * @param text A name or a search.
 * @returns The text in lowercase, accents removed.
 */
export function searchKey(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * Reads what an item sorts by: its first vehicle, its material, its first brand's code, part brand, color and
 * location, and its lowest price.
 * @param item The item.
 * @returns What sortItems looks at.
 */
export function sortableOf(item: Item): SortableItem {
  const [first] = item.brands;
  return {
    name: item.name,
    category: item.category,
    material: item.material ?? null,
    vehicleBrand: item.vehicles[0].vehicleBrand,
    vehicleModel: item.vehicles[0].vehicleModel,
    position: item.position,
    side: item.side,
    quantity: item.quantity,
    code: first.code,
    partBrand: first.partBrand,
    color: first.color,
    location: first.location,
    unitPriceCents: priceRange(item).lowest,
  };
}

/**
 * Sorts items by a column of the inventory list: text in pt-BR order ignoring case and accents, with numbers in
 * place ("A-2" before "A-10"), the price and quantity by value, the vehicle by brand, then model, and the material
 * with the items that have none last, either way. Ties keep the part code order, so the result is the same on every
 * request.
 * @param items Items in any order.
 * @param sort The column and the direction.
 * @returns A new array in the sorted order.
 */
export function sortItems<Sortable extends SortableItem>(items: readonly Sortable[], sort: Sort & { key: ItemSortKey }): Sortable[] {
  const byCode = sortRows(items, (item) => item.code, "asc");
  const byModel = sort.key === "vehicle" ? sortRows(byCode, (item) => item.vehicleModel ?? "", sort.dir) : byCode;
  const sorted = sortRows(byModel, ITEM_SORT_VALUES[sort.key], sort.dir);
  return sort.key === "material" ? [...sorted.filter((item) => item.material), ...sorted.filter((item) => !item.material)] : sorted;
}

/**
 * Tells an item's stock status from its quantity and minimum.
 * @param quantity Units in stock.
 * @param minQuantity Units at or under which stock is low.
 * @returns "out" at zero, "low" at or under the minimum, or null when stock is fine.
 */
export function stockStatus(quantity: number, minQuantity: number): StockStatus | null {
  if (quantity === 0) {
    return "out";
  }
  return quantity <= minQuantity ? "low" : null;
}

/**
 * Tells how a list tints an item's row or card by its stock status, and the status read out with it.
 * @param item The item's quantity and minimum.
 * @param locale The language of the status's name.
 * @returns "danger" when out of stock and "warn" when low, with the status's name; undefined when stock is fine.
 */
export function stockTint(item: { quantity: number; minQuantity: number }, locale: Locale): { tone: "warn" | "danger"; label: string } | undefined {
  const status = stockStatus(item.quantity, item.minQuantity);
  return status ? { tone: status === "out" ? "danger" : "warn", label: STOCK_STATUS_LABELS[locale][status] } : undefined;
}

/**
 * Reduces a vehicle to what tells vehicles apart: its brand, model and version ignoring case, accents and extra
 * spaces, and its generation's years, so an item fits each vehicle once.
 * @param vehicle The vehicle, its model empty or missing for any model.
 * @returns E.g. "volkswagen|gol g5||", or "chevrolet|monza|1985-1990|1.6 glx".
 */
export function vehicleKey(vehicle: {
  vehicleBrand: string;
  vehicleModel?: string | null;
  firstYear?: number | null;
  lastYear?: number | null;
  version?: string | null;
}): string {
  return [optionKey(vehicle.vehicleBrand), optionKey(vehicle.vehicleModel ?? ""), generationText(vehicle), optionKey(vehicle.version ?? "")].join("|");
}

/**
 * Writes a vehicle as people say it: the brand, then the model when it has one.
 * @param vehicle The vehicle.
 * @returns E.g. "Volkswagen Gol G5", or "Volkswagen" for any model of the brand.
 */
export function vehicleLabel(vehicle: Pick<ItemVehicle, "vehicleBrand" | "vehicleModel">): string {
  return [vehicle.vehicleBrand, vehicle.vehicleModel].filter(Boolean).join(" ");
}
