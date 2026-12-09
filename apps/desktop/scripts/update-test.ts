import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { parseArgs } from "node:util";
import { DEVICE_KEY_ALGORITHM, signNonce, toBase64url } from "@apc/domain/device-crypto";
import { TEST_USERS } from "@apc/domain/test-users";
import { readConfig } from "../src/config.ts";

// Tests an update the way a user's Windows takes it, for the Desktop workflow: installs the latest release silently,
// opens it, signs a test user up and adds an item through its server, then installs the new build over it and checks
// the app opens on the new version, with the same SQLite key, the user's login and the item. It runs only on CI's
// Windows runner, a new machine each time: both installers carry the real app's appId, so on a user's computer the
// first one would update the APC installed there. The app gets a userData folder (APC_USER_DATA) and a port
// (APC_SERVER_PORT) of its own, whose logs the workflow uploads when the test fails.
//
//   node --experimental-strip-types apps/desktop/scripts/update-test.ts --from <old Setup.exe> --to <new Setup.exe>
//     --version <new version> --user-data <folder>

/** The installed app's executable, as electron-builder names it from the productName. */
const APP_EXE = "APC Universal Repair.exe";
/** How long the app has to answer after it opens: its first start makes the SQLite key and migrates the database. */
const OPEN_TIMEOUT_MS = 180_000;
/** The item the test adds before the update and looks for after it. */
const ITEM = {
  name: "Filtro de óleo",
  category: "Motor",
  vehicles: [{ vehicleBrand: "Chevrolet" }],
  brands: [{ code: "UPDATE-TEST-1", partBrand: "Mann", unitPriceCents: 3490 }],
};

const { values } = parseArgs({ options: { from: { type: "string" }, to: { type: "string" }, version: { type: "string" }, "user-data": { type: "string" } } });
const { from, to, version, "user-data": userData } = values;
if (!from || !to || !version || !userData) {
  throw new Error("Give --from, --to, --version and --user-data.");
}
if (process.env.GITHUB_ACTIONS !== "true" || process.platform !== "win32") {
  throw new Error("The update test runs only on CI's Windows runner: its installers would update the APC installed on this computer.");
}

mkdirSync(userData, { recursive: true });
const port = await freePort();
const server = `http://127.0.0.1:${port}`;
const env: NodeJS.ProcessEnv = { ...process.env, APC_USER_DATA: userData, APC_SERVER_PORT: String(port) };
delete env.APC_API_URL;
const keys = await crypto.subtle.generateKey(DEVICE_KEY_ALGORITHM, true, ["sign", "verify"]);
const user = TEST_USERS[0];

install(from);
const before = await openApp();
console.log(`The latest release, ${before}, answers on ${server}.`);
// example.com is reserved for examples, so the address reaches no one.
const token = await signIn("/users", { displayName: user.displayName, username: user.username, email: `${user.username}@example.com`, password: user.password });
await call("POST", "/items", token, ITEM);
const key = readConfig(userData).sqliteKey;
if (!key) {
  throw new Error("The latest release made no SQLite key.");
}
await waitForSealingKey();
closeApp();

install(to);
const after = await openApp();
if (after !== version) {
  throw new Error(`After the update the server answers ${after}, not ${version}.`);
}
await waitForWindow();
if (readConfig(userData).sqliteKey !== key) {
  throw new Error("The update replaced the SQLite key.");
}
const again = await signIn("/sessions", { username: user.username, password: user.password });
const { items } = (await call("GET", "/items", again)) as { items: { brands: { code: string }[] }[] };
if (!items.some((item) => item.brands.some((brand) => brand.code === ITEM.brands[0].code))) {
  throw new Error(`After the update the server doesn't hold the item added before it: ${JSON.stringify(items)}`);
}
closeApp();
console.log(`Updated from ${before} to ${after}: the app opens, the SQLite key is the same, and the user and the item are there.`);

/**
 * Runs an installer silently, as an update does, and waits for it to end.
 * @param installer The Setup exe.
 */
function install(installer: string): void {
  console.log(`Installing ${path.basename(installer)}…`);
  execFileSync(installer, ["/S"], { stdio: "inherit" });
}

/**
 * Finds the installed app: per user, in the folder electron-builder's installer picks.
 * @returns The executable's path.
 */
