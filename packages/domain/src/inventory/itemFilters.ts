import { catalog, compareNames, DEFAULT_LOCALE, perLocale, type Locale } from "../platform/locale/locale.ts";
import { sortOptions, type FilterValues, type Sort, type SortColumn } from "../platform/query/listQuery.ts";
import {
  ITEM_LIST_FIELDS,
  type ItemListKind,
  type ItemLists,
  type ListEntry,
  type ListEntryChange,
  type VehicleModel,
} from "./lists.ts";
import { itemChecks } from "./itemChecks.ts";
import { distinct, POSITION_CHOICES, SIDE_CHOICES } from "./itemForm.ts";
import {
  generationLabel,
  generationText,
  includeBoth,
  matchesSearch,
  NOT_APPLICABLE,
  optionKey,
  POSITION_NAMES,
  SIDE_NAMES,
  sortableOf,
  sortItems,
  stockStatus,
  type Item,
  type ItemListQuery,
  type ItemListResponse,
  type ItemSortKey,
  type ItemStatus,
} from "./items.ts";

// The inventory filters shared by web and mobile: the filters of the Filtros menu and the options each one offers,
// taken from the items in stock, and the list query that sends them, with the stock status, to the API. The
// vehicle model keeps its brand in the value, since two brands may share a model name; with vehicle brands chosen,
// it offers only their models, and the generations and versions only those of the chosen models (or brands). A
// generation is sent with its full years ("1985-1990") and listed with their last two digits ("85/90"). The vehicle
// filters open one after the other: the model is off, with nothing to offer, until a brand is chosen, the generation
// until a model is, and the version until a generation is. An entry of the item lists also leads to the filters that show the items using it, and
// the filters follow an entry renamed or merged, so they keep showing its items. itemMatchesQuery reads a list query
// on an item in memory with the rules the API's query applies in the database (itemWhere), for the web app's demo,
// which has no server, and for a phone's filter sheet, which counts the items its filters would show before they are
// applied. The sheet chooses the position and the side as segments, one at a time, and lists the list's sorts. The
// desktop table's columns after the name can each be hidden, a choice each device keeps (see hiddenColumns); Local
// starts hidden, the material in its place.

/** Every filter of the Filtros menu, none chosen. */
export const EMPTY_ITEM_FILTERS: ItemFilters = {
  category: [],
  partBrand: [],
  vehicleBrand: [],
  vehicleModel: [],
  generation: [],
  version: [],
  position: [],
  side: [],
  color: [],
  location: [],
};
/**
 * What the vehicle filters say while the one before them has nothing chosen: the model waits for a brand, the
 * generation for a model, and the version for a generation.
 */
export const VEHICLE_FILTER_WAITING = catalog(
  { vehicleModel: "Escolha a marca do veículo", generation: "Escolha o modelo do veículo", version: "Escolha a geração" },
  { vehicleModel: "Choose the vehicle brand", generation: "Choose the vehicle model", version: "Choose the generation" },
);
/** What the filters and the sorts are called: each filter, "Todas" and "Todos" for no choice, and each column. */
export const FILTER_LABELS = catalog(
  {
    category: "Categoria",
    partBrand: "Marca da peça",
    vehicleBrand: "Marca do veículo",
    vehicleModel: "Modelo do veículo",
    generation: "Geração",
    version: "Versão do veículo",
    positionSide: "Posição · Lado",
    position: "Posição",
    side: "Lado",
    color: "Cor",
    location: "Local",
    allFeminine: "Todas",
    allMasculine: "Todos",
    unsorted: "Ordem de cadastro",
    columns: {
      name: "Item",
      category: "Categoria",
      partBrand: "Marca",
      vehicle: "Veículo",
      position: "Posição",
      side: "Lado",
      color: "Cor",
      material: "Material",
      location: "Local",
      price: "Valor unitário",
      quantity: "Quantidade",
    } satisfies Record<ItemSortKey, string>,
  },
  {
    category: "Category",
    partBrand: "Part brand",
    vehicleBrand: "Vehicle brand",
    vehicleModel: "Vehicle model",
    generation: "Generation",
    version: "Vehicle version",
    positionSide: "Position · Side",
    position: "Position",
    side: "Side",
    color: "Color",
    location: "Location",
    allFeminine: "All",
    allMasculine: "All",
    unsorted: "Order added",
    columns: {
      name: "Item",
      category: "Category",
      partBrand: "Brand",
      vehicle: "Vehicle",
      position: "Position",
      side: "Side",
      color: "Color",
      material: "Material",
      location: "Location",
      price: "Unit price",
      quantity: "Quantity",
    },
  },
);
/** The position chips: front, rear and not applicable; "Ambos" items match front and rear. */
export const POSITION_FILTERS = perLocale((locale) =>
  (["D", "T", NOT_APPLICABLE] as const).map((value) => ({ value, label: value, title: POSITION_NAMES[locale][value] })),
);
/** The side chips: right, left and not applicable; "Ambos" items match either side. */
export const SIDE_FILTERS = perLocale((locale) =>
  (["LD", "LE", NOT_APPLICABLE] as const).map((value) => ({ value, label: value, title: SIDE_NAMES[locale][value] })),
);
/**
 * The position as a phone's filter sheet chooses it, one at a time: every position (""), front, rear or both; front
 * and rear also match "Ambos" items, as the chips do.
 */
