import type { Page } from "@playwright/test";
import {
  generationText,
  matchesSearch,
  MAX_QUANTITY,
  NOT_APPLICABLE,
  optionKey,
  sortableOf,
  sortItems,
  stockStatus,
  type Item,
  type ItemCreate,
  type ItemSortKey,
  type ItemVehicle,
} from "@apc/domain/items";
import { confirmedItem, itemChecks } from "@apc/domain/item-checks";
import { splitVehicleModel } from "@apc/domain/item-filters";
import {
  findEntry,
  ITEM_LIST_FIELDS,
  ITEM_LIST_PATHS,
  itemsUsing,
  listName,
  withEntry,
  withoutEntry,
  type ItemListKind,
  type ListEntry,
} from "@apc/domain/lists";
import { itemListsOf } from "@apc/domain/test-lists";
import { apiUrl } from "../support/api.ts";

// A stand-in for GET /items, so the list works the same on every run without a database: it answers from the items
// it is given, newest first as they are listed or sorted by a column as the API sorts, narrowed by the search, the
// categories, the vehicles' brands, models, generations and versions and the stock status, one page at a time when a page size is asked, with how many match in all. Other methods fall through to the test's own
// routes, registered before it. The item lists are answered too, starting with what the items use: a POST creates
// a name, or gives back the one a list already holds; a PATCH renames an entry and the items using it, refusing a
// name another entry has; a merge moves an entry's items to another and removes it (a category or part brand; brands
// and models aren't merged here); a DELETE removes an entry no item uses, a vehicle brand or model of the catalog
// included, and refuses one in use. A part brand is a name of each brand of an item. A name an item uses that its list
// lacks, as an item a test creates or edits brings, is added before the list is answered, as the API adds the names an
// item saved uses. A step of − and + adds to a brand's quantity in the stock, and the item's with it, refused with 409
// past 0 or MAX_QUANTITY as the API refuses it, and a field confirmed is no longer to check. savedItem answers a create or edit as the API would.

/**
 * Adds to the item lists the names the items use that they lack, as the API adds the names of an item it saves.
 * @param lists The item lists, changed in place.
 * @param stock The items in stock.
 */
function addUsedNames(lists: ReturnType<typeof itemListsOf>, stock: readonly Item[]) {
  const add = (list: ListEntry[], name: string, more: Record<string, string> = {}) => {
    const held = findEntry(list.filter((entry) => !more.vehicleBrandId || ("vehicleBrandId" in entry && entry.vehicleBrandId === more.vehicleBrandId)), name);
    if (held) {
      return held;
    }
    const created = { id: crypto.randomUUID(), name: listName(name), ...more };
    list.push(created);
    return created;
  };
  for (const item of stock) {
    add(lists.categories, item.category);
    item.brands.forEach((brand) => add(lists.partBrands, brand.partBrand));
    for (const vehicle of item.vehicles) {
      const brand = add(lists.vehicleBrands, vehicle.vehicleBrand);
      if (vehicle.vehicleModel) {
        add(lists.vehicleModels, vehicle.vehicleModel, { vehicleBrandId: brand.id });
      }
    }
  }
}

/**
 * Answers GET /api/items, with or without a query, from a list of items the test may change as it goes, and the
 * item lists, from the items there at first.
 * @param page The test's page.
 * @param stock The items in stock, newest first; read on every request.
 * @param onQuery Called with each request's query, to check what the list asked for.
 */
