import type { Page } from "@playwright/test";
import { API_ROUTES, type ApiRoute } from "@apc/domain/api-routes";
import { CATALOG_BRANDS_PATH, CATALOG_ENGINES_PATH, CATALOG_LEVEL_PATHS, CATALOG_PATH, catalogSchema, type CatalogData } from "@apc/domain/catalog";
import { itemSchema } from "@apc/domain/items";
import { ITEM_LIST_PATHS, type ListEntry } from "@apc/domain/lists";
import { TEST_TAGS } from "@apc/domain/test-tags";
import { TEST_USERS } from "@apc/domain/test-users";
import { ITEMS } from "./data/items.ts";
import { savedItem } from "./stubs/items.ts";
import { expect, test } from "./support/fixtures.ts";

// The web E2E's stand-ins (e2e/stubs/) against @apc/domain/api-routes, the list the API's server and the demo are
// checked against too: each route a stand-in answers is called here on the fixtures' page, and its body, for a status
// the list gives a schema to, is read by the API's own schema. So a route that changes what it answers, or leaves the
// list, fails here instead of leaving the specs green on an answer the API no longer gives. A route of the list is
// either called here or named in NOT_STOOD_IN, where the specs answer it themselves (writes to /items, through
// savedItem), never call (devices, pairing, sync, photos) or check on the real API (health).

/** The routes no stand-in answers, by "METHOD path". */
const NOT_STOOD_IN = [
  // health.spec.ts reaches the real API through the dev server's proxy instead.
  "GET /health",
  "POST /sessions/pairing",
  "POST /pairings",
  "POST /devices/status",
  "GET /devices",
  "POST /devices/:id/authorize",
  "PATCH /devices/:id",
  "DELETE /devices/:id",
  "POST /items",
  "POST /items/import",
  "PATCH /items/:id",
  "DELETE /items/:id",
  "PUT /items/:id/brands/:brandId/photos",
  "GET /photos/:file",
  "GET /sync/changes",
  "POST /sync/operations",
];

/** An answer of a stand-in: its status and its JSON body, if it has one. */
type Answer = { status: number; body: unknown };
/** Calls the API from the page, with the first test user's token, sending a body as JSON. */
type Call = (method: string, path: string, body?: unknown) => Promise<Answer>;