export const POSITION_SEGMENTS = perLocale((locale) => [{ value: "", label: FILTER_LABELS[locale].allFeminine }, ...POSITION_CHOICES[locale].slice(1)]);
/** The side as a phone's filter sheet chooses it, one at a time: every side (""), left, right or both. */
export const SIDE_SEGMENTS = perLocale((locale) => [{ value: "", label: FILTER_LABELS[locale].allMasculine }, ...SIDE_CHOICES[locale].slice(1)]);
/** The columns the inventory list sorts by, in the desktop table's order, with the names its sort lists them by. */
const ITEM_SORT_COLUMNS = perLocale((locale): (SortColumn & { key: ItemSortKey })[] => {
  const columns = FILTER_LABELS[locale].columns;
  return [
    { key: "name", label: columns.name },
    { key: "category", label: columns.category },
    { key: "partBrand", label: columns.partBrand },
    { key: "vehicle", label: columns.vehicle },
    { key: "position", label: columns.position },
    { key: "side", label: columns.side },
    { key: "color", label: columns.color },
    { key: "material", label: columns.material },
    { key: "location", label: columns.location },
    { key: "price", label: columns.price, numeric: true },
    { key: "quantity", label: columns.quantity, numeric: true },
  ];
});
/** The inventory's sorts, as a phone lists them: "Ordem de cadastro", then each column both ways. */
export const ITEM_SORT_OPTIONS = perLocale((locale) => sortOptions(ITEM_SORT_COLUMNS[locale], FILTER_LABELS[locale].unsorted, locale));
/** The desktop table's columns after the item's name, which the "Colunas" menu shows and hides, in their order. */
export const ITEM_TABLE_COLUMNS = perLocale((locale) => ITEM_SORT_COLUMNS[locale].slice(1));
/** The columns the table hides until they are turned on: the location, whose place the material takes. */
export const ITEM_HIDDEN_COLUMNS_DEFAULT: readonly ItemSortKey[] = ["location"];
/**
 * Where a device keeps the columns it hides, as a JSON list of their keys: the hidden ones rather than the shown, so a
 * column added later shows from the start.
 */
export const ITEM_HIDDEN_COLUMNS_KEY = "apc.inventory.hiddenColumns";
// Between the brand and the model in a vehicle model filter value; no brand or model name holds it.
const VEHICLE_MODEL_SEPARATOR = "|";

/** A chip of a chip group: its value, its label and the full name in its tooltip. */
type ChipOption = { value: string; label: string; title: string };
/** What each filter of the Filtros menu offers, from the items in stock. */
export type ItemFilterOptions = {
  categories: string[];
  partBrands: string[];
  vehicleBrands: string[];
  vehicleModels: { value: string; label: string }[];
  generations: { value: string; label: string }[];
  versions: string[];
  colors: string[];
  locations: string[];
};

