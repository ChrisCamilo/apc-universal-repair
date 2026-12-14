import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { brandMark, catalogSchema } from "@apc/domain/catalog";
import { optionKey } from "@apc/domain/items";
import { TEST_CATALOG_DATA } from "@apc/domain/test-catalog";
import { STARTING_VEHICLE_BRANDS } from "@apc/domain/vehicle-lists";
import { TEST_USERS } from "@apc/domain/test-users";
import { buildApp } from "../../app.js";
import { prisma } from "../../db/client.js";
import { testDevice, testProof } from "../../devices/testDevices.js";
import { assertRefused } from "../../http/testReplies.js";

// The catalog against a real database (`pnpm --filter @apc/api test:db`), migrated and seeded, on PostgreSQL or
// SQLite: it holds the catalog a new database starts with, which its migrations inserted, and the vehicle brands and
// models it has are kept in the Inventory's lists, where deleting one takes it out of the catalog; a brand is added and
// deleted, and the levels of its tree are added, renamed, moved and deleted, a period kept inside its generation's years.
// Each run uses its own names, removed at the end.

const app = buildApp();
/** Tells this run's list names apart from the seed's and other runs'. */
const RUN = randomBytes(3).toString("hex").toUpperCase();
const USER = TEST_USERS[0];
/** The token of this file's session. */
let token = "";
/** The device the tests log in from, authorized as it logs in from the server's computer. */
const DEVICE = await testDevice();

before(async () => {
  const login = await app.inject({
    method: "POST",
    url: "/sessions",
    payload: { username: USER.username, password: USER.password, device: await testProof(app, DEVICE) },
  });
  token = login.json().token;
});

after(async () => {
  await prisma.catalogModel.deleteMany({ where: { vehicleModel: { name: { contains: RUN } } } });
  await prisma.catalogBrand.deleteMany({ where: { brand: { name: { contains: RUN } } } });
  await prisma.vehicleModel.deleteMany({ where: { name: { contains: RUN } } });
  await prisma.brand.deleteMany({ where: { name: { contains: RUN } } });
  await prisma.device.deleteMany({ where: { publicKey: await DEVICE.publicKey() } });
  await app.close();
  await prisma.$disconnect();
});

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

/** A researched vehicle's generations, as docs/catalog-research/catalog-vehicles.json has them. */
type ResearchedModel = { name: string; generations: { name: string; firstYear: number; lastYear: number | null }[] };
/** The vehicles researched for the Catalog, which a migration added to it (20261202000000_catalog_vehicles). */
const RESEARCH = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "..", "..", "..", "..", "..", "docs", "catalog-research", "catalog-vehicles.json"), "utf8"),
) as { brands: { name: string; models: ResearchedModel[] }[] };
/** The generation names in words the researched vehicles' migration turned into G1, G2…, in their order. */
const ORDINALS = ["Primeira", "Segunda", "Terceira", "Quarta", "Quinta", "Sexta", "Sétima", "Oitava"];

/**
 * Names a sample generation as the Catalog holds it: "Segunda geração" is G2.
 * @param name The name in the sample catalog.
 * @returns The name held.
 */
function renamed(name: string): string {
  const place = ORDINALS.indexOf(name.replace(/ geração$/, ""));
  return place < 0 ? name : `G${place + 1}`;
}

/**
 * Finds a model among the researched vehicles.
 * @param brand The brand's name.
 * @param model The model's name.
 * @returns The researched model, if it was researched.
 */
function researchedOf(brand: string, model: string): ResearchedModel | undefined {
  return RESEARCH.brands.find((each) => optionKey(each.name) === optionKey(brand))?.models.find((each) => optionKey(each.name) === optionKey(model));
}

/**
 * Keeps, in each list of a tree, only the nodes another tree has, by id, so a tree the researched vehicles added to
 * compares with the sample's.
 * @param held The tree as the API answers it.
 * @param like The tree whose nodes to keep.
 * @returns The held tree with only those nodes, missing ones as undefined.
 */
function trimmed(held: unknown, like: unknown): unknown {
  if (Array.isArray(like)) {
    return like.map((each: { id: string }) => trimmed((held as { id: string }[]).find((node) => node.id === each.id), each));
  }
  if (held && like && typeof like === "object") {
    return Object.fromEntries(Object.entries(held).map(([key, value]) => [key, key in like ? trimmed(value, (like as Record<string, unknown>)[key]) : value]));
  }
  return held;
}

