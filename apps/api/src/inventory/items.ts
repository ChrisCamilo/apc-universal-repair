import {
  capitalizeFirst,
  CHECK_FIELDS,
  codeKey,
  colorText,
  includeBoth,
  NOT_APPLICABLE,
  searchKey,
  type CheckField,
  type Item,
  type ItemBrand,
  type ItemBrandCreate,
  type ItemCreate,
  type ItemListQuery,
  type ItemUpdate,
  type ItemVehicleCreate,
  type SortableItem,
} from "@apc/domain/items";
import { splitVehicleModel } from "@apc/domain/item-filters";
import type { Position, Prisma, Side } from "../generated/prisma/client.js";
import { photoOf } from "./photos.js";
import { catalogLinks } from "./catalogLinks.js";
import { listIds } from "./listIds.js";
import type { ActiveSession } from "../auth/sessions.js";

// Translates between the items API and the database: the writing rule and search keys applied on create and
// update, the filters of the list, and the row sent back with its vehicles, its original codes and its brands and
// their photos.
// The search finds an item by its name or any of its codes, its brands' or its original ones. Its material and short
// description are free text, null when not given. The API speaks names and
// the inventory's own position and side values ("D", "LE"); the database keeps references to the lists' entries (see
// listIds) and enums, so the item comes back with the names its entries have. An item's vehicles and brands keep the
// order they were sent in, by their position; the filters by vehicle match any of an item's vehicles; the item's quantity is their sum (see syncQuantity), so the list filters by stock
// on the item.

/** The order of an item's brands: by their position, the cover's first. */
export const BRAND_ORDER = [{ position: "asc" }, { id: "asc" }] satisfies Prisma.ItemBrandOrderByWithRelationInput[];
/** The order of an item's vehicles: by their position, the first one the row shows. */
export const VEHICLE_ORDER = [{ position: "asc" }, { id: "asc" }] satisfies Prisma.ItemVehicleOrderByWithRelationInput[];
/** The names of a vehicle's brand and model, all sorting reads of it. */
const VEHICLE_NAMES = { vehicleBrand: { select: { name: true } }, vehicleModel: { select: { name: true } } } satisfies Prisma.ItemVehicleSelect;
/**
 * What an item's vehicle is read with: its names, its catalog generation's years with its model's generations in order
 * (to number it), and its catalog version's name.
 */
const VEHICLE_SELECT = {
  ...VEHICLE_NAMES,
  generation: {
    select: {
      id: true,
      firstYear: true,
      lastYear: true,
      model: { select: { generations: { orderBy: [{ position: "asc" }, { id: "asc" }], select: { id: true } } } },
    },
  },
  version: { select: { name: true } },
} satisfies Prisma.ItemVehicleSelect;
/** What every item query includes: the names of its list entries, and its brands with their photos, in order. */
export const ITEM_INCLUDE = {
  category: { select: { name: true } },
  vehicles: { orderBy: VEHICLE_ORDER, select: VEHICLE_SELECT },
  originalCodes: { orderBy: { position: "asc" }, select: { code: true } },
  brands: { orderBy: BRAND_ORDER, include: { partBrand: { select: { name: true } }, photos: { orderBy: { position: "asc" } } } },
} satisfies Prisma.ItemInclude;
/** The database's position for each position the API speaks. */
export const POSITION_VALUES: Record<Item["position"], Position> = { "N/A": "NA", D: "FRONT", T: "REAR", Ambos: "BOTH" };
/** The database's side for each side the API speaks. */
export const SIDE_VALUES: Record<Item["side"], Side> = { "N/A": "NA", LD: "RIGHT", LE: "LEFT", Ambos: "BOTH" };
/** What sortItems looks at, read for every matching item before a sorted page is loaded. */
export const SORT_SELECT = {
  id: true,
  name: true,
  category: { select: { name: true } },
  vehicles: { orderBy: VEHICLE_ORDER, take: 1, select: VEHICLE_NAMES },
  position: true,
  side: true,
  quantity: true,
  material: true,
  brands: {
    orderBy: BRAND_ORDER,
    select: { code: true, partBrand: { select: { name: true } }, color: true, location: true, unitPriceCents: true },
  },
} satisfies Prisma.ItemSelect;