/**
 * A row of the Filtros menu: a multiple-choice list, or chip groups sharing the row, each with the segments a phone's
 * sheet shows in place of its chips.
 */
export type ItemFilterRow =
  | { key: keyof ItemFilters; label: string; allLabel: string; options: { value: string; label: string }[]; disabled?: boolean }
  | { label: string; groups: { key: keyof ItemFilters; label: string; options: ChipOption[]; segments: { value: string; label: string }[] }[] };
/** The values chosen in each filter of the Filtros menu. */
export type ItemFilters = Record<
  "category" | "partBrand" | "vehicleBrand" | "vehicleModel" | "generation" | "version" | "position" | "side" | "color" | "location",
  string[]
>;
/**
 * Sets the filters that show the items using an entry of the item lists, e.g. the category "Motor"; a vehicle model
 * goes with its brand, in its own filter too, since the model's filter needs a brand chosen.
 * @param kind The entry's list.
 * @param entry The entry.
 * @param lists The four lists, for a vehicle model's brand.
 * @returns Every filter off but the entry's.
 */
export function entryFilters(kind: ItemListKind, entry: ListEntry | VehicleModel, lists: ItemLists): ItemFilters {
  const brand = "vehicleBrandId" in entry ? lists.vehicleBrands.find((held) => held.id === entry.vehicleBrandId) : undefined;
  const value = brand ? vehicleModelValue(brand.name, entry.name) : entry.name;
  return { ...EMPTY_ITEM_FILTERS, ...(brand && { vehicleBrand: [brand.name] }), [ITEM_LIST_FIELDS[kind]]: [value] };
}

/**
 * Makes the filters follow an entry renamed, or merged into another: a value naming it, ignoring case, accents and
 * extra spaces, names its new name, and a vehicle brand's models go with it; a value that then repeats is kept once.
 * @param filters The filters chosen.
 * @param change The entry's list and its names before and after (a vehicle model's within its brand).
 * @returns The filters with the new name.
 */
export function followEntryChange(filters: FilterValues, change: ListEntryChange): FilterValues {
  const { kind, from, to, vehicleBrand } = change;
  const same = (a: string, b: string) => optionKey(a) === optionKey(b);
  /** Swaps a vehicle model value's brand, or its model, when it names the entry. */
  const model = (value: string) => {
    const split = splitVehicleModel(value);
    if (split && kind === "vehicleBrands" && same(split.vehicleBrand, from)) {
      return vehicleModelValue(to, split.vehicleModel);
    }
    const ofEntry = split && kind === "vehicleModels" && same(split.vehicleBrand, vehicleBrand ?? "") && same(split.vehicleModel, from);
    return ofEntry ? vehicleModelValue(split.vehicleBrand, to) : value;
  };
  const field = ITEM_LIST_FIELDS[kind];
  const named = (filters[field] ?? []).map((value) => (kind !== "vehicleModels" && same(value, from) ? to : value));
  return { ...filters, [field]: [...new Set(named)], vehicleModel: [...new Set((filters.vehicleModel ?? []).map(model))] };
}

/**
 * Reads the columns a device hides from what it keeps under ITEM_HIDDEN_COLUMNS_KEY.
 * @param stored What the device keeps, or null when it keeps nothing.
 * @returns The keys of the table's columns it hides, ITEM_HIDDEN_COLUMNS_DEFAULT when it keeps nothing that reads.
 */
export function hiddenColumns(stored: string | null): ItemSortKey[] {
  try {
    const keys: unknown = JSON.parse(stored ?? "null");
    if (Array.isArray(keys)) {
      return ITEM_TABLE_COLUMNS[DEFAULT_LOCALE].map((column) => column.key).filter((key) => keys.includes(key));
    }
  } catch {
    // Not JSON: as if nothing were kept.
  }
  return [...ITEM_HIDDEN_COLUMNS_DEFAULT];
}