/**
 * Lists a brand's researched models that the lists didn't have, which their migrations add at the end of the brand
 * (the Prisma, 20261214000000_catalog_prisma).
 * @param brand The brand's name.
 * @param known The brand's models the Catalog has before them.
 * @returns Their names, in the research's order.
 */
function unlistedResearch(brand: string, known: readonly string[]): string[] {
  const models = RESEARCH.brands.find((each) => optionKey(each.name) === optionKey(brand))?.models ?? [];
  return models.map((model) => model.name).filter((name) => !known.some((each) => optionKey(each) === optionKey(name)));
}

// Loads the catalog and checks it is the starting one: the sample catalog's brands first, each by the id of its vehicle
// brand in the lists, with their models, generations (named G1, G2…), versions, years and engines with their sheets, ids
// included, and then each brand's other listed models; then the other listed brands in the list's order, with their
// letters and their models. A listed model has an empty tree unless it was researched: then it has the researched
// generations, and a sample model researched keeps its tree among them, its generations widened to the researched years.
// A researched model the lists lacked (the Prisma) comes after its brand's other models.
test("API: the catalog holds the one a new database starts with", async () => {
  const answer = await call("GET", "/catalog");
  assert.equal(answer.statusCode, 200);
  const catalog = catalogSchema.parse(answer.json());
  const listedOf = (name: string) => STARTING_VEHICLE_BRANDS.find((brand) => optionKey(brand.name) === optionKey(name));
  const sample = TEST_CATALOG_DATA.brands;
  const others = STARTING_VEHICLE_BRANDS.filter((brand) => !sample.some((each) => optionKey(each.name) === optionKey(brand.name)));
  assert.deepEqual(
    catalog.brands.map((brand) => [brand.name, brand.mark]),
    [...sample.map((brand) => [brand.name, brand.mark]), ...others.map((brand) => [brand.name, brandMark(brand.name)])],
  );
  /** The names of a listed model's generations: the researched ones, or none. */
  const generationsOf = (brand: string, model: string) => (researchedOf(brand, model)?.generations.map((generation) => generation.name) ?? []).sort();
  for (const [index, brand] of sample.entries()) {
    const held = catalog.brands[index];
    const listed = (listedOf(brand.name)?.models ?? []).filter((model) => !brand.models.some((each) => optionKey(each.name) === optionKey(model)));
    const extra = [...listed, ...unlistedResearch(brand.name, [...brand.models.map((model) => model.name), ...listed])];
    for (const [place, model] of brand.models.entries()) {
      const researched = researchedOf(brand.name, model.name);
      const expected = {
        ...model,
        generations: model.generations.map((generation) => {
          const name = renamed(generation.name);
          const twin = researched?.generations.find((each) => each.name === name);
          const widened = twin && {
            firstYear: Math.min(generation.firstYear, twin.firstYear),
            lastYear: generation.lastYear === null || twin.lastYear === null ? null : Math.max(generation.lastYear, twin.lastYear),
          };
          return { ...generation, name, ...widened };
        }),
      };
      if (!researched) {
        assert.deepEqual(held.models[place], expected);
        continue;
      }
      assert.deepEqual(trimmed(held.models[place], expected), expected);
      assert.deepEqual(
        held.models[place].generations.map((generation) => generation.name).sort(),
        [...new Set([...expected.generations.map((generation) => generation.name), ...generationsOf(brand.name, model.name)])].sort(),
      );
    }
    assert.deepEqual(
      held.models.slice(brand.models.length).map((model) => [model.name, model.generations.map((generation) => generation.name).sort()]),
      extra.map((model) => [model, generationsOf(brand.name, model)]),
    );
  }
  for (const [index, brand] of others.entries()) {
    assert.deepEqual(
      catalog.brands[sample.length + index].models.map((model) => [model.name, model.generations.map((generation) => generation.name).sort()]),
      [...brand.models, ...unlistedResearch(brand.name, brand.models)].map((model) => [model, generationsOf(brand.name, model)]),
    );
  }
});

