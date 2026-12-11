import { toBase64url, verifyDevice } from '@apc/domain/device-crypto'
import type { DeviceSigner } from '@apc/domain/devices'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

// The device key picks its key as its module loads: the desktop app's, through the preload, or the browser's, kept in
// IndexedDB. Each test loads the module anew, with the browser's database emptied first, as a new browser starts.

/** The IndexedDB database the browser's key pair lives in, as deviceKey.ts names it. */
const DATABASE = { name: 'apc-device', store: 'keys', key: 'device' }

/** How many times a test loaded the module. */
let loads = 0

/**
 * Loads the device key's module anew, as the app does when the page loads: each load asks for it at another address,
 * which the browser takes for another module.
 * @returns The module.
 */
async function loadDeviceKey(): Promise<typeof import('./deviceKey.ts')> {
  loads += 1
  return import(/* @vite-ignore */ `./deviceKey.ts?load=${loads}`)
}

/**
 * Deletes the browser's key database.
 */
function deleteDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const deleting = indexedDB.deleteDatabase(DATABASE.name)
    deleting.onsuccess = () => resolve()
    deleting.onerror = () => reject(deleting.error)
  })
}

/**
 * Opens the browser's key database at a version.
 * @param version Its version: 1 is the one deviceKey.ts opens.
 * @returns The database, with its store.
 */
function openDatabase(version = 1): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(DATABASE.name, version)
    opening.onupgradeneeded = () => opening.result.createObjectStore(DATABASE.store)
    opening.onsuccess = () => resolve(opening.result)
    opening.onerror = () => reject(opening.error)
  })
}

/**
 * Reads the key pair the browser keeps.
 * @returns The key pair, or undefined when none is kept.
 */
async function keptKeys(): Promise<CryptoKeyPair | undefined> {
  const database = await openDatabase()
  const pair = await new Promise<CryptoKeyPair | undefined>((resolve, reject) => {
    const reading = database.transaction(DATABASE.store).objectStore(DATABASE.store).get(DATABASE.key)
    reading.onsuccess = () => resolve(reading.result as CryptoKeyPair | undefined)
    reading.onerror = () => reject(reading.error)
  })
  database.close()
  return pair
}

/**
 * Tells whether the browser holds the key database.
 * @returns True once it was made.
 */
async function databaseMade(): Promise<boolean> {
  return (await indexedDB.databases()).some((database) => database.name === DATABASE.name)
}

beforeEach(deleteDatabase)
afterEach(async () => {
  vi.unstubAllGlobals()
  await deleteDatabase()
})

// A browser's first login makes its key pair and keeps it in IndexedDB, the public key it sends being the one kept.
test('Web: the first login makes the browser’s device key and keeps it', async () => {
  const { device } = await loadDeviceKey()
  expect(await keptKeys()).toBeUndefined()

  const publicKey = await device.publicKey()

  const kept = await keptKeys()
  expect(kept).toBeDefined()
  expect(toBase64url(await crypto.subtle.exportKey('spki', kept!.publicKey))).toBe(publicKey)
})

// The key is the device: later logins, and the app loaded again, sign with the same one, so the server sees the
// same device rather than a new one asking for approval each time.
test('Web: the browser’s device key is used again, also once the page loads again', async () => {
  const first = (await loadDeviceKey()).device
  const publicKey = await first.publicKey()
  expect(await first.publicKey()).toBe(publicKey)

  const reloaded = (await loadDeviceKey()).device
  expect(await reloaded.publicKey()).toBe(publicKey)
})

// The private key never leaves the browser: it is kept as a CryptoKey that can't be exported, in any format.
test('Web: the browser’s private key can’t be exported', async () => {
  const { device } = await loadDeviceKey()
  await device.publicKey()

  const { privateKey } = (await keptKeys())!
  expect(privateKey.extractable).toBe(false)
  await expect(crypto.subtle.exportKey('pkcs8', privateKey)).rejects.toThrow()
  await expect(crypto.subtle.exportKey('jwk', privateKey)).rejects.toThrow()
})

// A login's signature of the server's nonce checks with the public key sent, as the API checks it, and not for
// another nonce.
test('Web: the browser’s device key signs a nonce its public key checks', async () => {
  const { device } = await loadDeviceKey()

  const signature = await device.sign('nonce-1')
  const publicKey = await device.publicKey()

  expect(await verifyDevice({ publicKey, nonce: 'nonce-1', signature })).toBe(true)
  expect(await verifyDevice({ publicKey, nonce: 'nonce-2', signature })).toBe(false)
})

// Inside the desktop app the main process's key signs, through the preload: the page passes its answers on and makes
// no key of its own.
test('Web: inside the desktop app its key signs, and the browser makes none', async () => {
  const desktop: DeviceSigner = { publicKey: vi.fn(async () => 'desktop-key'), sign: vi.fn(async (nonce) => `desktop-signed:${nonce}`) }
  vi.stubGlobal('apcDesktop', { device: desktop })
  const { device } = await loadDeviceKey()

  expect(await device.publicKey()).toBe('desktop-key')
  expect(await device.sign('nonce-1')).toBe('desktop-signed:nonce-1')
  expect(desktop.sign).toHaveBeenCalledWith('nonce-1')
  expect(await databaseMade()).toBe(false)
})

// The demo swaps in its own stand-in before it logs in: from then on the stand-in signs, and the browser makes no key.
test('Web: a device swapped in, as the demo’s, signs from then on', async () => {
  const { device, replaceDevice } = await loadDeviceKey()
  replaceDevice({ publicKey: async () => 'demo-key', sign: async (nonce) => `demo-signed:${nonce}` })

  expect(await device.publicKey()).toBe('demo-key')
  expect(await device.sign('nonce-1')).toBe('demo-signed:nonce-1')
  expect(await databaseMade()).toBe(false)
})

// A key database the browser can't open, such as one a newer version left, fails the login rather than signing with
// a key that isn't kept, which would make a new device on every page load.
test('Web: a key database the browser can’t open fails the login', async () => {
  ;(await openDatabase(2)).close()
  const { device } = await loadDeviceKey()

  await expect(device.publicKey()).rejects.toThrow()
  expect(await databaseMade()).toBe(true)
})
