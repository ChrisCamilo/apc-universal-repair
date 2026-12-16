import { API_ROUTES, type ApiRoute } from "@apc/domain/api-routes";
import type { Device } from "@apc/domain/devices";
import { ITEM_LIST_PATHS } from "@apc/domain/lists";
import { TEST_TAGS } from "@apc/domain/test-tags";
import { testItem } from "@apc/domain/test-items";
import { TEST_USERS } from "@apc/domain/test-users";
import { expect, test } from "./support/fixtures.ts";

// The desktop E2E's stand-in API (stubApi.ts) against @apc/domain/api-routes, the list the API's server, the demo and
// the web E2E's stand-ins are checked against too: each route it answers is called here, and its body, for a status
// the list gives a schema to, is read by the API's own schema. So a route that changes what it answers, or leaves the
// list, fails here instead of leaving the desktop specs green on an answer the API no longer gives. A route of the
// list is either called here or named in NOT_STOOD_IN, which the desktop specs never call: they reach those through
// the server the app ships (bundled.spec.ts), or not at all.

/** The routes the stand-in API doesn't answer, by "METHOD path". */
const NOT_STOOD_IN = [
  "POST /users",
  "POST /sessions/pairing",
  "POST /pairings",
  "POST /devices/status",
  "PATCH /devices/:id",
  "POST /items",
  "POST /items/import",
  "PATCH /items/:id",
  "DELETE /items/:id",
  "PUT /items/:id/brands/:brandId/photos",
  "POST /items/:id/brands/:brandId/quantity",
  "POST /items/:id/brands/:brandId/confirm",
  "GET /photos/:file",
  "GET /sync/changes",
  "POST /sync/operations",
  ...API_ROUTES.filter(({ path }) => path.startsWith("/catalog")).map(named),
  ...Object.values(ITEM_LIST_PATHS).flatMap((path) => [`POST ${path}`, `PATCH ${path}/:id`, `POST ${path}/:id/merge`, `DELETE ${path}/:id`]),
];

/** An answer of the stand-in API: its status and its JSON body, if it has one. */
type Answer = { status: number; body: unknown };
/** Calls the stand-in API with the first test user's token, sending a body as JSON. */
type Call = (method: string, path: string, body?: unknown) => Promise<Answer>;

/** What the login sends in place of a device's proof, which the stand-in API doesn't check. */
const DEVICE = { publicKey: "e2e-key", nonce: "e2e-nonce", signature: "e2e-signature" };

/** A call that each stood-in route answers with success, by "METHOD path". */
const CALLS: Record<string, (call: Call) => Promise<Answer>> = {
  "GET /health": (call) => call("GET", "/health"),
  "GET /devices/challenge": (call) => call("GET", "/devices/challenge"),
  "POST /sessions": (call) => call("POST", "/sessions", { username: TEST_USERS[0].username, password: TEST_USERS[0].password, device: DEVICE }),
  "DELETE /sessions/current": (call) => call("DELETE", "/sessions/current"),
  "PUT /users/me/inventory-tutorial": (call) => call("PUT", "/users/me/inventory-tutorial"),
  "GET /items": (call) => call("GET", "/items?page=1&pageSize=50"),
  "GET /devices": (call) => call("GET", "/devices"),
  "POST /devices/:id/authorize": (call) => call("POST", "/devices/device-phone/authorize", { name: "Celular de teste" }),
  "DELETE /devices/:id": (call) => call("DELETE", "/devices/device-tablet"),
  ...Object.fromEntries(Object.values(ITEM_LIST_PATHS).map((path) => [`GET ${path}`, (call: Call) => call("GET", path)])),
};

/**
 * Builds a device that logged in and waits to be authorized.
 * @param id The device's id.
 * @param code The code it shows.
 * @returns The device, as GET /devices lists it.
 */
function waiting(id: string, code: string): Device {
  return {
    id,
    username: "new.user",
    displayName: "New User",
    name: "",
    code,
    status: "pending",
    createdAt: "2026-11-04T21:00:00.000Z",
    approvedAt: null,
    lastUsedAt: null,
    current: false,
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

test.use({
  stubStock: {
    items: [
      testItem({
        id: "00000000-0000-4000-8000-000000000001",
        code: "W 712/95",
        name: "Filtro de óleo",
        category: "Motor",
        partBrand: "Mann",
        vehicleBrand: "Volkswagen",
        vehicleModel: null,
        position: "N/A",
        side: "N/A",
        color: "N/A",
        location: null,
        quantity: 1,
        minQuantity: 3,
        unitPriceCents: 3990,
        photos: [],
        createdAt: "2026-10-03T12:00:00.000Z",
        updatedAt: "2026-10-03T12:00:00.000Z",
      }),
    ],
  },
  stubDevices: { devices: [waiting("device-phone", "K7Q2ZD"), waiting("device-tablet", "M4X8PL")] },
});

// Checks every route of the shared list is either called here or named as one the stand-in API doesn't answer, so a
// route the API gains needs a stand-in or a reason, and that no call here is for a route the list no longer has.
test("Desktop: the stand-in API covers the routes of the shared list", { tag: [TEST_TAGS.setup] }, async () => {
  const listed = API_ROUTES.map(named);
  const ours = [...Object.keys(CALLS), ...NOT_STOOD_IN];
  expect({ missing: listed.filter((route) => !ours.includes(route)), notInApi: ours.filter((route) => !listed.includes(route)) }).toEqual({
    missing: [],
    notInApi: [],
  });
});

// Makes each stood-in route's call and checks the stand-in API answers it with success, and that its body, for a
// status the shared list gives a schema to, is read by the API's own schema.
test("Desktop: the stand-in API answers each route with the API's bodies", { tag: [TEST_TAGS.setup] }, async ({ stubApi }) => {
  const call: Call = async (method, path, body) => {
    const response = await fetch(`${stubApi.url}${path}`, {
      method,
      headers: { "content-type": "application/json", authorization: `Bearer token-${TEST_USERS[0].id}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : undefined };
  };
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