// Lists the vehicle brands and models and checks the catalog's are marked; checks a catalog brand items use can't be
// deleted, while a model of this run isn't marked and merges into a catalog model; then deletes a catalog model
// and a catalog brand of this run no item uses from the lists, and checks they leave the catalog too.
test("API: the catalog's vehicle brands and models are kept in the lists, and leave the catalog when deleted there", async () => {
  const brands: { id: string; name: string; inCatalog: boolean }[] = (await call("GET", "/vehicle-brands")).json();
  const ford = brands.find((brand) => brand.name === "Ford")!;
  assert.equal(ford.inCatalog, true);
  assert.equal(brands.find((brand) => brand.name === "Universal")?.inCatalog, false);
  const models: { id: string; name: string; vehicleBrandId: string; inCatalog: boolean }[] = (await call("GET", "/vehicle-models")).json();
  const corcel = models.find((model) => model.name === "Corcel" && model.vehicleBrandId === ford.id)!;
  assert.equal(corcel.inCatalog, true);

  const fordInUse = await call("DELETE", `/vehicle-brands/${ford.id}`);
  assertRefused(fordInUse, 409, "entryInUse");
  assert.ok(fordInUse.json().details[0].itemCount > 0);

  const created = await call("POST", "/vehicle-models", { name: `Pampa ${RUN}`, vehicleBrandId: ford.id });
  assert.equal(created.json().inCatalog, false);
  assert.equal((await call("POST", `/vehicle-models/${created.json().id}/merge`, { into: corcel.id })).statusCode, 200);

  const lada = await addedBrand(`Lada ${RUN}`);
  await call("POST", `/catalog/brands/${lada}/models`, { name: `Niva ${RUN}` });
  await call("POST", `/catalog/brands/${lada}/models`, { name: `Samara ${RUN}` });
  const [niva, samara] = (await prisma.vehicleModel.findMany({ where: { brandId: lada }, orderBy: { name: "asc" } })).map((model) => model.id);
  assert.equal((await call("DELETE", `/vehicle-models/${niva}`)).statusCode, 204);
  assert.equal(await prisma.catalogModel.count({ where: { vehicleModelId: niva } }), 0);
  assert.equal(await prisma.vehicleModel.count({ where: { id: niva } }), 0);
  assert.equal((await call("DELETE", `/vehicle-brands/${lada}`)).statusCode, 204);
  assert.equal(await prisma.catalogBrand.count({ where: { brandId: lada } }), 0);
  assert.equal(await prisma.catalogModel.count({ where: { vehicleModelId: samara } }), 0);
  assert.equal(await prisma.brand.count({ where: { id: lada } }), 0);
});

// Adds a brand of this run with a model and a generation under it, deletes the brand from the catalog, and checks its
// tree goes with it while its vehicle brand and model stay in the lists; deleting it again is not found.
test("API: a brand is deleted from the catalog with its models' trees", async () => {
  const brand = await addedBrand(`Seat ${RUN}`);
  await call("POST", `/catalog/brands/${brand}/models`, { name: `Ibiza ${RUN}` });
  const model = catalogSchema.parse((await call("GET", "/catalog")).json()).brands.find((each) => each.id === brand)!.models[0];
  await call("POST", `/catalog/models/${model.id}/generations`, { name: "Primeira", firstYear: 1993, lastYear: 2002 });

  const deleted = await call("DELETE", `/catalog/brands/${brand}`);
  assert.equal(deleted.statusCode, 200);
  assert.equal(catalogSchema.parse(deleted.json()).brands.some((each) => each.id === brand), false);
  assert.equal(await prisma.catalogModel.count({ where: { id: model.id } }), 0);
  assert.equal(await prisma.catalogGeneration.count({ where: { modelId: model.id } }), 0);
  assert.ok(await prisma.brand.findUnique({ where: { id: brand } }));
  assert.equal(await prisma.vehicleModel.count({ where: { brandId: brand } }), 1);
  assertRefused(await call("DELETE", `/catalog/brands/${brand}`), 404, "nodeNotFound");
});