/**
 * Lists what each filter offers: the categories, brands and locations in stock (of every brand of each item), the
 * colors in use with N/A first, the vehicle brands of every vehicle of each item, and their models as "Opala 4.1 ·
 * Chevrolet", only of the chosen vehicle brands when there are any; then the generations, oldest first, of those
 * vehicles, only of the chosen models when there are any, and their versions, only of the chosen generations too.
 * @param items Every item in stock.
 * @param vehicleBrands Vehicle brands chosen in the menu.
 * @param vehicleModels Vehicle models chosen in the menu, as vehicleModelValue writes them.
 * @param generations Generations chosen in the menu, as generationText writes them.
 * @returns The options of each filter, each list in alphabetical order.
 */
export function itemFilterOptions(
  items: readonly Item[],
  vehicleBrands: readonly string[],
  vehicleModels: readonly string[] = [],
  generations: readonly string[] = [],
): ItemFilterOptions {
  const brands = items.flatMap((item) => item.brands);
  const colors = distinct(brands.map((brand) => brand.color).filter((color) => color !== NOT_APPLICABLE));
  const vehicles = items.flatMap((item) => item.vehicles);
  const ofBrands = vehicles.filter((vehicle) => vehicleBrands.length === 0 || vehicleBrands.includes(vehicle.vehicleBrand));
  const models = ofBrands.filter((vehicle) => vehicle.vehicleModel);
  const ofModels = ofBrands.filter(
    (vehicle) => vehicleModels.length === 0 || (vehicle.vehicleModel && vehicleModels.includes(vehicleModelValue(vehicle.vehicleBrand, vehicle.vehicleModel))),
  );
  const ofGenerations = ofModels.filter((vehicle) => generations.length === 0 || generations.includes(generationText(vehicle)));
  const held = new Map(ofModels.filter((vehicle) => vehicle.firstYear != null).map((vehicle) => [generationText(vehicle), vehicle]));
  return {
    categories: distinct(items.map((item) => item.category)),
    partBrands: distinct(brands.map((brand) => brand.partBrand)),
    vehicleBrands: distinct(vehicles.map((vehicle) => vehicle.vehicleBrand)),
    vehicleModels: distinct(models.map((vehicle) => vehicleModelValue(vehicle.vehicleBrand, vehicle.vehicleModel!)))
      .map((value) => ({ value, label: vehicleModelLabel(value) }))
      .sort((a, b) => compareNames(a.label, b.label)),
    generations: [...held]
      .sort(([, a], [, b]) => a.firstYear! - b.firstYear! || (a.lastYear ?? Infinity) - (b.lastYear ?? Infinity))
      .map(([value, vehicle]) => ({ value, label: generationLabel(vehicle) })),
    versions: distinct(ofGenerations.flatMap((vehicle) => (vehicle.version ? [vehicle.version] : []))),
    colors: brands.some((brand) => brand.color === NOT_APPLICABLE) ? [NOT_APPLICABLE, ...colors] : colors,
    locations: distinct(brands.flatMap((brand) => (brand.location ? [brand.location] : []))),
  };
}

/**
 * Lays out the Filtros menu for what is chosen in it so far: nine rows, position and side sharing one row of
 * chips, the vehicle models narrowed to the chosen vehicle brands, and the generations and versions to the chosen
 * models, and the versions to the chosen generations; each vehicle filter is off and offers nothing until the one
 * before it has a choice (the model a brand, the generation a model, the version a generation), so what it held leaves
 * the choice once that one is cleared.
 * @param items Every item in stock.
 * @param draft Values chosen in the menu so far.
 * @param locale The language of the rows' labels.
 * @returns The rows, in menu order.
 */
