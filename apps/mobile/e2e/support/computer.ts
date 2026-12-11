import { DEVICE_KEY_ALGORITHM, signNonce, toBase64url } from '@apc/domain/device-crypto';
import { itemListResponseSchema, type Item, type ItemUpdate } from '@apc/domain/items';
import { TEST_USERS } from '@apc/domain/test-users';
import { callServer, type TestServer } from './server';

// The server's computer, as the tests play it against the API a test file started (see server.ts): it logs a test user
// in from its own device, as the desktop app does, to show what its Servidor dialog shows to type in (the address as
// the emulator reaches it, the certificate's fingerprint and an entry code), to read what the server holds and to change
// an item there.

/** What the phone types in to pair: the address, the fingerprint and the entry code. */
export type PairingInvite = { address: string; fingerprint: string; entry: string };

/**
 * Logs a test user in from this computer, with a device key of its own.
 * @param server The API.
 * @param user The user, one of TEST_USERS.
 * @returns The session's token.
 */
async function logInFromComputer(server: TestServer, user = TEST_USERS[0]): Promise<string> {
  const keys = await crypto.subtle.generateKey(DEVICE_KEY_ALGORITHM, true, ['sign', 'verify']);
  const publicKey = toBase64url(await crypto.subtle.exportKey('spki', keys.publicKey));
  const { nonce } = await callServer<{ nonce: string }>(server, 'GET', '/devices/challenge');
  const device = { publicKey, nonce, signature: await signNonce(keys.privateKey, nonce) };
  const { token } = await callServer<{ token: string }>(server, 'POST', '/sessions', { username: user.username, password: user.password, device });
  return token;
}

/**
 * Asks for an entry code to a test user's account, as the Servidor dialog shows it.
 * @param server The API.
 * @param user The user, one of TEST_USERS.
 * @returns What the phone types in.
 */
export async function pairingInvite(server: TestServer, user = TEST_USERS[0]): Promise<PairingInvite> {
  const token = await logInFromComputer(server, user);
  const { code } = await callServer<{ code: string }>(server, 'POST', '/pairings', undefined, token);
  return { address: `10.0.2.2:${server.port}`, fingerprint: server.fingerprint, entry: code };
}

/**
 * Marks the Inventory's tutorial as seen on a test user, as the server keeps it once the user has gone through it, so
 * their login opens the Inventory with nothing over it.
 * @param server The API.
 * @param user The user, one of TEST_USERS.
 */
export async function markTutorialSeen(server: TestServer, user = TEST_USERS[0]): Promise<void> {
  await callServer(server, 'PUT', '/users/me/inventory-tutorial', undefined, await logInFromComputer(server, user));
}

/**
 * Reads every item the server holds.
 * @param server The API.
 * @returns The items, newest first.
 */
export async function serverItems(server: TestServer): Promise<Item[]> {
  const token = await logInFromComputer(server);
  return itemListResponseSchema.parse(await callServer(server, 'GET', '/items', undefined, token)).items;
}

/**
 * Changes an item on the server, as the computer's Inventory saves an edit.
 * @param server The API.
 * @param code The part code of one of its brands.
 * @param changes The fields to change, e.g. its minimum stock.
 * @returns The item, changed.
 */
export async function changeServerItem(server: TestServer, code: string, changes: ItemUpdate): Promise<Item> {
  const item = (await serverItems(server)).find((each) => each.brands.some((brand) => brand.code === code));
  if (!item) {
    throw new Error(`The server holds no item ${code}.`);
  }
  return callServer<Item>(server, 'PATCH', `/items/${item.id}`, changes, await logInFromComputer(server));
}

/** How long the phone has to send a change to the server, in ms: it syncs at once, or on its next round when offline. */
const SYNC_TIMEOUT_MS = 30_000;

/**
 * Waits until the server holds an item with a part code, as the phone sends it.
 * @param server The API.
 * @param code The part code of one of its brands.
 * @param matches What the item must show, e.g. its new quantity.
 * @returns The item.
 */
export async function serverItemOnceSynced(server: TestServer, code: string, matches: (item: Item) => boolean = () => true): Promise<Item> {
  const endsAt = Date.now() + SYNC_TIMEOUT_MS;
  for (;;) {
    const item = (await serverItems(server)).find((each) => each.brands.some((brand) => brand.code === code));
    if (item && matches(item)) {
      return item;
    }
    if (Date.now() > endsAt) {
      throw new Error(`The server didn't get the item ${code} as expected: ${JSON.stringify(item)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}