// Adds a brand of this run, and checks it joins the lists and ends the rail with its letters, and that adding it again
// is refused; adds a model under it, then a generation, a version and a period down from it, and checks a second model
// of the same name or the same period again is refused while an overlapping period is taken, a generation or a period
// whose last year comes first is rejected, and a parent that isn't there is not found.
test("API: a brand and the levels of its tree are added", async () => {
  const added = await call("POST", "/catalog/brands", { name: `renault ${RUN}` });
  assert.equal(added.statusCode, 201);
  const brand = catalogSchema.parse(added.json()).brands.at(-1)!;
  assert.deepEqual([brand.name, brand.mark, brand.models], [`Renault ${RUN}`, `R${RUN[0]}`, []]);
  assert.ok(await prisma.brand.findUnique({ where: { id: brand.id } }));
  assertRefused(await call("POST", "/catalog/brands", { name: `RENAULT ${RUN}` }), 409, "brandInCatalog");

  const model = (await call("POST", `/catalog/brands/${brand.id}/models`, { name: `clio ${RUN}` })).json();
  const clio = catalogSchema.parse(model).brands.at(-1)!.models[0];
  assert.equal(clio.name, `Clio ${RUN}`);
  assertRefused(await call("POST", `/catalog/brands/${brand.id}/models`, { name: `Clio ${RUN}` }), 409, "modelInCatalog");

  const backwards = await call("POST", `/catalog/models/${clio.id}/generations`, { name: "Primeira geração", firstYear: 1999, lastYear: 1990 });
  assertRefused(backwards, 400, "invalid");
  const withGeneration = await call("POST", `/catalog/models/${clio.id}/generations`, { name: "primeira geração", firstYear: 1990, lastYear: null });
  const generation = catalogSchema.parse(withGeneration.json()).brands.at(-1)!.models[0].generations[0];
  assert.deepEqual([generation.name, generation.firstYear, generation.lastYear], ["Primeira geração", 1990, null]);
  const withVersion = await call("POST", `/catalog/generations/${generation.id}/versions`, { name: "RT" });
  const version = catalogSchema.parse(withVersion.json()).brands.at(-1)!.models[0].generations[0].versions[0];
  const year = await call("POST", `/catalog/versions/${version.id}/years`, { year: 1996, lastYear: 1999 });
  assert.equal(year.statusCode, 201);
  const period = catalogSchema.parse(year.json()).brands.at(-1)!.models[0].generations[0].versions[0].years[0];
  assert.deepEqual([period.year, period.lastYear], [1996, 1999]);
  assertRefused(await call("POST", `/catalog/versions/${version.id}/years`, { year: 1996, lastYear: 1999 }), 409, "periodTaken");
  assert.equal((await call("POST", `/catalog/versions/${version.id}/years`, { year: 1996, lastYear: 1997 })).statusCode, 201);
  assertRefused(await call("POST", `/catalog/versions/${version.id}/years`, { year: 2000, lastYear: 1999 }), 400, "invalid");
  assertRefused(await call("POST", `/catalog/versions/${randomUUID()}/years`, { year: 1997, lastYear: 1997 }), 404, "nodeNotFound");
});

// Builds a model with three generations, then renames the model, a generation with its years, a version and a period,
// moves the last generation up twice and once more past the top, and checks each change and the order the catalog
// answers; a rename to another model's name, or to a period the version has, is refused.
test("API: the levels of a tree are renamed and moved", async () => {
  const brand = await addedBrand(`Peugeot ${RUN}`);
  const tree = async () => catalogSchema.parse((await call("GET", "/catalog")).json()).brands.find((each) => each.id === brand)!;
  await call("POST", `/catalog/brands/${brand}/models`, { name: `206 ${RUN}` });
  await call("POST", `/catalog/brands/${brand}/models`, { name: `306 ${RUN}` });
  const [model, other] = (await tree()).models;
  for (const name of ["Primeira", "Segunda", "Terceira"]) {
    await call("POST", `/catalog/models/${model.id}/generations`, { name, firstYear: 2000, lastYear: 2005 });
  }
  assertRefused(await call("PATCH", `/catalog/models/${model.id}`, { name: other.name }), 409, "modelTaken");
  await call("PATCH", `/catalog/models/${model.id}`, { name: `207 ${RUN}` });
  const generations = (await tree()).models[0].generations;
  await call("PATCH", `/catalog/generations/${generations[0].id}`, { name: "Fase 1", firstYear: 1998, lastYear: 2004 });
  await call("POST", `/catalog/generations/${generations[2].id}/move`, { direction: "up" });
  await call("POST", `/catalog/generations/${generations[2].id}/move`, { direction: "up" });
  assert.equal((await call("POST", `/catalog/generations/${generations[2].id}/move`, { direction: "up" })).statusCode, 200);
  const renamed = (await tree()).models[0];
  assert.equal(renamed.name, `207 ${RUN}`);
  assert.deepEqual(
    renamed.generations.map((each) => [each.name, each.firstYear, each.lastYear]),
    [
      ["Terceira", 2000, 2005],
      ["Fase 1", 1998, 2004],
      ["Segunda", 2000, 2005],
    ],
  );

  await call("POST", `/catalog/generations/${generations[1].id}/versions`, { name: "GTI" });
  const version = (await tree()).models[0].generations[2].versions[0];
  await call("PATCH", `/catalog/versions/${version.id}`, { name: "griffe" });
  await call("POST", `/catalog/versions/${version.id}/years`, { year: 2001, lastYear: 2001 });
  await call("POST", `/catalog/versions/${version.id}/years`, { year: 2002, lastYear: 2002 });
  const years = (await tree()).models[0].generations[2].versions[0].years;
  assertRefused(await call("PATCH", `/catalog/years/${years[1].id}`, { year: 2001, lastYear: 2001 }), 409, "periodTaken");
  await call("PATCH", `/catalog/years/${years[1].id}`, { year: 2003, lastYear: 2005 });
  const changed = (await tree()).models[0].generations[2].versions[0];
  assert.deepEqual([changed.name, changed.years.map((each) => [each.year, each.lastYear])], [
    "Griffe",
    [
      [2001, 2001],
      [2003, 2005],
    ],
  ]);
});

