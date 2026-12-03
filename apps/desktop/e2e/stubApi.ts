import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { initials } from "@apc/domain/auth";
import type { Device } from "@apc/domain/devices";
import type { Item } from "@apc/domain/items";
import { ITEM_LIST_PATHS } from "@apc/domain/lists";
import { TEST_USERS } from "@apc/domain/test-users";

// A stand-in for the API, on a free port of this computer, for the desktop smoke test: the health check, at the app's
// own version (so the app doesn't warn about a server at another one), the login
// of the test users (who have seen the Inventory tutorial, so it doesn't start over the screen), answering the token
// "token-<id>", and, as the API does, only for a request carrying a test user's token: marking the tutorial seen,
// logging out, the item list (empty unless the test gives items), empty item lists, and the devices the test gives,
// to authorize or refuse (the login itself takes any device's proof). A request without one gets a
// 401, so the tests also check the app forwards the token; anything else gets a 404. As the API does too, it answers
// only requests addressed to it, so the tests check the app forwards them to the API's own address.

/** The paths of the item lists (categories, part brands…), answered with an empty list. */
const LIST_PATHS = new Set(Object.values(ITEM_LIST_PATHS));

/** The desktop app's version, from its package.json, which GET /health answers as an API of the same release does. */
const APP_VERSION = (JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }).version;

/**
 * Starts the stand-in API.
 * @param items The items GET /items answers with; none by default.
 * @param devices The devices GET /devices lists, which authorizing and refusing change; none by default.
 * @returns The server and its address, e.g. "http://127.0.0.1:51234".
 */
export async function startStubApi(items: readonly Item[] = [], devices: Device[] = []): Promise<{ server: Server; url: string }> {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://stub");
    const reply = (status: number, body: unknown) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(body));
    };
    if (!["127.0.0.1", "localhost"].includes(request.headers.host?.split(":")[0] ?? "")) {
      return reply(403, { statusCode: 403, message: "This server doesn't answer for that host." });
    }
    if (request.method === "GET" && pathname === "/health") {
      return reply(200, { status: "ok", timestamp: new Date().toISOString(), version: APP_VERSION });
    }
    if (request.method === "GET" && pathname === "/devices/challenge") {
      return reply(200, { nonce: "stub-nonce" });
    }
    if (request.method === "POST" && pathname === "/sessions") {
      let text = "";
      request.on("data", (chunk) => (text += chunk));
      request.on("end", () => {
        const { username, password } = JSON.parse(text) as { username: string; password: string };
        const user = TEST_USERS.find((each) => each.username === username && each.password === password);
        if (!user) {
          return reply(401, { statusCode: 401, message: "Wrong username or password." });
        }
        const { id, displayName } = user;
        reply(200, { id, username, displayName, initials: initials(displayName), inventoryTutorialSeen: true, token: `token-${id}` });
      });
      return;
    }
    if (!TEST_USERS.some(({ id }) => request.headers.authorization === `Bearer token-${id}`)) {
      return reply(401, { statusCode: 401, message: "Log in to use the API." });
    }
    if ((request.method === "PUT" && pathname === "/users/me/inventory-tutorial") || (request.method === "DELETE" && pathname === "/sessions/current")) {
      response.writeHead(204);
      response.end();
      return;
    }
    if (request.method === "GET" && pathname === "/items") {
      return reply(200, { items, total: items.length });
    }
    if (request.method === "GET" && pathname === "/devices") {
      return reply(200, { devices });
    }
    const device = devices.find(({ id }) => pathname.startsWith(`/devices/${id}`));
    if (device && request.method === "DELETE") {
      devices.splice(devices.indexOf(device), 1);
      response.writeHead(204);
      response.end();
      return;
    }
    if (device && request.method === "POST" && pathname.endsWith("/authorize")) {
      let text = "";
      request.on("data", (chunk) => (text += chunk));
      request.on("end", () => {
        const name = (JSON.parse(text) as { name?: string }).name?.trim() || `Dispositivo ${device.code}`;
        Object.assign(device, { status: "authorized", name, approvedAt: new Date().toISOString() });
        reply(200, device);
      });
      return;
    }
    if (request.method === "GET" && LIST_PATHS.has(pathname)) {
      return reply(200, []);
    }
    reply(404, { statusCode: 404, message: "Not found." });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}