/** An item row with what ITEM_INCLUDE reads. */
type ItemRow = Prisma.ItemGetPayload<{ include: typeof ITEM_INCLUDE }>;
/** The references of an item to its list entries, as listIds finds them; its vehicles' are rows of their own. */
export type ListIds = { categoryId: string };

/**
 * Builds the row of a brand of an item: the code uppercase with its search key, the part brand referenced, and the
 * color uppercase (see colorText), N/A when empty. The fields to check are left out when none are sent, so a brand kept
 * keeps the ones it has and a new one has none.
 * @param input A brand as sent.
 * @param partBrandId Its part brand's entry, from listIds.
 * @param position Its place among the item's brands, from 0.
 * @returns Data for prisma.itemBrand.create or update, without the item.
 */
export function brandData(input: ItemBrandCreate, partBrandId: string, position: number) {
  const code = input.code.trim().toUpperCase();
  return {
    partBrandId,
    position,
    code,
    codeKey: codeKey(code),
    color: input.color?.trim() ? colorText(input.color.trim()) : NOT_APPLICABLE,
    location: textOrNull(input.location),
    quantity: input.quantity ?? 0,
    unitPriceCents: input.unitPriceCents,
    ...(input.check && { checkFields: input.check.join(",") }),
  };
}

/**
 * Builds the row of a new item, without its brands: text values start with a capital, the search key is filled in,
 * the list entries are referenced, position and side default to N/A, and a blank material or description is null.
 * @param input Validated create body.
 * @param ids The item's list entries, from listIds.
 * @returns Data for prisma.item.create, its quantity the brands' sum.
 */
export function createData(input: ItemCreate, ids: ListIds): Prisma.ItemUncheckedCreateInput {
  const name = capitalizeFirst(input.name);
  return {
    name,
    nameKey: searchKey(name),
    ...ids,
    position: POSITION_VALUES[input.position ?? NOT_APPLICABLE],
    side: SIDE_VALUES[input.side ?? NOT_APPLICABLE],
    quantity: input.brands.reduce((sum, brand) => sum + (brand.quantity ?? 0), 0),
    minQuantity: input.minQuantity ?? 0,
    material: textOrNull(input.material),
    description: textOrNull(input.description),
  };
}

/**
 * Builds the list filter: the search matches the name, any brand's part code or any original code, every other
 * filter matches any of its values (with "Ambos" fitting a specific position or side, a vehicle brand, a vehicle
 * model with its brand, a generation ("1985-1990", "2019-" while still made) or a version, matching an item when any
 * of its vehicles has it, and a part brand, color or location when any of its brands has it), and the status compares
 * the brands' quantity with the item's own minimum, or finds the items with a brand that has any field to check.
 * @param query Validated list query.
 * @param minQuantity Reference to the minQuantity column, for comparing two columns of the same row.
 * @returns The where clause for prisma.item.findMany.
 */
export function itemWhere(query: ItemListQuery, minQuantity: Prisma.FieldRef<"Item", "Int">): Prisma.ItemWhereInput {
  const and: Prisma.ItemWhereInput[] = [];
  if (query.q) {
    const byCode = codeKey(query.q);
    and.push({
      OR: [
        { nameKey: { contains: searchKey(query.q) } },
        ...(byCode
          ? [{ brands: { some: { codeKey: { contains: byCode } } } }, { originalCodes: { some: { codeKey: { contains: byCode } } } }]
          : []),
      ],
    });
  }
  if (query.category.length > 0) {
    and.push({ category: { name: { in: query.category } } });
  }
  if (query.vehicleBrand.length > 0) {
    and.push({ vehicles: { some: { vehicleBrand: { name: { in: query.vehicleBrand } } } } });
  }
  if (query.partBrand.length > 0) {
    and.push({ brands: { some: { partBrand: { name: { in: query.partBrand } } } } });
  }
  /** Turns position or side values into the database's, leaving out unknown ones, which match nothing. */
  const valuesOf = <Value>(values: string[], map: Record<string, Value>) => values.flatMap((value) => map[value] ?? []);
  if (query.position.length > 0) {
    and.push({ position: { in: valuesOf(includeBoth(query.position, ["D", "T"]), POSITION_VALUES) } });
  }
  if (query.side.length > 0) {
    and.push({ side: { in: valuesOf(includeBoth(query.side, ["LD", "LE"]), SIDE_VALUES) } });
  }
  for (const field of ["color", "location"] as const) {
    if (query[field].length > 0) {
      and.push({ brands: { some: { [field]: { in: query[field] } } } });
    }
  }
  const models = query.vehicleModel.flatMap((value) => splitVehicleModel(value) ?? []);
  if (models.length > 0) {
    and.push({
      vehicles: { some: { OR: models.map((pair) => ({ vehicleBrand: { name: pair.vehicleBrand }, vehicleModel: { name: pair.vehicleModel } })) } },
    });
  }
  const generations = query.generation.flatMap((value) => {
    const [first, last] = value.split("-");
    return /^\d+$/.test(first) ? [{ generation: { firstYear: Number(first), lastYear: last ? Number(last) : null } }] : [];
  });
  if (query.generation.length > 0) {
    and.push({ vehicles: { some: { OR: generations.length > 0 ? generations : [{ id: { in: [] } }] } } });
  }
  if (query.version.length > 0) {
    and.push({ vehicles: { some: { version: { name: { in: query.version } } } } });
  }
  if (query.status === "out") {
    and.push({ quantity: 0 });
  } else if (query.status === "low") {
    and.push({ quantity: { gt: 0 } }, { quantity: { lte: minQuantity } });
  } else if (query.status === "check") {
    and.push({ brands: { some: { checkFields: { not: "" } } } });
  }
  return { AND: and };
}

