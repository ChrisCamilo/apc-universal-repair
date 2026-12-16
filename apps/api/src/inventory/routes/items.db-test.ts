import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { access, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { itemMatchesQuery } from "@apc/domain/item-filters";
import { itemListQuerySchema, type Item } from "@apc/domain/items";
import { catalogSchema } from "@apc/domain/catalog";
import { TEST_USERS } from "@apc/domain/test-users";
import { buildApp } from "../../app.js";
import { prisma } from "../../db/client.js";
import { testDevice, testProof } from "../../devices/testDevices.js";
import { hashToken } from "../../auth/sessions.js";
import { assertRefused } from "../../http/testReplies.js";

// The inventory against a real database (`pnpm --filter @apc/api test:db`), migrated and seeded, on PostgreSQL or
// SQLite: creating items with their brands and original codes, searching, filtering, sorting, editing them and their brands, photos, the
// CSV import and deleting go through the routes, so every query the inventory makes runs on the database. Each run
// uses its own codes and names, removed at the end.

const app = buildApp();
/** Tells this run's items and list names apart from the seed's and other runs'. */
const RUN = randomBytes(3).toString("hex").toUpperCase();
const USER = TEST_USERS[0];
/** The token of this file's session. */
let token = "";
/** The device the tests log in from, authorized by the first login, from the server's computer. */
const DEVICE = await testDevice();

before(async () => {
  process.env.PHOTOS_DIR = await mkdtemp(path.join(tmpdir(), "apc-items-db-"));
  const login = await app.inject({
    method: "POST",
    url: "/sessions",
    payload: { username: USER.username, password: USER.password, device: await testProof(app, DEVICE) },
  });
  token = login.json().token;
});

after(async () => {
  await prisma.item.deleteMany({ where: { brands: { some: { code: { contains: RUN } } } } });
  // The catalog entries the run's vehicles added, once no item uses them.
  await prisma.catalogModel.deleteMany({ where: { vehicleModel: { name: { contains: RUN } } } });
  await prisma.catalogBrand.deleteMany({ where: { brand: { name: { contains: RUN } } } });
  await prisma.vehicleModel.deleteMany({ where: { name: { contains: RUN } } });
  await prisma.brand.deleteMany({ where: { name: { contains: RUN } } });
  await prisma.category.deleteMany({ where: { name: { contains: RUN } } });
  await prisma.partBrand.deleteMany({ where: { name: { contains: RUN } } });
  await prisma.device.deleteMany({ where: { publicKey: await DEVICE.publicKey() } });
  await rm(process.env.PHOTOS_DIR!, { recursive: true, force: true });
  await app.close();
  await prisma.$disconnect();
});

/**
 * Builds a brand of this run's items, its part brand new to the list.
 * @param code The part code, before the run's mark.
 * @param partBrand The part brand, before the run's mark.
 * @param fields Fields to change.
 * @returns The brand to send.
 */
function brand(code: string, partBrand: string, fields: object = {}) {
  return { code: `${code}-${RUN}`, partBrand: `${partBrand} ${RUN}`, quantity: 5, unitPriceCents: 8990, ...fields };
}

/**
 * Calls the API with this file's session.
 * @param method The method.
 * @param url The path.
 * @param payload The JSON body, if any.
 * @returns The answer.
 */
function call(method: "GET" | "POST" | "PATCH" | "DELETE", url: string, payload?: object) {
  return app.inject({ method, url, payload, headers: { authorization: `Bearer ${token}` } });
}

/**
 * Finds this run's item by one of its codes.
 * @param code The code, before the run's mark, written loosely.
 * @returns The item as the API sends it.
 */
async function find(code: string): Promise<Item> {
  const [found] = (await call("GET", `/items?q=${encodeURIComponent(`${code}${RUN}`)}`)).json().items;
  return found;
}

/**
 * Sets a brand's photos to copies of saved photos, as a duplicated item's are.
 * @param itemId The item.
 * @param brandId Its brand.
 * @param photoIds The photos to copy, in order.
 * @returns The answer.
 */
function copyPhotos(itemId: string, brandId: string, photoIds: string[]) {
  const boundary = "apc-boundary";
  const parts = photoIds.map((photoId) => `--${boundary}\r\nContent-Disposition: form-data; name="copy"\r\n\r\n${photoId}\r\n`);
  return app.inject({
    method: "PUT",
    url: `/items/${itemId}/brands/${brandId}/photos`,
    payload: `${parts.join("")}--${boundary}--\r\n`,
    headers: { authorization: `Bearer ${token}`, "content-type": `multipart/form-data; boundary=${boundary}` },
  });
}

/**
 * Builds an item of this run, in its own category and vehicle brand and model, new to the lists.
 * @param brands Its brands.
 * @param fields Fields to change.
 * @returns The item to send.
 */
function item(brands: object[], fields: object = {}) {
  return {
    name: `Pastilha de freio ${RUN}`,
    category: `Freios ${RUN}`,
    vehicles: [{ vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `Xavante ${RUN}` }],
    position: "D",
    side: "Ambos",
    minQuantity: 2,
    brands,
    ...fields,
  };
}

/**
 * Sends photos to a brand of an item.
 * @param itemId The item.
 * @param brandId Its brand.
 * @returns The answer.
 */
async function sendPhoto(itemId: string, brandId: string) {
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#3366cc" } }).png().toBuffer();
  const boundary = "apc-boundary";
  const payload = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="photo"; filename="pastilha.png"\r\nContent-Type: image/png\r\n\r\n`),
    png,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return app.inject({
    method: "PUT",
    url: `/items/${itemId}/brands/${brandId}/photos`,
    payload,
    headers: { authorization: `Bearer ${token}`, "content-type": `multipart/form-data; boundary=${boundary}` },
  });
}

// Creates an item of two brands and one of one, whose lists are new, and checks the new names join the lists, the
// quantity is the brands' sum, a code another item's brand uses, written with other separators, is refused with 409
// naming the item and the code, and the search finds the item by its name and by either brand's code.
test("API: items are created with their brands and found by name and any code", async () => {
  const created = await call("POST", "/items", item([brand("BP-1", "Cobreq", { quantity: 2 }), brand("FL-1", "Fras-le", { quantity: 1, unitPriceCents: 9490 })]));
  assert.equal(created.statusCode, 201);
  assert.deepEqual(
    [created.json().quantity, created.json().brands.map((each: { partBrand: string }) => each.partBrand)],
    [3, [`Cobreq ${RUN}`, `Fras-le ${RUN}`]],
  );
  assert.equal((await call("POST", "/items", item([brand("BP-2", "Cobreq", { quantity: 1, unitPriceCents: 4990 })]))).statusCode, 201);
  assert.equal(await prisma.partBrand.count({ where: { name: `Fras-le ${RUN}` } }), 1);
  const taken = await call("POST", "/items", item([brand("NEW", "Bosch"), brand("FL 1", "Valeo")]));
  assertRefused(taken, 409, "codeTaken");
  assert.deepEqual(taken.json().details[0], {
    field: "brands/1/code",
    message: `Code "FL 1-${RUN}" is already used by "Pastilha de freio ${RUN}".`,
    code: `FL 1-${RUN}`,
    itemId: created.json().id,
    itemName: `Pastilha de freio ${RUN}`,
  });

  const byName = (await call("GET", `/items?q=${encodeURIComponent(`pastilha de FREIO ${RUN}`)}`)).json();
  assert.equal(byName.total, 2);
  assert.equal((await find("fl1")).id, created.json().id);
  assert.equal((await find("bp1")).id, created.json().id);
});

// Filters the run's items by low stock, which compares the brands' sum with the item's minimum, by a part brand only
// the second brand of an item has, and by position ("Ambos" fits "D"), and sorts them by their lowest price both ways,
// one page at a time.
test("API: items are filtered by stock and any brand, and sorted by their lowest price", async () => {
  const run = `q=${RUN}`;
  const low = (await call("GET", `/items?${run}&status=low`)).json();
  assert.deepEqual(low.items.map((found: Item) => found.brands[0].code), [`BP-2-${RUN}`]);
  const byBrand = (await call("GET", `/items?${run}&partBrand=${encodeURIComponent(`Fras-le ${RUN}`)}`)).json();
  assert.deepEqual(byBrand.items.map((found: Item) => found.brands[0].code), [`BP-1-${RUN}`]);
  assert.equal((await call("GET", `/items?${run}&position=D`)).json().total, 2);
  const cheapFirst = (await call("GET", `/items?${run}&sort=price&order=asc&page=1&pageSize=25`)).json();
  assert.deepEqual(cheapFirst.items.map((found: Item) => found.brands[0].code), [`BP-2-${RUN}`, `BP-1-${RUN}`]);
  const dearFirst = (await call("GET", `/items?${run}&sort=price&order=desc&page=1&pageSize=25`)).json();
  assert.deepEqual(dearFirst.items.map((found: Item) => found.brands[0].code), [`BP-1-${RUN}`, `BP-2-${RUN}`]);
});

// Adds three items of their own name, two with a material and one without, and sorts them by material both ways: the
// item without one comes last either way.
test("API: items are sorted by material, the ones without one last", async () => {
  const name = `Junta de material ${RUN}`;
  for (const [code, material] of [["MT-1", "Cortiça"], ["MT-2", ""], ["MT-3", "Aço"]]) {
    assert.equal((await call("POST", "/items", item([brand(code, "Sabó")], { name, material }))).statusCode, 201);
  }
  const query = `q=${encodeURIComponent(name)}&sort=material&page=1&pageSize=25`;
  const codes = async (order: string) => ((await call("GET", `/items?${query}&order=${order}`)).json().items as Item[]).map((found) => found.brands[0].code);
  assert.deepEqual(await codes("asc"), [`MT-3-${RUN}`, `MT-1-${RUN}`, `MT-2-${RUN}`]);
  assert.deepEqual(await codes("desc"), [`MT-1-${RUN}`, `MT-3-${RUN}`, `MT-2-${RUN}`]);
});

// Adds items of every kind the filters tell apart, then asks the API for the same queries the shared matcher reads in
// memory, for the web app's demo, and checks both choose the same items, of the run's and the seed's: the search, each
// filter (a vehicle's generation and version too), "Ambos" and the stock status. The demo answers the list with the matcher, so it keeps choosing as the API.
test("API: the shared item matcher chooses the items the API's list does", async () => {
  const added = [
    item([brand("MQ-1", "Cobreq", { quantity: 0, color: "Preto", location: "A-2" })], { name: `Lona de freio ${RUN}`, position: "T", side: "LE" }),
    item([brand("MQ-2", "Mann", { quantity: 9, location: "B-1" })], {
      name: `Filtro de óleo ${RUN}`,
      category: `Motor ${RUN}`,
      position: "N/A",
      side: "N/A",
      originalCodes: [`OEM 77-${RUN}`],
      vehicles: [{ vehicleBrand: `Gurgel ${RUN}` }, { vehicleBrand: `Lafer ${RUN}`, vehicleModel: `LL ${RUN}`, firstYear: 1974, lastYear: 1990, version: "TI" }],
    }),
    item([brand("MQ-3", "Cofap", { quantity: 1, check: ["location"] }), brand("MQ-4", "Mann", { quantity: 1, color: "Azul" })], {
      name: `Amortecedor ${RUN}`,
      category: `Suspensão ${RUN}`,
      position: "Ambos",
      minQuantity: 5,
    }),
  ];
  for (const each of added) {
    assert.equal((await call("POST", "/items", each)).statusCode, 201);
  }
  const all = (await call("GET", "/items")).json().items as Item[];
  const queries: Record<string, string | string[]>[] = [
    { q: RUN },
    { status: "check" },
    { q: `mq3${RUN}` },
    { q: `oem77${RUN}` },
    { q: `oleo ${RUN}` },
    { category: [`Freios ${RUN}`, `Motor ${RUN}`] },
    { partBrand: `Mann ${RUN}` },
    { vehicleBrand: `Lafer ${RUN}` },
    { vehicleModel: [`Lafer ${RUN}|LL ${RUN}`, `Gurgel ${RUN}|Xavante ${RUN}`] },
    { generation: ["1974-1990", "2019-"] },
    { version: "TI", q: RUN },
    { position: "D" },
    { position: "T", q: RUN },
    { side: ["LD"] },
    { side: "N/A" },
    // Saved in uppercase, whatever case it was sent in.
    { color: "AZUL" },
    { location: ["A-2", "B-1"] },
    { status: "low" },
    { status: "out" },
    { q: RUN, status: "low", partBrand: `Cofap ${RUN}` },
  ];
  for (const query of queries) {
    const search = new URLSearchParams(Object.entries(query).flatMap(([key, values]) => [values].flat().map((value): [string, string] => [key, value])));
    const fromApi = ((await call("GET", `/items?${search}`)).json().items as Item[]).map((found) => found.id).sort();
    const fromMatcher = all.filter((each) => itemMatchesQuery(each, itemListQuerySchema.parse(query))).map((found) => found.id).sort();
    assert.deepEqual(fromMatcher, fromApi, JSON.stringify(query));
  }
});

// Edits an item's vehicle, adding a model to the list, gives its second brand a photo, then sends its brands
// with the first changed, the second left out and a new one, and checks the answer carries every change, the
// quantity follows, the left-out brand's photo is gone with its row and its files, and a brand of another item can't
// be sent as this one's.
test("API: an item is edited with its brands, and a brand left out goes with its photos", async () => {
  const found = await find("bp1");
  const edited = await call("PATCH", `/items/${found.id}`, { vehicles: [{ vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `Tocantins ${RUN}` }] });
  assert.equal(edited.statusCode, 200);
  assert.deepEqual(edited.json().vehicles, [{ vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `Tocantins ${RUN}`, firstYear: null, lastYear: null, generationNumber: null, version: null }]);

  const [first, second] = found.brands;
  const photos = await sendPhoto(found.id, second.id);
  assert.equal(photos.statusCode, 200);
  assert.equal(photos.json().brands[1].photos.length, 1);
  assertRefused(await sendPhoto(found.id, (await find("bp2")).brands[0].id), 404, "brandNotFound");
  const [stored] = await prisma.itemPhoto.findMany({ where: { brandId: second.id } });

  const brands = await call("PATCH", `/items/${found.id}`, {
    brands: [
      { id: first.id, partBrand: first.partBrand, code: `BP-1A-${RUN}`, quantity: 7, unitPriceCents: first.unitPriceCents },
      brand("BS-1", "Bosch", { quantity: 4 }),
    ],
  });
  assert.equal(brands.statusCode, 200);
  assert.deepEqual(
    brands.json().brands.map((each: { id: string; code: string; quantity: number }) => [each.id === first.id, each.code, each.quantity]),
    [
      [true, `BP-1A-${RUN}`, 7],
      [false, `BS-1-${RUN}`, 4],
    ],
  );
  assert.equal(brands.json().quantity, 11);
  assert.equal(await prisma.itemBrand.count({ where: { id: second.id } }), 0);
  assert.equal(await prisma.itemPhoto.count({ where: { id: stored.id } }), 0);
  const [other] = (await find("bp2")).brands;
  const foreign = await call("PATCH", `/items/${found.id}`, { brands: [{ id: other.id, partBrand: other.partBrand, code: other.code, unitPriceCents: 1 }] });
  assertRefused(foreign, 400, "foreignBrand");
});

// Imports a file of three items: one whose first code is in use, with a new brand; one new; and one whose codes
// belong to two different items; and checks the last refuses the whole file with 409. Then imports the first two and
// checks one is created and the other updates the item that had the code, its new brand added and its quantity summed,
// all in one transaction; and that a new code for a part brand the item has under another code is refused.
test("API: an import adds brands to the item of a code in use, and refuses what it can't save", async () => {
  const update = item([brand("BP-2", "Cobreq", { quantity: 0 }), brand("FL-2", "Fras-le", { quantity: 3 })]);
  const fresh = item([brand("BP-3", "Cobreq")], { name: `Disco de freio ${RUN}` });
  const mixed = item([brand("BP-1A", "Cobreq"), brand("BP-3", "Bosch")]);
  const refused = await call("POST", "/items/import", { items: [update, fresh, mixed] });
  assertRefused(refused, 409, "importConflict");
  assert.equal(await prisma.itemBrand.count({ where: { code: `FL-2-${RUN}` } }), 0);

  const imported = await call("POST", "/items/import", { items: [update, fresh] });
  assert.deepEqual(imported.json(), { created: 1, updated: 1 });
  const updated = await find("bp2");
  assert.deepEqual(
    [updated.quantity, updated.brands.map((each) => each.code)],
    [3, [`BP-2-${RUN}`, `FL-2-${RUN}`]],
  );
  const twice = await call("POST", "/items/import", { items: [item([brand("BP-2", "Cobreq"), brand("FL-9", "Fras-le")])] });
  assertRefused(twice, 409, "importConflict");
});

// Creates an item with two original codes and checks they come back uppercase and in order and the search finds it by
// each one; that a code another item uses is refused with 409 naming the field and the item, whether it is the other
// item's original code or its brand's code; that a code held twice in the item, as an original and a brand's code, is
// refused with 400 on a create and on an edit sending only one of them; and that an edit replaces the list.
test("API: items keep the vehicle maker's original codes and are found by each one", async () => {
  const codes = [`oe-1-${RUN}`, `OE 2-${RUN}`];
  const created = await call("POST", "/items", item([brand("OEB-1", "Cobreq")], { name: `Junta ${RUN}`, originalCodes: codes }));
  assert.equal(created.statusCode, 201);
  assert.deepEqual(created.json().originalCodes, [`OE-1-${RUN}`, `OE 2-${RUN}`]);
  assert.equal((await find("oe2")).id, created.json().id);
  assert.equal((await find("o.e.1-")).id, created.json().id);

  for (const [sent, field] of [
    [{ originalCodes: [`OE2-${RUN}`] }, "originalCodes/0"],
    [{ originalCodes: [`OEB 1-${RUN}`] }, "originalCodes/0"],
    [{ brands: [brand("OE-1", "Bosch")] }, "brands/0/code"],
  ] as const) {
    const taken = await call("POST", "/items", { ...item([brand("OEB-2", "Bosch")], { name: `Outra ${RUN}` }), ...sent });
    assertRefused(taken, 409, "codeTaken");
    assert.deepEqual([taken.json().details[0].field, taken.json().details[0].itemName], [field, `Junta ${RUN}`]);
  }
  const twice = await call("POST", "/items", item([brand("OEB-3", "Bosch")], { name: `Outra ${RUN}`, originalCodes: [`OEB-3-${RUN}`] }));
  assertRefused(twice, 400, "invalid");
  const id = created.json().id;
  assertRefused(await call("PATCH", `/items/${id}`, { originalCodes: [`OEB1-${RUN}`] }), 400, "codeRepeated");
  const [own] = created.json().brands;
  const moved = { id: own.id, partBrand: own.partBrand, code: `OE-2-${RUN}`, unitPriceCents: 8990 };
  assertRefused(await call("PATCH", `/items/${id}`, { brands: [moved] }), 400, "codeRepeated");

  const edited = await call("PATCH", `/items/${id}`, { originalCodes: [`OE-3-${RUN}`] });
  assert.deepEqual(edited.json().originalCodes, [`OE-3-${RUN}`]);
  assert.equal(await find("oe1"), undefined);
  assert.equal(await prisma.itemOriginalCode.count({ where: { itemId: id } }), 1);
  assert.equal((await call("POST", "/items", item([brand("OEB-4", "Bosch")], { name: `Outra ${RUN}`, originalCodes: [`OE-1-${RUN}`] }))).statusCode, 201);
});

// Imports an item whose only code in use is another item's original code, and checks it updates that item, its new
// brand and its new original code joining the ones it has; then that a code the item holds as an original one, sent
// as a brand's, is refused.
test("API: an import finds the item of an original code and adds the codes it lacks", async () => {
  const held = await call("POST", "/items", item([brand("IMB-1", "Cobreq")], { name: `Bieleta ${RUN}`, originalCodes: [`IMO-1-${RUN}`] }));
  const sent = item([brand("IMB-2", "Fras-le")], { name: `Bieleta ${RUN}`, originalCodes: [`imo 1-${RUN}`, `IMO-2-${RUN}`] });
  assert.deepEqual((await call("POST", "/items/import", { items: [sent] })).json(), { created: 0, updated: 1 });
  const updated = await find("imo2");
  assert.equal(updated.id, held.json().id);
  assert.deepEqual(
    [updated.originalCodes, updated.brands.map((each) => each.code)],
    [
      [`IMO-1-${RUN}`, `IMO-2-${RUN}`],
      [`IMB-1-${RUN}`, `IMB-2-${RUN}`],
    ],
  );
  const crossed = await call("POST", "/items/import", { items: [item([brand("IMO-2", "Bosch")], { name: `Bieleta ${RUN}` })] });
  assertRefused(crossed, 409, "importConflict");
});

// Creates an item that fits three vehicles, one of any model of its brand, and checks they come back in order and the
// filters by a vehicle brand and by a vehicle model find it by any of them; that a vehicle twice, written otherwise,
// and Universal among others are refused with 400; and that an edit replaces the list.
test("API: an item fits several vehicles and is found by each one", async () => {
  const vehicles = [
    { vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `X12 ${RUN}` },
    { vehicleBrand: `Puma ${RUN}`, vehicleModel: `GTE ${RUN}` },
    { vehicleBrand: `Miura ${RUN}` },
  ];
  const created = await call("POST", "/items", item([brand("VE-1", "Cofap")], { name: `Lanterna ${RUN}`, vehicles }));
  assert.equal(created.statusCode, 201);
  assert.deepEqual(created.json().vehicles, [
    { vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `X12 ${RUN}`, firstYear: null, lastYear: null, generationNumber: null, version: null },
    { vehicleBrand: `Puma ${RUN}`, vehicleModel: `GTE ${RUN}`, firstYear: null, lastYear: null, generationNumber: null, version: null },
    { vehicleBrand: `Miura ${RUN}`, vehicleModel: null, firstYear: null, lastYear: null, generationNumber: null, version: null },
  ]);
  /** The names of this run's items a list query finds. */
  const names = async (query: string) =>
    ((await call("GET", `/items?q=${RUN}&${query}`)).json().items as Item[]).map((each) => each.name);
  assert.deepEqual(await names(`vehicleBrand=${encodeURIComponent(`Miura ${RUN}`)}`), [`Lanterna ${RUN}`]);
  assert.deepEqual(await names(`vehicleModel=${encodeURIComponent(`Puma ${RUN}|GTE ${RUN}`)}`), [`Lanterna ${RUN}`]);
  assert.deepEqual(await names(`vehicleModel=${encodeURIComponent(`Gurgel ${RUN}|GTE ${RUN}`)}`), []);

  const twice = item([brand("VE-2", "Cofap")], { vehicles: [vehicles[0], { vehicleBrand: ` gurgel ${RUN}`, vehicleModel: `x12 ${RUN}` }] });
  assertRefused(await call("POST", "/items", twice), 400, "invalid");
  const universal = item([brand("VE-3", "Cofap")], { vehicles: [{ vehicleBrand: "Universal" }, vehicles[2]] });
  assertRefused(await call("POST", "/items", universal), 400, "invalid");

  const edited = await call("PATCH", `/items/${created.json().id}`, { vehicles: [vehicles[2]] });
  assert.deepEqual(edited.json().vehicles, [{ vehicleBrand: `Miura ${RUN}`, vehicleModel: null, firstYear: null, lastYear: null, generationNumber: null, version: null }]);
  assert.equal(await prisma.itemVehicle.count({ where: { itemId: created.json().id } }), 1);
});

// Creates an item that fits one model in two generations, one still made, each with its version, and checks they come
// back with their years, numbers and versions, and that the Catalog now holds them: its generations named "G1" and "G2"
// with their versions. The filters by generation and version find it; a last year before the first, or a version
// without a generation, is refused with 400. A version renamed and a generation's years changed in the Catalog show on
// the item; deleting the version, the generation, the model or the brand while the item uses them is refused with
// 409; and an edit that leaves them out clears them.
test("API: a vehicle keeps its generation and version, and is found by them", async () => {
  const vehicles = [
    { vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `BR-800 ${RUN}`, firstYear: 1988, lastYear: 1991, version: "sl" },
    { vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `BR-800 ${RUN}`, firstYear: 2019, lastYear: null, version: "Supermini" },
  ];
  const created = await call("POST", "/items", item([brand("GE-1", "Cofap")], { name: `Farol ${RUN}`, vehicles }));
  assert.equal(created.statusCode, 201);
  assert.deepEqual(created.json().vehicles, [
    { vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `BR-800 ${RUN}`, firstYear: 1988, lastYear: 1991, generationNumber: 1, version: "Sl" },
    { vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `BR-800 ${RUN}`, firstYear: 2019, lastYear: null, generationNumber: 2, version: "Supermini" },
  ]);
  const catalog = catalogSchema.parse((await call("GET", "/catalog")).json());
  const brandNode = catalog.brands.find((each) => each.name === `Gurgel ${RUN}`)!;
  const [first, second] = brandNode.models.find((each) => each.name === `BR-800 ${RUN}`)!.generations;
  assert.deepEqual(
    [first, second].map((each) => [each.name, each.firstYear, each.lastYear, each.versions.map((version) => version.name)]),
    [
      ["G1", 1988, 1991, ["Sl"]],
      ["G2", 2019, null, ["Supermini"]],
    ],
  );
  /** The names of this run's items a list query finds. */
  const names = async (query: string) =>
    ((await call("GET", `/items?q=${RUN}&${query}`)).json().items as Item[]).map((each) => each.name);
  assert.deepEqual(await names("generation=1988-1991"), [`Farol ${RUN}`]);
  assert.deepEqual(await names("generation=2019-"), [`Farol ${RUN}`]);
  assert.deepEqual(await names("generation=1988-1990"), []);
  assert.deepEqual(await names("version=Supermini"), [`Farol ${RUN}`]);
  const backwards = item([brand("GE-2", "Cofap")], { vehicles: [{ ...vehicles[0], firstYear: 1991, lastYear: 1988 }] });
  assertRefused(await call("POST", "/items", backwards), 400, "invalid");
  const loose = item([brand("GE-3", "Cofap")], { vehicles: [{ vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `BR-800 ${RUN}`, version: "Sl" }] });
  assertRefused(await call("POST", "/items", loose), 400, "invalid");

  await call("PATCH", `/catalog/versions/${first.versions[0].id}`, { name: "SL Turbo" });
  await call("PATCH", `/catalog/generations/${first.id}`, { name: "G1", firstYear: 1988, lastYear: 1992 });
  const changed = ((await call("GET", `/items?q=${RUN}`)).json().items as Item[]).find((each) => each.id === created.json().id)!.vehicles[0];
  assert.deepEqual([changed.firstYear, changed.lastYear, changed.version], [1988, 1992, "SL Turbo"]);
  assert.deepEqual(await names("generation=1988-1992"), [`Farol ${RUN}`]);
  for (const used of [`versions/${first.versions[0].id}`, `generations/${first.id}`, `models/${brandNode.models[0].id}`, `brands/${brandNode.id}`]) {
    assert.equal((await call("DELETE", `/catalog/${used}`)).statusCode, 409, used);
  }
  const edited = await call("PATCH", `/items/${created.json().id}`, { vehicles: [{ vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `BR-800 ${RUN}` }] });
  assert.deepEqual(edited.json().vehicles, [{ vehicleBrand: `Gurgel ${RUN}`, vehicleModel: `BR-800 ${RUN}`, firstYear: null, lastYear: null, generationNumber: null, version: null }]);
});

// Creates an item with a material and a short description and checks they come back with a capital letter; that a
// description past 30 characters is refused with 400; and that an edit sending them empty clears them.
test("API: an item keeps its material and short description, and an edit clears them", async () => {
  const created = await call("POST", "/items", item([brand("MD-1", "Sabó")], { name: `Junta ${RUN}`, material: "cortiça", description: "com furo extra" }));
  assert.equal(created.statusCode, 201);
  assert.deepEqual([created.json().material, created.json().description], ["Cortiça", "Com furo extra"]);
  const long = await call("POST", "/items", item([brand("MD-2", "Sabó")], { description: "x".repeat(31) }));
  assertRefused(long, 400, "invalid");
  const edited = await call("PATCH", `/items/${created.json().id}`, { material: "", description: "" });
  assert.deepEqual([edited.json().material, edited.json().description], [null, null]);
});

// Duplicates an item with a photo, copying it twice into the copy's brand, and checks the copies are new photos with
// files of their own, which stay once the first item is deleted, and that a photo that doesn't exist is refused.
test("API: a duplicated item's photos are copies with files of their own", async () => {
  const first = (await call("POST", "/items", item([brand("DP-1", "Cobreq")]))).json();
  const photo = (await sendPhoto(first.id, first.brands[0].id)).json().brands[0].photos[0];
  const copy = (await call("POST", "/items", item([brand("DP-2", "Cobreq")]))).json();

  const copied = await copyPhotos(copy.id, copy.brands[0].id, [photo.id, photo.id]);
  assert.equal(copied.statusCode, 200);
  const rows = await prisma.itemPhoto.findMany({ where: { brandId: copy.brands[0].id }, orderBy: { position: "asc" } });
  assert.equal(rows.length, 2);
  assert.equal(rows.some((row) => row.id === photo.id), false);
  const [source] = await prisma.itemPhoto.findMany({ where: { id: photo.id } });
  const files = rows.flatMap((row) => [row.file, row.thumbFile]);
  assert.equal(new Set([...files, source.file, source.thumbFile]).size, 6);

  assert.equal((await call("DELETE", `/items/${first.id}`)).statusCode, 204);
  await Promise.all(files.map((file) => access(path.join(process.env.PHOTOS_DIR!, file))));
  const unknown = await copyPhotos(copy.id, copy.brands[0].id, [first.id]);
  assertRefused(unknown, 400, "photosInvalid");
  assert.deepEqual(unknown.json().details, [{ field: "photos", message: "Copied photos must be saved photos." }]);
});

// Deletes an item whose brand has a photo, and checks the item, its brands and its photos are gone.
test("API: an item is deleted with its brands and their photos", async () => {
  const found = await find("bp2");
  assert.equal((await sendPhoto(found.id, found.brands[0].id)).statusCode, 200);
  assert.equal((await call("DELETE", `/items/${found.id}`)).statusCode, 204);
  assert.equal(await prisma.itemBrand.count({ where: { itemId: found.id } }), 0);
  assert.equal(await prisma.itemPhoto.count({ where: { brand: { itemId: found.id } } }), 0);
});

// Steps one brand of an item of two up and down and checks each answer has the brand's new quantity and the item's
// sum; that a step below 0 or past a million is refused with 409 and changes nothing; that a brand of another item, or
// of no item, is refused with 404; and that a step moves the brand and the item on in the change feed.
test("API: a quantity step adds to the brand and the item's sum, between 0 and a million", async () => {
  const created = (await call("POST", "/items", item([brand("ST-1", "Cobreq", { quantity: 2 }), brand("ST-2", "Bosch", { quantity: 3 })]))).json();
  const other = (await call("POST", "/items", item([brand("ST-3", "Cobreq", { quantity: 1 })]))).json();
  const [first, second] = created.brands;
  const step = (itemId: string, brandId: string, delta: number) => call("POST", `/items/${itemId}/brands/${brandId}/quantity`, { delta });
  const versions = await prisma.itemBrand.findUniqueOrThrow({ where: { id: first.id }, select: { syncVersion: true } });

  const up = await step(created.id, first.id, 2);
  assert.equal(up.statusCode, 200);
  assert.deepEqual([up.json().brands[0].quantity, up.json().brands[1].quantity, up.json().quantity], [4, 3, 7]);
  const down = await step(created.id, second.id, -3);
  assert.deepEqual([down.json().brands[1].quantity, down.json().quantity], [0, 4]);
  const stepped = await prisma.itemBrand.findUniqueOrThrow({ where: { id: first.id }, select: { syncVersion: true } });
  assert.ok(stepped.syncVersion > versions.syncVersion);

  assertRefused(await step(created.id, second.id, -1), 409, "quantityOutOfRange");
  assertRefused(await step(created.id, first.id, 1_000_000 - 3), 409, "quantityOutOfRange");
  assert.equal((await find("st1")).quantity, 4);
  assertRefused(await step(created.id, other.brands[0].id, 1), 404, "brandNotFound");
  assertRefused(await step(other.id, first.id, 1), 404, "brandNotFound");
  assertRefused(await step(randomUUID(), first.id, 1), 404, "itemNotFound");
  assert.equal((await find("st3")).quantity, 1);
});

// Creates an item with fields to check on its two brands and checks they come back, the filter finds it, and an edit
// that says nothing of them keeps them, as does one of its stock; that confirming a brand's code takes only that mark,
// the name's goes from both brands, and confirming again changes nothing; that the brand moves on in the change feed; and
// that a brand of another item, or an item that isn't there, is refused with 404.
test("API: a brand's fields to check are kept until each one is confirmed", async () => {
  const created = (
    await call("POST", "/items", item([brand("CK-1", "Cobreq", { check: ["code", "name"] }), brand("CK-2", "Bosch", { check: ["name", "color"] })]))
  ).json() as Item;
  const other = (await call("POST", "/items", item([brand("CK-3", "Cobreq")]))).json() as Item;
  const [first, second] = created.brands;
  const checks = (from: Item) => from.brands.map((each) => each.check);
  assert.deepEqual(checks(created), [["name", "code"], ["name", "color"]]);
  assert.deepEqual(checks(other), [undefined]);
  const filtered = (await call("GET", "/items?status=check")).json().items as Item[];
  assert.deepEqual(filtered.filter((each) => [created.id, other.id].includes(each.id)).map((each) => each.id), [created.id]);

  const kept = created.brands.map(({ id, partBrand, code, unitPriceCents }) => ({ id, partBrand, code, unitPriceCents }));
  assert.deepEqual(checks((await call("PATCH", `/items/${created.id}`, { minQuantity: 1, brands: kept })).json()), checks(created));

  const confirm = (itemId: string, brandId: string, field: string) => call("POST", `/items/${itemId}/brands/${brandId}/confirm`, { field });
  const before = await prisma.itemBrand.findUniqueOrThrow({ where: { id: first.id }, select: { syncVersion: true } });
  const code = await confirm(created.id, first.id, "code");
  assert.equal(code.statusCode, 200);
  assert.deepEqual(checks(code.json()), [["name"], ["name", "color"]]);
  const after = await prisma.itemBrand.findUniqueOrThrow({ where: { id: first.id }, select: { syncVersion: true } });
  assert.ok(after.syncVersion > before.syncVersion);
  assert.deepEqual(checks((await confirm(created.id, second.id, "name")).json()), [undefined, ["color"]]);
  assert.deepEqual(checks((await confirm(created.id, first.id, "code")).json()), [undefined, ["color"]]);

  assertRefused(await confirm(created.id, other.brands[0].id, "code"), 404, "brandNotFound");
  assertRefused(await confirm(randomUUID(), first.id, "code"), 404, "itemNotFound");
  const cleared = kept.map((each) => ({ ...each, check: [] }));
  assert.deepEqual(checks((await call("PATCH", `/items/${created.id}`, { brands: cleared })).json()), [undefined, undefined]);
});

// Confirms every field of a brand at once, as quick presses and two devices can, and checks none comes back.
test("API: fields confirmed at once all stay confirmed", async () => {
  const fields = ["name", "partBrand", "code", "color", "quantity", "location", "description"];
  const created = (await call("POST", "/items", item([brand("CK-4", "Cobreq", { check: fields }), brand("CK-5", "Bosch", { check: ["code"] })]))).json() as Item;
  const answers = await Promise.all(
    fields.map((field) => call("POST", `/items/${created.id}/brands/${created.brands[0].id}/confirm`, { field })),
  );
  assert.deepEqual(answers.map((answer) => answer.statusCode), Array(fields.length).fill(200));
  assert.deepEqual((await find("ck4")).brands.map((each) => each.check), [undefined, ["code"]]);
});

// Imports an item with fields to check, then the same code from a file without the column, which keeps them, and from
// one whose column is empty, which clears them.
test("API: an import sets the fields to check, and a file without the column keeps them", async () => {
  const send = async (fields: object) => {
    const imported = await call("POST", "/items/import", { items: [item([brand("CK-6", "Cobreq", fields)])] });
    assert.equal(imported.statusCode, 200);
    return (await find("ck6")).brands[0].check;
  };
  assert.deepEqual(await send({ check: ["quantity", "location"] }), ["quantity", "location"]);
  assert.deepEqual(await send({}), ["quantity", "location"]);
  assert.equal(await send({ check: [] }), undefined);
});

// Sends 20 steps of +1 and 5 of −1 on the same brand at once, as fast taps and two devices can, and checks every one
// counts: the brand ends 15 up, and the item's sum with it.
test("API: quantity steps sent at once all count", async () => {
  const created = (await call("POST", "/items", item([brand("ST-4", "Cobreq", { quantity: 10 }), brand("ST-5", "Bosch", { quantity: 1 })]))).json();
  const [first, second] = created.brands;
  const deltas = [...Array(20).fill(1), ...Array(5).fill(-1)];
  const steps = deltas.map((delta, index) =>
    call("POST", `/items/${created.id}/brands/${index % 7 === 0 ? second.id : first.id}/quantity`, { delta: index % 7 === 0 ? 1 : delta }),
  );
  const answers = await Promise.all(steps);
  assert.deepEqual(
    answers.map((answer) => answer.statusCode),
    Array(deltas.length).fill(200),
  );
  const found = await find("st4");
  const moved = deltas.filter((_, index) => index % 7 !== 0).reduce((sum, delta) => sum + delta, 0);
  const plus = deltas.filter((_, index) => index % 7 === 0).length;
  assert.deepEqual([found.brands[0].quantity, found.brands[1].quantity, found.quantity], [10 + moved, 1 + plus, 11 + moved + plus]);
});

// Edits 20 items and logs in 10 times at once, as the phone and the desktop app can, and checks every request goes
// through: on SQLite, writes wait for each other instead of failing as busy.
test("API: concurrent edits and logins all go through", async () => {
  const found = await find("bp3");
  const edits = Array.from({ length: 20 }, (_, index) => call("PATCH", `/items/${found.id}`, { minQuantity: index }));
  const proofs = await Promise.all(Array.from({ length: 10 }, () => testProof(app, DEVICE)));
  const logins = proofs.map((device) =>
    app.inject({ method: "POST", url: "/sessions", payload: { username: USER.username, password: USER.password, device }, remoteAddress: "10.0.0.9" }),
  );
  const answers = await Promise.all([...edits, ...logins]);
  assert.deepEqual(
    answers.map((answer) => answer.statusCode),
    [...Array(20).fill(200), ...Array(10).fill(200)],
  );
  const tokens = answers.slice(20).map((answer) => hashToken(answer.json().token));
  await prisma.session.deleteMany({ where: { tokenHash: { in: tokens } } });
});