/** A call that each stood-in route answers with success, by "METHOD path". */
const CALLS: Record<string, (call: Call) => Promise<Answer>> = {
  "GET /devices/challenge": (call) => call("GET", "/devices/challenge"),
  "POST /users": (call) => call("POST", "/users", { displayName: "Nova Oficina", username: "nova.oficina", email: "nova@oficina.test", password: "senha-da-nova", device: DEVICE }),
  "POST /sessions": (call) => call("POST", "/sessions", { username: TEST_USERS[0].username, password: TEST_USERS[0].password, device: DEVICE }),
  "DELETE /sessions/current": (call) => call("DELETE", "/sessions/current"),
  "PUT /users/me/inventory-tutorial": (call) => call("PUT", "/users/me/inventory-tutorial"),
  "GET /items": (call) => call("GET", "/items?page=1&pageSize=2"),
  "POST /items/:id/brands/:brandId/quantity": (call) => call("POST", `/items/${ITEMS[0].id}/brands/${ITEMS[0].brands[0].id}/quantity`, { delta: 1 }),
  "POST /items/:id/brands/:brandId/confirm": (call) => call("POST", `/items/${ITEMS[0].id}/brands/${ITEMS[0].brands[0].id}/confirm`, { field: "code" }),
  [`GET ${CATALOG_PATH}`]: (call) => call("GET", CATALOG_PATH),
  [`POST ${CATALOG_BRANDS_PATH}`]: (call) => call("POST", CATALOG_BRANDS_PATH, { name: "Renault" }),
  [`DELETE ${CATALOG_BRANDS_PATH}/:id`]: async (call) => call("DELETE", `${CATALOG_BRANDS_PATH}/${(await spare(call)).brand}`),
  [`POST ${CATALOG_BRANDS_PATH}/:id/models`]: async (call) => call("POST", `${CATALOG_BRANDS_PATH}/${(await spare(call)).brand}/models`, { name: "Samara" }),
  [`POST ${CATALOG_LEVEL_PATHS.model}/:id/generations`]: async (call) =>
    call("POST", `${CATALOG_LEVEL_PATHS.model}/${(await spare(call)).model}/generations`, { name: "Segunda", firstYear: 1994, lastYear: null }),
  [`POST ${CATALOG_LEVEL_PATHS.generation}/:id/versions`]: async (call) =>
    call("POST", `${CATALOG_LEVEL_PATHS.generation}/${(await spare(call)).generation}/versions`, { name: "1.7" }),
  [`POST ${CATALOG_LEVEL_PATHS.version}/:id/years`]: async (call) => call("POST", `${CATALOG_LEVEL_PATHS.version}/${(await spare(call)).version}/years`, { year: 1991, lastYear: 1992 }),
  [`POST ${CATALOG_LEVEL_PATHS.year}/:id/engines`]: async (call) =>
    call("POST", `${CATALOG_LEVEL_PATHS.year}/${(await spare(call)).year}/engines`, { displacementDl: 17, cylinders: 4, drive: "ALL", summary: "" }),
  [`PATCH ${CATALOG_LEVEL_PATHS.model}/:id`]: async (call) => call("PATCH", `${CATALOG_LEVEL_PATHS.model}/${(await spare(call)).model}`, { name: "Niva 4x4" }),
  [`PATCH ${CATALOG_LEVEL_PATHS.generation}/:id`]: async (call) =>
    call("PATCH", `${CATALOG_LEVEL_PATHS.generation}/${(await spare(call)).generation}`, { name: "Primeira série", firstYear: 1977, lastYear: null }),
  [`PATCH ${CATALOG_LEVEL_PATHS.version}/:id`]: async (call) => call("PATCH", `${CATALOG_LEVEL_PATHS.version}/${(await spare(call)).version}`, { name: "1.6 L" }),
  [`PATCH ${CATALOG_LEVEL_PATHS.year}/:id`]: async (call) => call("PATCH", `${CATALOG_LEVEL_PATHS.year}/${(await spare(call)).year}`, { year: 1990, lastYear: 1991 }),
  [`PATCH ${CATALOG_ENGINES_PATH}/:id`]: async (call) =>
    call("PATCH", `${CATALOG_ENGINES_PATH}/${(await spare(call)).engine}`, { displacementDl: 16, cylinders: 4, drive: "ALL", summary: "Quatro em linha." }),
  ...Object.fromEntries(
    (["model", "generation", "version", "year"] as const).flatMap((level) => [
      [`POST ${CATALOG_LEVEL_PATHS[level]}/:id/move`, async (call: Call) => call("POST", `${CATALOG_LEVEL_PATHS[level]}/${(await spare(call))[level]}/move`, { direction: "up" })],
      [`DELETE ${CATALOG_LEVEL_PATHS[level]}/:id`, async (call: Call) => call("DELETE", `${CATALOG_LEVEL_PATHS[level]}/${(await spare(call))[level]}`)],
    ]),
  ),
  ...Object.fromEntries(Object.values(ITEM_LIST_PATHS).flatMap((path) => Object.entries(listCalls(path)))),
};

/** What the logins send in place of a device's proof, which the stand-ins don't check. */
const DEVICE = { publicKey: "e2e-key", nonce: "e2e-nonce", signature: "e2e-signature" };

/** How many spare trees the test made, so each brand's name is new. */
let spares = 0;

/**
 * Adds a catalog brand with a tree down to an engine, so a change or a delete of any of its nodes leaves the rest of
 * the test catalog as it was.
 * @param call How to call the API.
 * @returns The ids of the brand, its model, generation, version, period and engine.
 */
async function spare(call: Call) {
  /** Adds under a node and reads the catalog it answers. */
  const add = async (path: string, body: object): Promise<CatalogData> => catalogSchema.parse((await call("POST", path, body)).body);
  spares += 1;
  const last = (catalog: CatalogData) => catalog.brands.at(-1)!;
  const brand = last(await add(CATALOG_BRANDS_PATH, { name: `Lada ${spares}` })).id;
  const model = last(await add(`${CATALOG_BRANDS_PATH}/${brand}/models`, { name: "Niva" })).models[0].id;
  const generation = last(await add(`${CATALOG_LEVEL_PATHS.model}/${model}/generations`, { name: "Primeira", firstYear: 1977, lastYear: null })).models[0].generations[0].id;
  const version = last(await add(`${CATALOG_LEVEL_PATHS.generation}/${generation}/versions`, { name: "1.6" })).models[0].generations[0].versions[0].id;
  const year = last(await add(`${CATALOG_LEVEL_PATHS.version}/${version}/years`, { year: 1990, lastYear: 1990 })).models[0].generations[0].versions[0].years[0].id;
  const engine = last(await add(`${CATALOG_LEVEL_PATHS.year}/${year}/engines`, { displacementDl: 16, cylinders: 4, drive: "ALL", summary: "" })).models[0].generations[0]
    .versions[0].years[0].engines[0].id;
  return { brand, model, generation, version, year, engine };
}