// Adds a generation of 1968–1974 with a version, and checks its periods stay inside its years, which count as inside:
// 1968–1974 and 1970 are added, while 1967–1975, 1975 and 1972–1975 are refused with 400, and so is a period changed to
// 1967–1970. Then changing the generation's years past its periods' (1969–1974, 1968–1973) is refused, while widening
// them, or leaving the last one empty, is taken.
test("API: a period stays inside its generation's years, and a generation keeps its periods'", async () => {
  const brand = await addedBrand(`Simca ${RUN}`);
  const tree = async () => catalogSchema.parse((await call("GET", "/catalog")).json()).brands.find((each) => each.id === brand)!;
  await call("POST", `/catalog/brands/${brand}/models`, { name: `Esplanada ${RUN}` });
  await call("POST", `/catalog/models/${(await tree()).models[0].id}/generations`, { name: "Primeira", firstYear: 1968, lastYear: 1974 });
  const generation = (await tree()).models[0].generations[0];
  await call("POST", `/catalog/generations/${generation.id}/versions`, { name: "GTX" });
  const version = (await tree()).models[0].generations[0].versions[0];
  /** Adds a period to the version and answers its status. */
  const add = async (year: number, lastYear: number) => (await call("POST", `/catalog/versions/${version.id}/years`, { year, lastYear })).statusCode;
  assert.deepEqual([await add(1968, 1974), await add(1970, 1970)], [201, 201]);
  const refused = await call("POST", `/catalog/versions/${version.id}/years`, { year: 1967, lastYear: 1975 });
  assert.deepEqual([refused.statusCode, refused.json().message], [400, "A period must stay inside its generation's years, 1968–1974."]);
  assert.deepEqual([await add(1975, 1975), await add(1972, 1975)], [400, 400]);
  const [whole] = (await tree()).models[0].generations[0].versions[0].years;
  assertRefused(await call("PATCH", `/catalog/years/${whole.id}`, { year: 1967, lastYear: 1970 }), 400, "periodOutside");
  assert.deepEqual(
    (await tree()).models[0].generations[0].versions[0].years.map((each) => [each.year, each.lastYear]),
    [
      [1968, 1974],
      [1970, 1970],
    ],
  );

  /** Changes the generation's years and answers its status. */
  const years = async (firstYear: number, lastYear: number | null) =>
    (await call("PATCH", `/catalog/generations/${generation.id}`, { name: "Primeira", firstYear, lastYear })).statusCode;
  assert.deepEqual([await years(1969, 1974), await years(1968, 1973)], [400, 400]);
  assert.deepEqual([await years(1966, 1976), await years(1968, null)], [200, 200]);
  const kept = (await tree()).models[0].generations[0];
  assert.deepEqual([kept.firstYear, kept.lastYear], [1968, null]);
});