/**
 * Reads a brand's fields to check from its column.
 * @param column The column, e.g. "code,color".
 * @returns The fields, or undefined for none, as the API and the change feed leave them out.
 */
export function checksOf(column: string): CheckField[] | undefined {
  return column ? CHECK_FIELDS.filter((field) => column.split(",").includes(field)) : undefined;
}

/**
 * Finds the position or side the API speaks for one the database keeps.
 * @param values POSITION_VALUES or SIDE_VALUES.
 * @param value The database's value.
 * @returns The API's value, e.g. "D" for FRONT.
 */
export function labelOf<Label extends string, Value extends string>(values: Record<Label, Value>, value: Value): Label {
  return (Object.keys(values) as Label[]).find((label) => values[label] === value)!;
}

/**
 * Builds the rows of an item's original codes: each uppercase with its search key, at its place in the list.
 * @param codes The codes as sent.
 * @returns Data for prisma.itemOriginalCode.create, without the item.
 */
export function originalCodesData(codes: readonly string[]) {
  return codes.map((typed, position) => {
    const code = typed.trim().toUpperCase();
    return { code, codeKey: codeKey(code), position };
  });
}

/**
 * Adds up an item's brands' quantities into the item's, after its brands changed, in the same transaction.
 * @param tx Database client, in the transaction that changed the brands.
 * @param itemId The item.
 */
export async function syncQuantity(tx: Prisma.TransactionClient, itemId: string): Promise<void> {
  const { _sum } = await tx.itemBrand.aggregate({ where: { itemId }, _sum: { quantity: true } });
  await tx.item.update({ where: { id: itemId }, data: { quantity: _sum.quantity ?? 0 } });
}

/**
 * Reduces an optional text to what is saved: the written text, or null when empty.
 * @param value Text as received, possibly missing or blank.
 * @returns The text with a capital first letter, or null.
 */
function textOrNull(value: string | undefined): string | null {
  return value?.trim() ? capitalizeFirst(value) : null;
}

/**
 * Builds the rows of an item's vehicles, each at its place in the list, linked to its generation and version in the
 * Catalog, adding the vehicle brands and models the lists don't hold (see listIds) and what the Catalog lacks (see
 * catalogLinks).
 * @param tx Database client, in the transaction that saves the item.
 * @param vehicles The vehicles as sent.
 * @returns Data for prisma.itemVehicle.create, without the item.
 */
export async function vehiclesData(tx: Prisma.TransactionClient, vehicles: readonly ItemVehicleCreate[]) {
  const rows = [];
  for (const [position, vehicle] of vehicles.entries()) {
    const ids = await listIds(tx, { vehicle });
    const vehicleBrandId = ids.vehicleBrandId!;
    const vehicleModelId = ids.vehicleModelId ?? null;
    rows.push({ position, vehicleBrandId, vehicleModelId, ...(await catalogLinks(tx, { vehicleBrandId, vehicleModelId }, vehicle)) });
  }
  return rows;
}