/**
 * Lists the calls of one of the item lists' routes: a new entry, and an unused one to rename, merge and delete.
 * @param path The list's path, e.g. "/categories".
 * @returns The calls, by "METHOD path".
 */
function listCalls(path: string): Record<string, (call: Call) => Promise<Answer>> {
  /** Creates an entry no item uses, a vehicle model under the first vehicle brand. */
  const create = async (call: Call, name: string) => {
    const brand = ((await call("GET", ITEM_LIST_PATHS.vehicleBrands)).body as ListEntry[])[0];
    return call("POST", path, path === ITEM_LIST_PATHS.vehicleModels ? { name, vehicleBrandId: brand.id } : { name });
  };
  /** Creates an entry no item uses and reads its id. */
  const created = async (call: Call, name: string) => ((await create(call, name)).body as ListEntry).id;
  return {
    [`GET ${path}`]: (call) => call("GET", path),
    [`POST ${path}`]: (call) => create(call, "Entrada nova"),
    [`PATCH ${path}/:id`]: async (call) => call("PATCH", `${path}/${await created(call, "Para renomear")}`, { name: "Entrada renomeada" }),
    [`POST ${path}/:id/merge`]: async (call) => call("POST", `${path}/${await created(call, "Para juntar")}/merge`, { into: await created(call, "Outra entrada") }),
    [`DELETE ${path}/:id`]: async (call) => call("DELETE", `${path}/${await created(call, "Para apagar")}`),
  };
}

/**
 * Names a route the way the failures list it.
 * @param route The route's method and path.
 * @returns E.g. "PATCH /items/:id".
 */
function named(route: Pick<ApiRoute, "method" | "path">): string {
  return `${route.method} ${route.path}`;
}

/**
 * Opens a blank page of the web app's address, which no server serves, so the page's calls to /api go to the
 * fixtures' stand-ins without loading the app, and returns how to call them.
 * @param page The fixtures' page.
 * @returns How to call the API from the page.
 */
async function blankPage(page: Page): Promise<Call> {
  await page.route("**/stand-ins", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Stand-ins</title>" }));
  await page.goto("/stand-ins");
  return (method, path, body) =>
    page.evaluate(
      async ([method, path, body, token]) => {
        const response = await fetch(`/api${path}`, {
          method,
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        return { status: response.status, body: text ? JSON.parse(text) : undefined };
      },
      [method, path, body, `token-${TEST_USERS[0].id}`] as const,
    );
}

test.use({ stock: { items: ITEMS } });

// Checks every route of the shared list is either called here or named as one no stand-in answers, so a route the API
// gains needs a stand-in or a reason, and that no call here is for a route the list no longer has.
test("Web: the stand-ins cover the routes of the shared list", { tag: [TEST_TAGS.setup] }, async () => {
  const listed = API_ROUTES.map(named);
  const ours = [...Object.keys(CALLS), ...NOT_STOOD_IN];
  expect({ missing: listed.filter((route) => !ours.includes(route)), notInApi: ours.filter((route) => !listed.includes(route)) }).toEqual({
    missing: [],
    notInApi: [],
  });
});

// Makes each stood-in route's call and checks a stand-in answers it with success, not the guard's 501, and that its
// body, for a status the shared list gives a schema to, is read by the API's own schema.
test("Web: the stand-ins answer each route with the API's bodies", { tag: [TEST_TAGS.setup] }, async ({ page }) => {
  const call = await blankPage(page);
  for (const route of API_ROUTES.filter((each) => CALLS[named(each)])) {
    await test.step(named(route), async () => {
      const { status, body } = await CALLS[named(route)](call);
      expect(status >= 200 && status < 300, `${named(route)} answered ${status}`).toBe(true);
      const schema = route.responses[status];
      if (schema) {
        expect(schema.safeParse(body).error?.issues ?? [], `${named(route)}: the body of ${status}`).toEqual([]);
      }
    });
  }
});

// Builds what the API answers for a create and an edit with savedItem, which the specs that write items answer with,
// and checks the API's item schema reads both.
test("Web: savedItem answers a create and an edit as the API's item", { tag: [TEST_TAGS.setup] }, async () => {
  const created = savedItem({ name: "Tensor da correia", category: "Motor", vehicles: [{ vehicleBrand: "Volkswagen", vehicleModel: "Gol" }], brands: [{ partBrand: "Cobreq", code: "nv-1", quantity: 3, unitPriceCents: 4990 }] });
  const edited = savedItem({ name: "Tensor renomeado" }, ITEMS[0]);
  expect(itemSchema.safeParse(created).error?.issues ?? []).toEqual([]);
  expect(itemSchema.safeParse(edited).error?.issues ?? []).toEqual([]);
});