// Deletes a generation with a version and a year under it, and checks they go with it, then deletes the model and
// checks its vehicle model stays in the lists; a node that isn't there is not found.
test("API: deleting a level of a tree takes what is under it", async () => {
  const brand = await addedBrand(`Citroën ${RUN}`);
  const tree = async () => catalogSchema.parse((await call("GET", "/catalog")).json()).brands.find((each) => each.id === brand)!;
  await call("POST", `/catalog/brands/${brand}/models`, { name: `Xsara ${RUN}` });
  const model = (await tree()).models[0];
  await call("POST", `/catalog/models/${model.id}/generations`, { name: "Primeira", firstYear: 1997, lastYear: 2006 });
  const generation = (await tree()).models[0].generations[0];
  await call("POST", `/catalog/generations/${generation.id}/versions`, { name: "VTS" });
  const version = (await tree()).models[0].generations[0].versions[0];
  await call("POST", `/catalog/versions/${version.id}/years`, { year: 2000, lastYear: 2000 });

  const deleted = await call("DELETE", `/catalog/generations/${generation.id}`);
  assert.equal(deleted.statusCode, 200);
  assert.deepEqual(catalogSchema.parse(deleted.json()).brands.find((each) => each.id === brand)!.models[0].generations, []);
  assert.equal(await prisma.catalogVersion.count({ where: { id: version.id } }), 0);
  assert.equal(await prisma.catalogYear.count({ where: { versionId: version.id } }), 0);

  const vehicleModel = (await prisma.catalogModel.findUniqueOrThrow({ where: { id: model.id } })).vehicleModelId;
  assert.equal((await call("DELETE", `/catalog/models/${model.id}`)).statusCode, 200);
  assert.deepEqual((await tree()).models, []);
  assert.ok(await prisma.vehicleModel.findUnique({ where: { id: vehicleModel } }));
  assertRefused(await call("DELETE", `/catalog/years/${randomUUID()}`), 404, "nodeNotFound");
});

// Adds an engine with its sheet to a year of this run, and checks it ends the year's engines with its name and sheet as
// sent; saves its sheet again and checks the change; a sheet out of range, or with no drive, is rejected, and a year or
// engine that isn't there is not found.
test("API: an engine is added with its sheet, and its sheet is saved again", async () => {
  const brand = await addedBrand(`Lada ${RUN}`);
  const tree = async () => catalogSchema.parse((await call("GET", "/catalog")).json()).brands.find((each) => each.id === brand)!;
  await call("POST", `/catalog/brands/${brand}/models`, { name: `Niva ${RUN}` });
  await call("POST", `/catalog/models/${(await tree()).models[0].id}/generations`, { name: "Primeira", firstYear: 1977, lastYear: null });
  await call("POST", `/catalog/generations/${(await tree()).models[0].generations[0].id}/versions`, { name: "4x4" });
  await call("POST", `/catalog/versions/${(await tree()).models[0].generations[0].versions[0].id}/years`, { year: 1991, lastYear: 1991 });
  const year = (await tree()).models[0].generations[0].versions[0].years[0];

  const sheet = { displacementDl: 16, cylinders: 4, drive: "ALL", summary: "  Tração integral permanente.  " };
  const added = await call("POST", `/catalog/years/${year.id}/engines`, sheet);
  assert.equal(added.statusCode, 201);
  const engine = catalogSchema.parse(added.json()).brands.find((each) => each.id === brand)!.models[0].generations[0].versions[0].years[0].engines[0];
  assert.deepEqual({ ...engine, id: undefined }, { id: undefined, displacementDl: 16, cylinders: 4, drive: "ALL", summary: "Tração integral permanente." });

  const saved = await call("PATCH", `/catalog/engines/${engine.id}`, { displacementDl: 17, cylinders: 4, drive: "ALL", summary: "" });
  assert.equal(saved.statusCode, 200);
  const engines = (await tree()).models[0].generations[0].versions[0].years[0].engines;
  assert.deepEqual(engines.map((each) => [each.id, each.displacementDl, each.summary]), [[engine.id, 17, ""]]);

  assertRefused(await call("POST", `/catalog/years/${year.id}/engines`, { ...sheet, cylinders: 0 }), 400, "invalid");
  assertRefused(await call("POST", `/catalog/years/${year.id}/engines`, { displacementDl: 16, cylinders: 4, summary: "" }), 400, "invalid");
  assertRefused(await call("POST", `/catalog/years/${randomUUID()}/engines`, sheet), 404, "nodeNotFound");
  assertRefused(await call("PATCH", `/catalog/engines/${randomUUID()}`, sheet), 404, "nodeNotFound");
});

/**
 * Adds a catalog brand of this run.
 * @param name Its name, with the run's mark.
 * @returns Its id, its vehicle brand's.
 */
async function addedBrand(name: string): Promise<string> {
  const added = await call("POST", "/catalog/brands", { name });
  return catalogSchema.parse(added.json()).brands.at(-1)!.id;
}