/**
 * Turns a database row into the item the API sends, without the search keys, with its list entries' names, its
 * vehicles in order, its position and side as the API speaks them, its original codes in order, and its brands with their photos in order, at
 * paths signed for the caller.
 * @param row Item row, read with ITEM_INCLUDE.
 * @param session The caller's session.
 * @returns The item as described by itemSchema.
 */
export function toItem(row: ItemRow, session: ActiveSession): Item {
  const values = toItemValues(row);
  return { ...values, brands: values.brands.map((brand, index) => ({ ...brand, photos: row.brands[index].photos.map((photo) => photoOf(photo, session)) })) };
}

/**
 * Turns a database row into the item the API sends, as toItem does, without its brands' photos, as a phone's operation
 * compares it with what the phone saw (see @apc/domain/sync-conflicts).
 * @param row Item row, read with ITEM_INCLUDE.
 * @returns The item, its brands without photos.
 */
export function toItemValues(row: ItemRow): Omit<Item, "brands"> & { brands: Omit<ItemBrand, "photos">[] } {
  return {
    id: row.id,
    name: row.name,
    category: row.category.name,
    vehicles: row.vehicles.map(({ vehicleBrand, vehicleModel, generation, version }) => ({
      vehicleBrand: vehicleBrand.name,
      vehicleModel: vehicleModel?.name ?? null,
      firstYear: generation?.firstYear ?? null,
      lastYear: generation?.lastYear ?? null,
      generationNumber: generation ? generation.model.generations.findIndex((each) => each.id === generation.id) + 1 : null,
      version: version?.name ?? null,
    })),
    position: labelOf(POSITION_VALUES, row.position),
    side: labelOf(SIDE_VALUES, row.side),
    quantity: row.quantity,
    minQuantity: row.minQuantity,
    originalCodes: row.originalCodes.map((original) => original.code),
    material: row.material,
    description: row.description,
    brands: row.brands.map((brand) => ({
      id: brand.id,
      partBrand: brand.partBrand.name,
      code: brand.code,
      color: brand.color,
      location: brand.location,
      quantity: brand.quantity,
      unitPriceCents: brand.unitPriceCents,
      ...(brand.checkFields && { check: checksOf(brand.checkFields) }),
    })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Turns a row read with SORT_SELECT into what sortItems looks at, as sortableOf reads an item: the first vehicle, the
 * material, the first brand's code, part brand, color and location, and the lowest price.
 * @param row The row.
 * @returns The item's id and what it sorts by, with names and the position and side as the API speaks them.
 */
export function toSortable(row: Prisma.ItemGetPayload<{ select: typeof SORT_SELECT }>): SortableItem & { id: string } {
  const [first] = row.brands;
  const [vehicle] = row.vehicles;
  return {
    id: row.id,
    name: row.name,
    category: row.category.name,
    material: row.material,
    vehicleBrand: vehicle.vehicleBrand.name,
    vehicleModel: vehicle.vehicleModel?.name ?? null,
    position: labelOf(POSITION_VALUES, row.position),
    side: labelOf(SIDE_VALUES, row.side),
    quantity: row.quantity,
    code: first.code,
    partBrand: first.partBrand.name,
    color: first.color,
    location: first.location,
    unitPriceCents: Math.min(...row.brands.map((brand) => brand.unitPriceCents)),
  };
}

/**
 * Builds the changes of an edit to the item's own fields with the same rules as createData, for the fields that came
 * in; its brands change apart (see the items routes).
 * @param input Validated update body.
 * @param ids The list entries that changed, from listIds.
 * @returns Data for prisma.item.update.
 */
export function updateData(input: ItemUpdate, ids: Partial<ListIds>): Prisma.ItemUncheckedUpdateInput {
  const data: Prisma.ItemUncheckedUpdateInput = { ...ids };
  if (input.name !== undefined) {
    data.name = capitalizeFirst(input.name);
    data.nameKey = searchKey(data.name);
  }
  if (input.position !== undefined) {
    data.position = POSITION_VALUES[input.position];
  }
  if (input.side !== undefined) {
    data.side = SIDE_VALUES[input.side];
  }
  if (input.minQuantity !== undefined) {
    data.minQuantity = input.minQuantity;
  }
  // An empty material or description clears it.
  for (const field of ["material", "description"] as const) {
    if (input[field] !== undefined) {
      data[field] = textOrNull(input[field]);
    }
  }
  return data;
}