export async function serveItems(page: Page, stock: Item[], onQuery?: (query: URLSearchParams) => void): Promise<void> {
  await page.route(
    apiUrl("/items"),
    (route) => {
      if (route.request().method() !== "GET") {
        return route.fallback();
      }
      const query = new URL(route.request().url()).searchParams;
      onQuery?.(query);
      const categories = query.getAll("category");
      const vehicleBrands = query.getAll("vehicleBrand");
      const models = query.getAll("vehicleModel").flatMap((value) => splitVehicleModel(value) ?? []);
      const generations = query.getAll("generation");
      const versions = query.getAll("version");
      const status = query.get("status");
      const matching = stock.filter(
        (item) =>
          matchesSearch(item, query.get("q") ?? "") &&
          (categories.length === 0 || categories.includes(item.category)) &&
          (vehicleBrands.length === 0 || item.vehicles.some((vehicle) => vehicleBrands.includes(vehicle.vehicleBrand))) &&
          (models.length === 0 ||
            item.vehicles.some((vehicle) =>
              models.some((pair) => pair.vehicleBrand === vehicle.vehicleBrand && pair.vehicleModel === vehicle.vehicleModel),
            )) &&
          (generations.length === 0 || item.vehicles.some((vehicle) => generations.includes(generationText(vehicle)))) &&
          (versions.length === 0 || item.vehicles.some((vehicle) => vehicle.version && versions.includes(vehicle.version))) &&
          (!status || (status === "check" ? itemChecks(item).length > 0 : stockStatus(item.quantity, item.minQuantity) === status)),
      );
      const sort = query.get("sort") as ItemSortKey | null;
      const sorted = sort
        ? sortItems(
            matching.map((item) => ({ ...sortableOf(item), item })),
            { key: sort, dir: query.get("order") === "desc" ? "desc" : "asc" },
          ).map((row) => row.item)
        : matching;
      const size = Number(query.get("pageSize")) || matching.length;
      const first = (Number(query.get("page") || 1) - 1) * size;
      return route.fulfill({ json: { items: sorted.slice(first, first + size), total: matching.length } });
    },
  );

  const lists = itemListsOf(stock);
  const listPaths = `(${Object.values(ITEM_LIST_PATHS).join("|")})`;
  const kindOf = (url: URL) =>
    (Object.keys(ITEM_LIST_PATHS) as ItemListKind[]).find((kind) => url.pathname === `/api${ITEM_LIST_PATHS[kind]}`);
  await page.route(
    apiUrl(listPaths),
    (route) => {
      const kind = kindOf(new URL(route.request().url()))!;
      addUsedNames(lists, stock);
      const list: ListEntry[] = lists[kind];
      if (route.request().method() !== "POST") {
        return route.fulfill({ json: list });
      }
      const sent = route.request().postDataJSON();
      const held = findEntry(
        list.filter((entry) => !sent.vehicleBrandId || ("vehicleBrandId" in entry && entry.vehicleBrandId === sent.vehicleBrandId)),
        sent.name,
      );
      if (held) {
        return route.fulfill({ json: held });
      }
      const created = { id: crypto.randomUUID(), name: listName(sent.name), ...(sent.vehicleBrandId && { vehicleBrandId: sent.vehicleBrandId }) };
      list.push(created);
      return route.fulfill({ status: 201, json: created });
    },
  );

  const entryOf = (url: URL) => {
    const kind = (Object.keys(ITEM_LIST_PATHS) as ItemListKind[]).find((each) => url.pathname.startsWith(`/api${ITEM_LIST_PATHS[each]}/`));
    const id = url.pathname.replace(/\/merge$/, "").split("/").at(-1);
    const entry = kind && (lists[kind] as ListEntry[]).find((held) => held.id === id);
    return kind && entry ? { kind, entry } : undefined;
  };
  await page.route(
    apiUrl(`${listPaths}/.+`),
    (route) => {
      const found = entryOf(new URL(route.request().url()));
      if (!found) {
        return route.fallback();
      }
      const { kind, entry } = found;
      /** Refuses the change as the API does, saying why. */
      const conflict = (reason: "entryInUse" | "entryTaken") => ({
        status: 409,
        json: { statusCode: 409, error: "Conflict", message: "Conflict.", reason },
      });
      if (route.request().method() === "DELETE") {
        if (itemsUsing(stock, kind, entry, lists) > 0) {
          return route.fulfill(conflict("entryInUse"));
        }
        Object.assign(lists, withoutEntry(lists, kind, entry.id));
        return route.fulfill({ status: 204 });
      }
      if (route.request().url().endsWith("/merge")) {
        const into = (lists[kind] as ListEntry[]).find((held) => held.id === route.request().postDataJSON().into)!;
        const field = ITEM_LIST_FIELDS[kind];
        const brand = "vehicleBrandId" in entry ? lists.vehicleBrands.find((held) => held.id === entry.vehicleBrandId) : undefined;
        let moved = 0;
        // Each item moved is replaced, leaving the test's own item objects as they were.
        stock.forEach((item, index) => {
          const renamed = withName(item, field, entry.name, into.name, brand?.name);
          if (renamed !== item) {
            stock[index] = renamed;
            moved += 1;
          }
        });
        Object.assign(lists, withoutEntry(lists, kind, entry.id));
        return route.fulfill({ json: { moved } });
      }
      const name = listName(route.request().postDataJSON().name);
      const siblings = (lists[kind] as ListEntry[]).filter(
        (held) => !("vehicleBrandId" in entry) || ("vehicleBrandId" in held && held.vehicleBrandId === entry.vehicleBrandId),
      );
      if (findEntry(siblings, name) && findEntry(siblings, name)!.id !== entry.id) {
        return route.fulfill(conflict("entryTaken"));
      }
      const field = ITEM_LIST_FIELDS[kind];
      const brand = "vehicleBrandId" in entry ? lists.vehicleBrands.find((held) => held.id === entry.vehicleBrandId) : undefined;
      // Each item renamed is replaced, leaving the test's own item objects as they were.
      stock.forEach((item, index) => {
        stock[index] = withName(item, field, entry.name, name, brand?.name);
      });
      const renamed = { ...entry, name };
      Object.assign(lists, withEntry(lists, kind, renamed));
      return route.fulfill({ json: renamed });
    },
  );

  await page.route(
    apiUrl("/items/[^/]+/brands/[^/]+/quantity"),
    (route) => {
      const [, itemId, brandId] = new URL(route.request().url()).pathname.match(/\/items\/([^/]+)\/brands\/([^/]+)\//)!;
      const index = stock.findIndex((item) => item.id === itemId);
      const brand = stock[index]?.brands.find((each) => each.id === brandId);
      if (!brand) {
        return route.fulfill({ status: 404, json: { statusCode: 404, error: "Not Found", message: "Brand not found on this item.", reason: "brandNotFound" } });
      }
      const quantity = brand.quantity + route.request().postDataJSON().delta;
      if (quantity < 0 || quantity > MAX_QUANTITY) {
        return route.fulfill({ status: 409, json: { statusCode: 409, error: "Conflict", message: "Out of range.", reason: "quantityOutOfRange" } });
      }
      // The item is replaced, leaving the test's own item objects as they were.
      const brands = stock[index].brands.map((each) => (each.id === brandId ? { ...each, quantity } : each));
      stock[index] = { ...stock[index], brands, quantity: brands.reduce((sum, each) => sum + each.quantity, 0) };
      return route.fulfill({ json: stock[index] });
    },
  );

  await page.route(
    apiUrl("/items/[^/]+/brands/[^/]+/confirm"),
    (route) => {
      const [, itemId, brandId] = new URL(route.request().url()).pathname.match(/\/items\/([^/]+)\/brands\/([^/]+)\//)!;
      const index = stock.findIndex((item) => item.id === itemId);
      if (!stock[index]?.brands.some((each) => each.id === brandId)) {
        return route.fulfill({ status: 404, json: { statusCode: 404, error: "Not Found", message: "Brand not found on this item.", reason: "brandNotFound" } });
      }
      // The item is replaced, leaving the test's own item objects as they were.
      stock[index] = confirmedItem(stock[index], brandId, route.request().postDataJSON().field);
      return route.fulfill({ json: stock[index] });
    },
  );
}

/**
 * Answers a create or an edit as the API would: the item with the fields sent, its brands as sent (a kept one with its
 * photos, and its fields to check unless sent; a new one with an id), its original codes, material and description as
 * sent, or kept, its codes in uppercase and its quantity the brands' sum.
 * @param sent The body sent.
 * @param held The item before an edit; none for a new one.
 * @returns The item saved.
 */
export function savedItem(sent: Partial<ItemCreate>, held?: Item): Item {
  const brands = sent.brands
    ? sent.brands.map((brand) => {
        const kept = held?.brands.find((each) => each.id === brand.id);
        const check = brand.check ?? kept?.check;
        return {
          id: brand.id ?? crypto.randomUUID(),
          partBrand: brand.partBrand,
          code: brand.code.trim().toUpperCase(),
          color: brand.color || NOT_APPLICABLE,
          location: brand.location || null,
          quantity: brand.quantity ?? 0,
          unitPriceCents: brand.unitPriceCents,
          photos: kept?.photos ?? [],
          ...(check?.length && { check }),
        };
      })
    : held!.brands;
  const now = new Date().toISOString();
  return {
    id: held?.id ?? crypto.randomUUID(),
    name: sent.name ?? held!.name,
    category: sent.category ?? held!.category,
    vehicles: sent.vehicles
      ? sent.vehicles.map((vehicle) => ({
          vehicleBrand: vehicle.vehicleBrand,
          vehicleModel: vehicle.vehicleModel || null,
          firstYear: vehicle.firstYear ?? null,
          lastYear: vehicle.lastYear ?? null,
          version: vehicle.version || null,
        }))
      : held!.vehicles,
    position: sent.position ?? held?.position ?? NOT_APPLICABLE,
    side: sent.side ?? held?.side ?? NOT_APPLICABLE,
    minQuantity: sent.minQuantity ?? held?.minQuantity ?? 0,
    originalCodes: (sent.originalCodes ?? held?.originalCodes ?? []).map((code) => code.trim().toUpperCase()),
    // A note sent empty clears it, as on the API.
    material: sent.material !== undefined ? sent.material || null : (held?.material ?? null),
    description: sent.description !== undefined ? sent.description || null : (held?.description ?? null),
    quantity: brands.reduce((sum, brand) => sum + brand.quantity, 0),
    brands,
    createdAt: held?.createdAt ?? now,
    updatedAt: now,
  };
}

/**
 * Renames an entry of the lists in an item: its category, the part brand of its brands, or the brand or model (within
 * its brand) of its vehicles.
 * @param item The item.
 * @param field The item field the entry's list fills.
 * @param from The entry's name.
 * @param to Its new name.
 * @param vehicleBrand A vehicle model's brand.
 * @returns A new item with the name changed, or the same item when it doesn't use the entry.
 */
function withName(item: Item, field: (typeof ITEM_LIST_FIELDS)[ItemListKind], from: string, to: string, vehicleBrand?: string): Item {
  const same = (name: string | null) => optionKey(name ?? "") === optionKey(from);
  if (field === "partBrand") {
    const uses = item.brands.some((brand) => same(brand.partBrand));
    return uses ? { ...item, brands: item.brands.map((brand) => (same(brand.partBrand) ? { ...brand, partBrand: to } : brand)) } : item;
  }
  if (field === "category") {
    return same(item.category) ? { ...item, category: to } : item;
  }
  /** Whether a vehicle uses the entry: by its brand, or by its model within the model's brand. */
  const uses = (vehicle: ItemVehicle) =>
    field === "vehicleBrand"
      ? same(vehicle.vehicleBrand)
      : same(vehicle.vehicleModel) && (!vehicleBrand || optionKey(vehicle.vehicleBrand) === optionKey(vehicleBrand));
  return item.vehicles.some(uses) ? { ...item, vehicles: item.vehicles.map((vehicle) => (uses(vehicle) ? { ...vehicle, [field]: to } : vehicle)) } : item;
}