export function itemFilterRows(items: readonly Item[], draft: FilterValues, locale: Locale): ItemFilterRow[] {
  const labels = FILTER_LABELS[locale];
  const options = itemFilterOptions(items, draft.vehicleBrand ?? [], draft.vehicleModel ?? [], draft.generation ?? []);
  const plain = (values: string[]) => values.map((value) => ({ value, label: value }));
  /** A vehicle row that waits for another: off, offering nothing and saying what to choose, until that one has a choice. */
  const after = (
    before: keyof ItemFilters,
    row: { key: keyof (typeof VEHICLE_FILTER_WAITING)[Locale]; label: string; allLabel: string; options: { value: string; label: string }[] },
  ) => ((draft[before] ?? []).length === 0 ? { ...row, allLabel: VEHICLE_FILTER_WAITING[locale][row.key], options: [], disabled: true } : row);
  return [
    { key: "category", label: labels.category, allLabel: labels.allFeminine, options: plain(options.categories) },
    { key: "partBrand", label: labels.partBrand, allLabel: labels.allFeminine, options: plain(options.partBrands) },
    { key: "vehicleBrand", label: labels.vehicleBrand, allLabel: labels.allFeminine, options: plain(options.vehicleBrands) },
    after("vehicleBrand", { key: "vehicleModel", label: labels.vehicleModel, allLabel: labels.allMasculine, options: options.vehicleModels }),
    after("vehicleModel", { key: "generation", label: labels.generation, allLabel: labels.allFeminine, options: options.generations }),
    after("generation", { key: "version", label: labels.version, allLabel: labels.allFeminine, options: plain(options.versions) }),
    {
      label: labels.positionSide,
      groups: [
        { key: "position", label: labels.position, options: POSITION_FILTERS[locale], segments: POSITION_SEGMENTS[locale] },
        { key: "side", label: labels.side, options: SIDE_FILTERS[locale], segments: SIDE_SEGMENTS[locale] },
      ],
    },
    { key: "color", label: labels.color, allLabel: labels.allFeminine, options: plain(options.colors) },
    { key: "location", label: labels.location, allLabel: labels.allMasculine, options: plain(options.locations) },
  ];
}

/**
 * Writes the list query of the chosen filters and stock status, each value of a filter as its own parameter, with
 * the search, the page and the sort when given.
 * @param filters Values chosen in the Filtros menu.
 * @param status Stock status chip on, or null.
 * @param list The search, the page and the sort to ask for, if any.
 * @returns E.g. "category=Freios&category=Motor&status=low&q=vela&page=2&pageSize=25&sort=price&order=desc"; empty
 * when nothing is chosen.
 */
export function itemListQuery(
  filters: FilterValues,
  status: ItemStatus | null,
  list: { search?: string; page?: number; pageSize?: number; sort?: Sort | null } = {},
): string {
  const query = new URLSearchParams();
  for (const [key, values] of Object.entries(filters)) {
    for (const value of values) {
      query.append(key, value);
    }
  }
  if (status) {
    query.set("status", status);
  }
  if (list.search?.trim()) {
    query.set("q", list.search.trim());
  }
  if (list.pageSize) {
    query.set("page", String(list.page ?? 1));
    query.set("pageSize", String(list.pageSize));
  }
  if (list.sort) {
    query.set("sort", list.sort.key);
    query.set("order", list.sort.dir);
  }
  return query.toString();
}

/**
 * Tells whether an item matches a list query, as the API's GET /items chooses its items (itemWhere in apps/api): the
 * search by name or any code (matchesSearch); each filter by any of its values, with "Ambos" fitting a specific
 * position or side; a vehicle brand, model, generation or version when any of the item's vehicles has it; a part brand, color or location
 * when any of its brands has it; and the status, out at zero, low from one up to the item's minimum, or to check when
 * any of its brands has a field to check.
 * @param item The item.
 * @param query The list query, as itemListQuerySchema reads it.
 * @returns True when the item is one GET /items sends for the query.
 */