function installedApp(): string {
  const exe = path.join(process.env.LOCALAPPDATA ?? "", "Programs", "APC Universal Repair", APP_EXE);
  if (!existsSync(exe)) {
    throw new Error(`The installer left no ${exe}.`);
  }
  return exe;
}

/**
 * Opens the installed app and waits until its server answers.
 * @returns The version /health answers.
 */
async function openApp(): Promise<string> {
  spawn(installedApp(), [], { env, detached: true, stdio: "ignore" }).unref();
  const endsAt = Date.now() + OPEN_TIMEOUT_MS;
  for (;;) {
    const health = await fetch(`${server}/health`).then(
      (response) => (response.ok ? (response.json() as Promise<{ version: string }>) : undefined),
      () => undefined,
    );
    if (health) {
      return health.version;
    }
    if (Date.now() > endsAt) {
      throw new Error(`The app's server didn't answer on ${server} within ${OPEN_TIMEOUT_MS / 1000} s.`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

/**
 * Waits until the app shows a window, as it does on opening.
 */
async function waitForWindow(): Promise<void> {
  const name = path.parse(APP_EXE).name;
  const script = `@(Get-Process -Name '${name}' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }).Count`;
  const endsAt = Date.now() + 60_000;
  while (Number(execFileSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" }).trim()) === 0) {
    if (Date.now() > endsAt) {
      throw new Error("The app shows no window after the update.");
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

/**
 * Waits until Chromium has written the key safeStorage seals with to Local State, in userData: it writes it some time
 * after the app opens, and an app closed before loses it, and with it the SQLite key it sealed, which the user then
 * types back from its recovery copy. A user's app has long written it when an update comes.
 */
async function waitForSealingKey(): Promise<void> {
  const file = path.join(userData!, "Local State");
  const started = Date.now();
  while (!(existsSync(file) && readFileSync(file, "utf8").includes("\"encrypted_key\""))) {
    if (Date.now() - started > OPEN_TIMEOUT_MS) {
      throw new Error(`Local State holds no safeStorage key ${OPEN_TIMEOUT_MS / 1000} s after the app opened.`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  console.log(`Local State held the safeStorage key after ${Math.round((Date.now() - started) / 1000)} s.`);
}

/**
 * Closes the app and the server it runs, as the installer does before an update, and waits until the port is free.
 */
function closeApp(): void {
  spawnSync("taskkill", ["/IM", APP_EXE, "/T", "/F"], { stdio: "inherit" });
  const endsAt = Date.now() + 30_000;
  while (spawnSync("powershell", ["-NoProfile", "-Command", `Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction Stop`]).status === 0) {
    if (Date.now() > endsAt) {
      throw new Error(`The app's server still listens on ${port} after it closed.`);
    }
    spawnSync("powershell", ["-NoProfile", "-Command", "Start-Sleep -Seconds 1"]);
  }
}

/**
 * Signs up or logs in from this computer, with the test's device key, which the server authorizes on its own computer.
 * @param route "/users" to sign up, "/sessions" to log in.
 * @param body The user's fields.
 * @returns The session's token.
 */
async function signIn(route: "/users" | "/sessions", body: object): Promise<string> {
  const { nonce } = (await call("GET", "/devices/challenge")) as { nonce: string };
  const device = { publicKey: toBase64url(await crypto.subtle.exportKey("spki", keys.publicKey)), nonce, signature: await signNonce(keys.privateKey, nonce) };
  const { token } = (await call("POST", route, undefined, { ...body, device })) as { token: string };
  return token;
}

/**
 * Calls the app's server.
 * @param method The HTTP method.
 * @param route The route, e.g. "/items".
 * @param token The session's token, when the route asks for one.
 * @param body The JSON body.
 * @returns What it answers, parsed.
 */
async function call(method: string, route: string, token?: string, body?: object): Promise<unknown> {
  const response = await fetch(`${server}${route}`, {
    method,
    headers: { ...(body && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${route} answered ${response.status}: ${text}`);
  }
  return text ? JSON.parse(text) : undefined;
}

/**
 * Finds a port no one listens on.
 * @returns The port.
 */
async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port: free } = probe.address() as { port: number };
  await new Promise((resolve) => probe.close(resolve));
  return free;
}