export function itemMatchesQuery(item: Item, query: ItemListQuery): boolean {
  /** Whether a filter is off, or one of the values it chose is among the item's. */
  const any = (chosen: readonly string[], values: readonly (string | null)[]) =>
    chosen.length === 0 || values.some((value) => value !== null && chosen.includes(value));
  const models = query.vehicleModel.flatMap((value) => splitVehicleModel(value) ?? []);
  const status =
    !query.status || (query.status === "check" ? itemChecks(item).length > 0 : stockStatus(item.quantity, item.minQuantity) === query.status);
  return (
    (!query.q || matchesSearch(item, query.q)) &&
    any(query.category, [item.category]) &&
    any(query.vehicleBrand, item.vehicles.map((vehicle) => vehicle.vehicleBrand)) &&
    any(query.generation, item.vehicles.map(generationText)) &&
    any(query.version, item.vehicles.map((vehicle) => vehicle.version ?? null)) &&
    any(query.partBrand, item.brands.map((brand) => brand.partBrand)) &&
    (query.position.length === 0 || includeBoth(query.position, ["D", "T"]).includes(item.position)) &&
    (query.side.length === 0 || includeBoth(query.side, ["LD", "LE"]).includes(item.side)) &&
    any(query.color, item.brands.map((brand) => brand.color)) &&
    any(query.location, item.brands.map((brand) => brand.location)) &&
    (models.length === 0 ||
      item.vehicles.some((vehicle) =>
        models.some((pair) => pair.vehicleBrand === vehicle.vehicleBrand && pair.vehicleModel === vehicle.vehicleModel),
      )) &&
    status
  );
}

/**
 * Answers a list query from the items held, as the API's GET /items answers it: the matching items (itemMatchesQuery),
 * the newest first or sorted by a column (sortItems), one page of them when a page size is asked, with how many match
 * in all. The web's demo answers its list with it, and the phone its copy of the inventory.
 * @param items Every item held.
 * @param query The list query, as itemListQuerySchema reads it.
 * @returns The page of items and how many match.
 */
export function listItems(items: readonly Item[], query: ItemListQuery): ItemListResponse {
  const { page = 1, pageSize, sort, order = "asc" } = query;
  const matched = items.filter((item) => itemMatchesQuery(item, query));
  const ordered = sort
    ? sortItems(
        matched.map((item) => ({ ...sortableOf(item), item })),
        { key: sort, dir: order },
      ).map((row) => row.item)
    : matched.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  return { items: pageSize ? ordered.slice((page - 1) * pageSize, page * pageSize) : ordered, total: ordered.length };
}

/**
 * Counts the items in stock the list would show with some filters, the stock status and the search, as a phone's
 * filter sheet tells ("Ver 3 itens") while its filters change, before they are applied.
 * @param items Every item in stock.
 * @param filters Values chosen in the sheet.
 * @param status Stock status chip on, or null.
 * @param search The search typed.
 * @returns How many match, by the API's rules (itemMatchesQuery).
 */
export function matchingCount(items: readonly Item[], filters: FilterValues, status: ItemStatus | null, search: string): number {
  const query: ItemListQuery = { ...EMPTY_ITEM_FILTERS, ...filters, status: status ?? undefined, q: search.trim() || undefined };
  return items.filter((item) => itemMatchesQuery(item, query)).length;
}

/**
 * Reads the brand and the model out of a vehicle model filter value.
 * @param value Value from vehicleModelValue.
 * @returns The brand and the model, or null when the value isn't one.
 */
export function splitVehicleModel(value: string): { vehicleBrand: string; vehicleModel: string } | null {
  const at = value.indexOf(VEHICLE_MODEL_SEPARATOR);
  return at > 0 ? { vehicleBrand: value.slice(0, at), vehicleModel: value.slice(at + 1) } : null;
}

/**
 * Words a vehicle model filter value the way the menu lists it, model first.
 * @param value Value from vehicleModelValue.
 * @returns E.g. "Opala 4.1 · Chevrolet".
 */
export function vehicleModelLabel(value: string): string {
  const pair = splitVehicleModel(value);
  return pair ? `${pair.vehicleModel} · ${pair.vehicleBrand}` : value;
}

/**
 * Keeps a vehicle model together with its brand in one filter value.
 * @param vehicleBrand The brand, e.g. "Chevrolet".
 * @param vehicleModel The model, e.g. "Opala 4.1".
 * @returns E.g. "Chevrolet|Opala 4.1".
 */
export function vehicleModelValue(vehicleBrand: string, vehicleModel: string): string {
  return `${vehicleBrand}${VEHICLE_MODEL_SEPARATOR}${vehicleModel}`;
}
