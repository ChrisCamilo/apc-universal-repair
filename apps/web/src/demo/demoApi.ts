import { RELEASE_VERSION } from 'virtual:apc-release'
import { initials, loginRequestSchema, userCreateRequestSchema } from '@apc/domain/auth'
import {
  CATALOG_BRANDS_PATH,
  CATALOG_CHILDREN,
  CATALOG_ENGINES_PATH,
  CATALOG_LEVEL_PATHS,
  CATALOG_PATH,
  catalogEngineInputSchema,
  catalogGenerationInputSchema,
  catalogIdParamsSchema,
  catalogMoveSchema,
  catalogNameSchema,
  joinCatalogTrees,
  catalogYearInputSchema,
  brandMark,
  type CatalogData,
  type CatalogLevel,
  type CatalogValues,
} from '@apc/domain/catalog'
import { IMPORT_CONFLICTS, itemImportSchema } from '@apc/domain/item-csv'
import { confirmedItem } from '@apc/domain/item-checks'
import { listItems } from '@apc/domain/item-filters'
import {
  capitalizeFirst,
  codeKey,
  colorText,
  confirmFieldSchema,
  itemBrandIdParamsSchema,
  itemCreateSchema,
  itemIdParamsSchema,
  itemListQuerySchema,
  itemUpdateSchema,
  MAX_QUANTITY,
  NOT_APPLICABLE,
  optionKey,
  quantityStepSchema,
  type Item,
  type ItemBrandCreate,
  type ItemCreate,
  type ItemPhoto,
  type ItemVehicleCreate,
} from '@apc/domain/items'
import {
  ITEM_LIST_PATHS,
  listEntryCreateSchema,
  listEntryIdParamsSchema,
  listEntryMergeSchema,
  listName,
  vehicleModelCreateSchema,
  type ItemListKind,
  type ListEntry,
} from '@apc/domain/lists'
import { ITEM_PHOTO_LIMIT, PHOTO_MAX_BYTES, PHOTO_PARTS } from '@apc/domain/photos'
import { SYNC_CHANGES_PATH, SYNC_OPERATIONS_PATH } from '@apc/domain/sync'
import { applyCatalogChange, catalogRefusal, TEST_CATALOG_DATA, type CatalogChange } from '@apc/domain/test-catalog'
import { DEFAULT_LOCALE, isLocale, LOCALE_STORAGE_KEY } from '@apc/domain/locale'
import { readStored } from '../app/storage.ts'
import { WEB_TEXTS } from '../app/webTexts.ts'
import { DEMO_ITEMS, DEMO_PHOTOS, DEMO_USER } from './demoData.ts'
import { DEMO_HEADER, DEMO_MARKER } from './demoMarker.ts'
import type { RefusalReason } from '@apc/domain/refusals'

// The API of the web app's demo, answered in the browser: the demo has no server (it runs on GitHub Pages), so its
// requests to /api never leave the page (see installDemoApi.ts). It answers every route of apps/api with the API's
// statuses and bodies, under the API's rules: the shared schemas check what comes in, the list chooses its items with
// the shared matcher and sorts them as the API does (listItems), codes are unique across the stock, the lists'
// names follow the writing rule and stay apart ignoring case and accents, and the CSV import goes in whole or not at
// all, refused with the API's own reasons (IMPORT_CONFLICTS). A photo sent stays in the browser as an object URL, which
// the item carries as its whole address (see photoAddress in @apc/domain/photos), and is let go once the photo is
// removed; a few sample items carry drawings of the demo's own. The catalog is the sample one (TEST_CATALOG_DATA), its
// brands and models joined to the lists, where deleting or merging one carries it in the catalog as the API does, and
// it names them as the lists do; its tree is edited under the API's rules (applyCatalogChange). Everything is held in memory and starts over from demoData.ts when the page loads again.
// Each answer carries the demo's marker (demoMarker.ts).
// The demo authorizes no devices: its logins and sign-ups go through without checking the device's proof, which the
// demo doesn't make (see demoDevice.ts), and the routes that list, authorize, rename and remove devices, hand out an
// entry code for a phone and log one in with it answer 501 with DEMO_UNAVAILABLE (DEMO_UNAVAILABLE_ROUTES), which the
// screens show. So do the change feed a phone's copy of the inventory follows and the operations it sends back, as no
// phone pairs with the demo.

/** What adds or renames each level of the catalog's tree, or saves an engine's sheet, as the API reads it. */
const CATALOG_INPUTS = {
  model: catalogNameSchema,
  generation: catalogGenerationInputSchema,
  version: catalogNameSchema,
  year: catalogYearInputSchema,
  engine: catalogEngineInputSchema,
} as unknown as Record<CatalogLevel, Schema<CatalogValues>>
/** One day, in milliseconds, between the demo's items' creation. */
const DAY_MS = 86_400_000
/** The routes the demo answers 501 with what it says of what it doesn't do (WEB_TEXTS), by "METHOD path". */
export const DEMO_UNAVAILABLE_ROUTES = [
  'GET /devices',
  'POST /devices/:id/authorize',
  'PATCH /devices/:id',
  'DELETE /devices/:id',
  'POST /pairings',
  'POST /sessions/pairing',
  `GET ${SYNC_CHANGES_PATH}`,
  `POST ${SYNC_OPERATIONS_PATH}`,
]
/** The items using an entry of each list. */
const ITEMS_USING: Record<ItemListKind, (item: StoredItem, id: string) => boolean> = {
  categories: (item, id) => item.categoryId === id,
  partBrands: (item, id) => item.brands.some((brand) => brand.partBrandId === id),
  vehicleBrands: (item, id) => item.vehicles.some((vehicle) => vehicle.brandId === id),
  vehicleModels: (item, id) => item.vehicles.some((vehicle) => vehicle.modelId === id),
}
/** The lists of plain names, by their path. */
const NAME_LISTS = ['categories', 'partBrands', 'vehicleBrands'] as const
/** The level each level of the catalog's tree is added under. */
const PARENT_LEVELS = { generation: 'model', version: 'generation', year: 'version', engine: 'year' } as const
/** A photo's id, as a part of the photos' request names one. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The demo's data: users and their sessions, the four lists and the items, which refer to the lists' entries. */
type Db = {
  users: User[]
  /** User ids by session token. */
  sessions: Map<string, string>
  categories: ListEntry[]
  partBrands: ListEntry[]
  vehicleBrands: ListEntry[]
  vehicleModels: (ListEntry & { brandId: string })[]
  /** The catalog, each brand by its vehicle brand's id, as the API sends it. */
  catalog: CatalogData
  /** The vehicle model of each catalog model, by the catalog model's id. */
  catalogModels: Map<string, string>
  items: StoredItem[]
  /** The files of the photos sent or copied, by photo id; a sample photo is a file of the site and has none. */
  files: Map<string, Blob>
}
/**
 * What a route gets: the request, its path parameters, its query, its JSON body (none for a multipart one, which the
 * route reads from the request), and the caller's token and id, when logged in.
 */
type Call = { request: Request; params: Record<string, string>; query: URLSearchParams; body: unknown; token?: string; userId?: string }
/** What a shared schema reports when a value fails it: each issue's path and message. */
type Issues = { issues: readonly { path: readonly PropertyKey[]; message: string }[] }
/** A route of the demo: its method, its path with :params, whether it is open without a session, and its answer. */
type Route = { method: string; path: string; open?: boolean; answer: (call: Call) => Response | Promise<Response> }
/** A shared schema, as the demo reads with it: a parse that tells the value read or why it failed. */
type Schema<Value> = { safeParse: (value: unknown) => { success: true; data: Value } | { success: false; error: Issues } }
/** An item as the demo keeps it: its list entries by id, so a renamed entry shows its new name on every item. */
type StoredItem = Omit<Item, 'category' | 'vehicles' | 'brands' | 'quantity'> & {
  categoryId: string
  /** Each vehicle's brand and model in the lists, and its generation and version in the catalog, by id. */
  vehicles: { brandId: string; modelId: string | null; generationId: string | null; versionId: string | null }[]
  brands: (Omit<Item['brands'][number], 'partBrand'> & { partBrandId: string })[]
}
/** Why the items of a file can't be saved as they are; the import answers it with 409 and keeps none of them. */
class ImportConflict extends Error {}

/** A user of the demo. */
type User = { id: string; username: string; displayName: string; password: string; inventoryTutorialSeen: boolean }

/**
 * Gives the sample items their drawings (DEMO_PHOTOS), on their first brand, at the site's whole address.
 * @param db The demo's data.
 */
function addSamplePhotos(db: Db): void {
  for (const item of db.items) {
    const drawing = DEMO_PHOTOS[item.name]
    if (drawing) {
      const url = new URL(drawing, window.location.href).href
      item.brands[0].photos = [{ id: crypto.randomUUID(), url, thumbUrl: url }]
    }
  }
}

/**
 * Answers 400 naming what keeps the photos from being saved, as the API does.
 * @param messages One message per problem, e.g. "Photo 2 is larger than 3 MB."
 * @returns The answer.
 */
function badPhotos(messages: string[]): Response {
  return json(400, {
    statusCode: 400,
    error: 'Bad Request',
    message: "The photos can't be saved.",
    reason: 'photosInvalid',
    details: messages.map((message) => ({ field: 'photos', message })),
  })
}

/**
 * Answers 400 for a body, query or path that fails its schema, as the API's error handler does.
 * @param error The schema's error.
 * @returns The answer.
 */
function badRequest(error: Issues): Response {
  return json(400, {
    statusCode: 400,
    error: 'Bad Request',
    message: 'One or more fields failed validation.',
    reason: 'invalid',
    details: error.issues.map((issue) => ({ field: issue.path.join('/') || 'unknown', message: issue.message })),
  })
}

/**
 * Builds a brand of an item as the demo keeps it: the code uppercase, its part brand referenced, the color uppercase,
 * N/A when empty.
 * @param db The demo's data.
 * @param input The brand as sent.
 * @param held The brand before, on an edit, whose photos it keeps, and its fields to check when none are sent.
 * @returns The brand.
 */
function brandOf(db: Db, input: ItemBrandCreate, held?: StoredItem['brands'][number]): StoredItem['brands'][number] {
  const check = input.check ?? held?.check
  return {
    id: input.id ?? crypto.randomUUID(),
    partBrandId: listed(db.partBrands, input.partBrand).id,
    code: input.code.trim().toUpperCase(),
    color: input.color?.trim() ? colorText(input.color.trim()) : NOT_APPLICABLE,
    location: textOrNull(input.location),
    quantity: input.quantity ?? 0,
    unitPriceCents: input.unitPriceCents,
    photos: held?.photos ?? [],
    ...(check?.length && { check }),
  }
}

/**
 * Answers 409 for a change a list or the catalog can't take, as the API does.
 * @param reason Why, as the API's key.
 * @param message Why.
 * @param held How many items use the entry, or the entry that has the name.
 * @returns The answer.
 */
function conflict(reason: RefusalReason, message: string, held: { itemCount?: number; entryId?: string } = {}): Response {
  return json(409, { statusCode: 409, error: 'Conflict', message, reason, details: [{ field: 'id', message, ...held }] })
}

/**
 * Creates the demo's API, with its data fresh from demoData.ts.
 * @returns The routes it answers, as the API's server writes them, and how it answers a request to /api.
 */
export function createDemoApi(): { routes: Pick<Route, 'method' | 'path'>[]; handle: (request: Request) => Promise<Response> } {
  const db: Db = {
    users: [],
    sessions: new Map(),
    categories: [],
    partBrands: [],
    vehicleBrands: [],
    vehicleModels: [],
    catalog: { brands: [] },
    catalogModels: new Map(),
    items: [],
    files: new Map(),
  }
  db.users.push({ id: crypto.randomUUID(), ...DEMO_USER, inventoryTutorialSeen: false })
  const start = Date.now() - DEMO_ITEMS.length * DAY_MS
  joinCatalog(db)
  DEMO_ITEMS.forEach((input, index) => createItem(db, input, new Date(start + index * DAY_MS).toISOString()))
  addSamplePhotos(db)
  const routes = [
    ...sessionRoutes(db),
    ...deviceRoutes(),
    ...itemRoutes(db),
    ...photoRoutes(db),
    ...listRoutes(db),
    ...catalogRoutes(db),
    ...unavailableRoutes(),
  ]

  return {
    routes: routes.map(({ method, path }) => ({ method, path })),
    async handle(request) {
      const url = new URL(request.url)
      const path = url.pathname.replace(/^\/api/, '')
      for (const route of routes) {
        const params = matchPath(route.path, path)
        if (route.method !== request.method || !params) {
          continue
        }
        const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
        const userId = token ? db.sessions.get(token) : undefined
        if (!route.open && !userId) {
          return json(401, { statusCode: 401, error: 'Unauthorized', message: 'Log in to use the API.', reason: 'loggedOut' })
        }
        let body: unknown
        if (!request.headers.get('content-type')?.startsWith('multipart/form-data')) {
          const text = await request.text()
          try {
            body = text ? JSON.parse(text) : undefined
          } catch {
            return json(400, { statusCode: 400, error: 'Bad Request', message: 'The body is not valid JSON.', reason: 'requestRefused' })
          }
        }
        return route.answer({ request, params, query: url.searchParams, body, token, userId })
      }
      return json(404, { message: `Route ${request.method}:${path} not found`, error: 'Not Found', statusCode: 404, reason: 'routeNotFound' })
    },
  }
}

/**
 * Lists the routes of the catalog: reading it, its brands and models named as the lists name them now, adding and
 * deleting its brands, and adding, renaming, moving and deleting the levels of their trees, under the API's rules
 * (applyCatalogChange). A brand or model added joins the lists, or is the entry of its name there; renaming a model
 * renames its list entry; a brand deleted leaves its vehicle brand and models in the lists.
 * @param db The demo's data.
 * @returns The routes.
 */
function catalogRoutes(db: Db): Route[] {
  /** The name of a list entry by its id. */
  const nameOf = (list: ListEntry[], id: string) => list.find((entry) => entry.id === id)!.name
  /** The catalog with its brands and models named as the lists name them now. */
  const named = (): CatalogData => ({
    brands: db.catalog.brands.map((brand) => ({
      ...brand,
      name: nameOf(db.vehicleBrands, brand.id),
      models: brand.models.map((model) => ({ ...model, name: nameOf(db.vehicleModels, db.catalogModels.get(model.id)!) })),
    })),
  })
  /**
   * Makes a change on the catalog, and answers it as the API does: the catalog, or 404, 409 (also for a delete of what an
   * item uses) or 400 for years outside a generation's or its periods'.
   */
  const change = (status: number, made: CatalogChange) => {
    const using = made.kind === 'deleteBrand' || made.kind === 'delete' ? itemsUsing(db, made.id) : 0
    if (using > 0) {
      return conflict('nodeInUse', `${using} ${using === 1 ? 'item uses' : 'items use'} it in the stock.`)
    }
    const result = applyCatalogChange(named(), made)
    if (typeof result === 'string') {
      const refusal = catalogRefusal(made, result)
      return json(refusal.statusCode, refusal)
    }
    db.catalog = result
    return json(status, named())
  }
  /** Reads a node's id from a path. */
  const idOf = (params: Record<string, string>) => read(catalogIdParamsSchema, params)
  const routes: Route[] = [
    { method: 'GET', path: CATALOG_PATH, answer: () => json(200, named()) },
    {
      method: 'POST',
      path: CATALOG_BRANDS_PATH,
      answer: ({ body }) => {
        const sent = read(catalogNameSchema, body)
        if (!sent.ok) {
          return sent.answer
        }
        const entry = listed(db.vehicleBrands, sent.value.name)
        return change(201, { kind: 'addBrand', id: entry.id, name: entry.name })
      },
    },
    {
      method: 'DELETE',
      path: `${CATALOG_BRANDS_PATH}/:id`,
      answer: ({ params }) => {
        const id = idOf(params)
        if (!id.ok) {
          return id.answer
        }
        const answer = change(200, { kind: 'deleteBrand', id: id.value.id })
        if (answer.status === 200) {
          forgetCatalogModels(db)
        }
        return answer
      },
    },
    {
      method: 'POST',
      path: `${CATALOG_BRANDS_PATH}/:id/models`,
      answer: ({ params, body }) => {
        const id = idOf(params)
        const sent = read(catalogNameSchema, body)
        if (!id.ok) {
          return id.answer
        }
        if (!sent.ok) {
          return sent.answer
        }
        if (!db.catalog.brands.some((brand) => brand.id === id.value.id)) {
          return json(404, { statusCode: 404, error: 'Not Found', message: 'Catalog node not found.', reason: 'nodeNotFound' })
        }
        const name = listName(sent.value.name)
        const model =
          db.vehicleModels.find((held) => held.brandId === id.value.id && optionKey(held.name) === optionKey(name)) ?? modelOf(db, id.value.id, name)
        const modelId = crypto.randomUUID()
        db.catalogModels.set(modelId, model.id)
        const answer = change(201, { kind: 'add', level: 'model', parentId: id.value.id, id: modelId, values: { name: model.name } })
        if (answer.status !== 201) {
          db.catalogModels.delete(modelId)
        }
        return answer
      },
    },
    ...(['generation', 'version', 'year', 'engine'] as const).map(
      (level): Route => ({
        method: 'POST',
        path: `${CATALOG_LEVEL_PATHS[PARENT_LEVELS[level]]}/:id/${CATALOG_CHILDREN[PARENT_LEVELS[level]].segment}`,
        answer: ({ params, body }) => {
          const id = idOf(params)
          const sent = read(CATALOG_INPUTS[level], body)
          if (!id.ok) {
            return id.answer
          }
          if (!sent.ok) {
            return sent.answer
          }
          return change(201, { kind: 'add', level, parentId: id.value.id, id: crypto.randomUUID(), values: sent.value })
        },
      }),
    ),
  ]
  routes.push({
    method: 'PATCH',
    path: `${CATALOG_ENGINES_PATH}/:id`,
    answer: ({ params, body }) => {
      const id = idOf(params)
      const sent = read(CATALOG_INPUTS.engine, body)
      if (!id.ok) {
        return id.answer
      }
      if (!sent.ok) {
        return sent.answer
      }
      return change(200, { kind: 'edit', level: 'engine', id: id.value.id, values: sent.value })
    },
  })
  for (const [level, path] of Object.entries(CATALOG_LEVEL_PATHS) as [Exclude<CatalogLevel, 'engine'>, string][]) {
    routes.push(
      {
        method: 'PATCH',
        path: `${path}/:id`,
        answer: ({ params, body }) => {
          const id = idOf(params)
          const sent = read(CATALOG_INPUTS[level], body)
          if (!id.ok) {
            return id.answer
          }
          if (!sent.ok) {
            return sent.answer
          }
          const model = level === 'model' ? db.vehicleModels.find((held) => held.id === db.catalogModels.get(id.value.id)) : undefined
          const name = listName(sent.value.name ?? '')
          const other = model && db.vehicleModels.find((held) => held.brandId === model.brandId && held.id !== model.id && optionKey(held.name) === optionKey(name))
          if (other) {
            return conflict('modelTaken', `"${other.name}" is already a model of this brand.`)
          }
          const answer = change(200, { kind: 'edit', level, id: id.value.id, values: sent.value })
          if (model && answer.status === 200) {
            model.name = name
          }
          return answer
        },
      },
      {
        method: 'POST',
        path: `${path}/:id/move`,
        answer: ({ params, body }) => {
          const id = idOf(params)
          const sent = read(catalogMoveSchema, body)
          if (!id.ok) {
            return id.answer
          }
          if (!sent.ok) {
            return sent.answer
          }
          return change(200, { kind: 'move', level, id: id.value.id, direction: sent.value.direction })
        },
      },
      {
        method: 'DELETE',
        path: `${path}/:id`,
        answer: ({ params }) => {
          const id = idOf(params)
          if (!id.ok) {
            return id.answer
          }
          const answer = change(200, { kind: 'delete', level, id: id.value.id })
          if (level === 'model') {
            db.catalogModels.delete(id.value.id)
          }
          return answer
        },
      },
    )
  }
  return routes
}

/**
 * Adds an item, its names joining the lists that don't hold them yet.
 * @param db The demo's data.
 * @param input The item as sent, checked.
 * @param createdAt When it is created.
 * @returns The item.
 */
function createItem(db: Db, input: ItemCreate, createdAt = new Date().toISOString()): StoredItem {
  const stored: StoredItem = {
    id: crypto.randomUUID(),
    name: capitalizeFirst(input.name),
    categoryId: listed(db.categories, input.category).id,
    vehicles: input.vehicles.map((vehicle) => vehicleOf(db, vehicle)),
    position: input.position ?? NOT_APPLICABLE,
    side: input.side ?? NOT_APPLICABLE,
    minQuantity: input.minQuantity ?? 0,
    originalCodes: (input.originalCodes ?? []).map((code) => code.trim().toUpperCase()),
    material: textOrNull(input.material),
    description: textOrNull(input.description),
    brands: input.brands.map((brand) => brandOf(db, { ...brand, id: undefined })),
    createdAt,
    updatedAt: createdAt,
  }
  db.items.push(stored)
  return stored
}

/**
 * Takes out the vehicles an item holds twice after a merge, the same brand, model, generation and version, keeping
 * each one's first place.
 * @param item The item.
 */
function dropRepeatedVehicles(item: StoredItem): void {
  const seen = new Set<string>()
  item.vehicles = item.vehicles.filter((vehicle) => {
    const key = [vehicle.brandId, vehicle.modelId ?? '', vehicle.generationId ?? '', vehicle.versionId ?? ''].join('|')
    const first = !seen.has(key)
    seen.add(key)
    return first
  })
}

/**
 * Says why a file sent can't be a photo, as the API checks it by its content: larger than 3 MB, or not a JPG, PNG or
 * WebP image.
 * @param file The file.
 * @returns The reason, or null when it is a photo.
 */
async function fileProblem(file: Blob): Promise<string | null> {
  if (file.size > PHOTO_MAX_BYTES) {
    return 'is larger than 3 MB'
  }
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const text = (from: number, to: number) => String.fromCharCode(...head.slice(from, to))
  const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff
  const png = head[0] === 0x89 && text(1, 4) === 'PNG'
  const webp = text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP'
  return jpg || png || webp ? null : 'is not a JPG, PNG or WebP image'
}

/**
 * Finds the first code sent that another item uses, as a brand's code or an original one.
 * @param db The demo's data.
 * @param body The create or edit body.
 * @param itemId The item they belong to, which may keep its own codes.
 * @returns The code, its field and the item that uses it, or undefined when every code is free.
 */
function findTakenCode(db: Db, body: { brands?: readonly { code: string }[]; originalCodes?: readonly string[] }, itemId?: string) {
  const sent = [
    ...(body.brands ?? []).map((brand, index) => ({ code: brand.code.trim().toUpperCase(), field: `brands/${index}/code` })),
    ...(body.originalCodes ?? []).map((code, index) => ({ code: code.trim().toUpperCase(), field: `originalCodes/${index}` })),
  ]
  for (const each of sent) {
    const owner = db.items.find(
      (item) =>
        item.id !== itemId &&
        [...item.brands.map((brand) => brand.code), ...item.originalCodes].some((code) => codeKey(code) === codeKey(each.code)),
    )
    if (owner) {
      return { ...each, owner }
    }
  }
  return undefined
}

/**
 * Lets the files of photos removed go: their object URLs stop working and their files are dropped. A sample photo is a
 * file of the site and stays.
 * @param db The demo's data.
 * @param photos The photos removed.
 */
function forget(db: Db, photos: readonly ItemPhoto[]): void {
  for (const photo of photos) {
    if (db.files.delete(photo.id)) {
      URL.revokeObjectURL(photo.url)
    }
  }
}

/**
 * Saves the items of a CSV file as the API's import does: an item whose codes, its brands' or its original ones, are in
 * use updates the item they belong to, its vehicles replaced, the brands of codes in use changed, the others and the
 * original codes it lacks joining it; any other item is added. It throws ImportConflict for codes of two items in one,
 * a code held the other way (a brand's as an original one, or the other way around), or a new code for a part brand
 * the item already has.
 * @param db The demo's data.
 * @param inputs The file's items, checked.
 * @returns How many items were created and updated.
 */
function importItems(db: Db, inputs: readonly ItemCreate[]): { created: number; updated: number } {
  const result = { created: 0, updated: 0 }
  for (const input of inputs) {
    const originals = (input.originalCodes ?? []).map((code) => code.trim().toUpperCase())
    const keys = [...input.brands.map((brand) => codeKey(brand.code)), ...originals.map(codeKey)]
    const owners = db.items.filter((item) => [...item.brands.map((brand) => brand.code), ...item.originalCodes].some((code) => keys.includes(codeKey(code))))
    if (owners.length > 1) {
      throw new ImportConflict(IMPORT_CONFLICTS.owners(input.name, owners.length))
    }
    if (owners.length === 0) {
      createItem(db, input)
      result.created++
      continue
    }
    const [item] = owners
    const heldCodes = item.brands.map((brand) => codeKey(brand.code))
    const heldOriginals = item.originalCodes.map(codeKey)
    const { name, category, position, side, minQuantity, material, description } = input
    updateItem(db, item, { name, category, position, side, minQuantity, material, description }, { vehicles: input.vehicles })
    for (const original of originals) {
      if (heldCodes.includes(codeKey(original))) {
        throw new ImportConflict(IMPORT_CONFLICTS.crossed(input.name, original))
      }
      if (!heldOriginals.includes(codeKey(original))) {
        item.originalCodes.push(original)
      }
    }
    const before = [...item.brands]
    for (const sent of input.brands) {
      const code = sent.code.trim().toUpperCase()
      if (heldOriginals.includes(codeKey(code))) {
        throw new ImportConflict(IMPORT_CONFLICTS.crossed(input.name, code))
      }
      const same = before.find((brand) => codeKey(brand.code) === codeKey(code))
      const brand = brandOf(db, { ...sent, id: same?.id }, same)
      if (same) {
        item.brands[item.brands.indexOf(same)] = brand
      } else if (before.some((held) => held.partBrandId === brand.partBrandId)) {
        throw new ImportConflict(IMPORT_CONFLICTS.partBrand(input.name, sent.partBrand, code))
      } else {
        item.brands.push(brand)
      }
    }
    result.updated++
  }
  return result
}

/**
 * Lists the routes of the items: the list, creating, editing and deleting.
 * @param db The demo's data.
 * @returns The routes.
 */
function itemRoutes(db: Db): Route[] {
  return [
    {
      method: 'GET',
      path: '/items',
      answer: ({ query }) => {
        const asked = read(itemListQuerySchema, queryObject(query))
        if (!asked.ok) {
          return asked.answer
        }
        return json(
          200,
          listItems(
            db.items.map((item) => toItem(db, item)),
            asked.value,
          ),
        )
      },
    },
    {
      method: 'POST',
      path: '/items',
      answer: ({ body }) => {
        const sent = read(itemCreateSchema, body)
        if (!sent.ok) {
          return sent.answer
        }
        const taken = findTakenCode(db, sent.value)
        return taken ? codeTaken(taken) : json(201, toItem(db, createItem(db, sent.value)))
      },
    },
    {
      method: 'POST',
      path: '/items/import',
      answer: ({ body }) => {
        const sent = read(itemImportSchema, body)
        if (!sent.ok) {
          return sent.answer
        }
        // A file goes in whole or not at all: what it changed is put back when it is refused.
        const { categories, partBrands, vehicleBrands, vehicleModels, items } = db
        const saved = structuredClone({ categories, partBrands, vehicleBrands, vehicleModels, items })
        try {
          return json(200, importItems(db, sent.value.items))
        } catch (error) {
          if (error instanceof ImportConflict) {
            Object.assign(db, saved)
            return json(409, { statusCode: 409, error: 'Conflict', message: error.message, reason: 'importConflict' })
          }
          throw error
        }
      },
    },
    {
      method: 'PATCH',
      path: '/items/:id',
      answer: ({ params, body }) => {
        const id = read(itemIdParamsSchema, params)
        const sent = read(itemUpdateSchema, body)
        if (!id.ok) {
          return id.answer
        }
        if (!sent.ok) {
          return sent.answer
        }
        const item = db.items.find((each) => each.id === id.value.id)
        if (!item) {
          return itemNotFound()
        }
        const { brands, originalCodes, vehicles, ...fields } = sent.value
        if (brands?.some((brand) => brand.id && !item.brands.some((held) => held.id === brand.id))) {
          return json(400, { statusCode: 400, error: 'Bad Request', message: "A brand sent with an id must be one of this item's.", reason: 'foreignBrand' })
        }
        const codes = [...(brands ?? item.brands).map((brand) => brand.code), ...(originalCodes ?? item.originalCodes)]
        const repeated = codes.find((code, index) => codes.slice(0, index).some((other) => codeKey(other) === codeKey(code)))
        if (repeated) {
          return json(400, { statusCode: 400, error: 'Bad Request', message: `Code "${repeated}" is repeated in the item.`, reason: 'codeRepeated' })
        }
        const taken = findTakenCode(db, sent.value, item.id)
        if (taken) {
          return codeTaken(taken)
        }
        updateItem(db, item, fields, { brands, originalCodes, vehicles })
        return json(200, toItem(db, item))
      },
    },
    {
      method: 'POST',
      path: '/items/:id/brands/:brandId/quantity',
      answer: ({ params, body }) => {
        const ids = read(itemBrandIdParamsSchema, params)
        const sent = read(quantityStepSchema, body)
        if (!ids.ok) {
          return ids.answer
        }
        if (!sent.ok) {
          return sent.answer
        }
        const item = db.items.find((each) => each.id === ids.value.id)
        if (!item) {
          return itemNotFound()
        }
        const brand = item.brands.find((each) => each.id === ids.value.brandId)
        if (!brand) {
          return json(404, { statusCode: 404, error: 'Not Found', message: 'Brand not found on this item.', reason: 'brandNotFound' })
        }
        const quantity = brand.quantity + sent.value.delta
        if (quantity < 0 || quantity > MAX_QUANTITY) {
          const message = `A quantity stays between 0 and ${MAX_QUANTITY}.`
          return json(409, { statusCode: 409, error: 'Conflict', message, reason: 'quantityOutOfRange' })
        }
        brand.quantity = quantity
        return json(200, toItem(db, item))
      },
    },
    {
      method: 'POST',
      path: '/items/:id/brands/:brandId/confirm',
      answer: ({ params, body }) => {
        const ids = read(itemBrandIdParamsSchema, params)
        const sent = read(confirmFieldSchema, body)
        if (!ids.ok) {
          return ids.answer
        }
        if (!sent.ok) {
          return sent.answer
        }
        const item = db.items.find((each) => each.id === ids.value.id)
        if (!item) {
          return itemNotFound()
        }
        if (!item.brands.some((each) => each.id === ids.value.brandId)) {
          return json(404, { statusCode: 404, error: 'Not Found', message: 'Brand not found on this item.', reason: 'brandNotFound' })
        }
        item.brands = confirmedItem(item, ids.value.brandId, sent.value.field).brands
        return json(200, toItem(db, item))
      },
    },
    {
      method: 'DELETE',
      path: '/items/:id',
      answer: ({ params }) => {
        const id = read(itemIdParamsSchema, params)
        if (!id.ok) {
          return id.answer
        }
        const index = db.items.findIndex((each) => each.id === id.value.id)
        if (index < 0) {
          return itemNotFound()
        }
        const [removed] = db.items.splice(index, 1)
        forget(db, removed.brands.flatMap((brand) => brand.photos))
        return noContent()
      },
    },
  ]

  /** Answers 409 for a code another item already uses, naming the item. */
  function codeTaken(taken: { code: string; field: string; owner: StoredItem }) {
    const message = `Code "${taken.code}" is already used by "${taken.owner.name}".`
    return json(409, {
      statusCode: 409,
      error: 'Conflict',
      message,
      reason: 'codeTaken',
      details: [{ field: taken.field, message, code: taken.code, itemId: taken.owner.id, itemName: taken.owner.name }],
    })
  }

  /** Answers 404 for an item that doesn't exist. */
  function itemNotFound() {
    return json(404, { statusCode: 404, error: 'Not Found', message: 'Item not found.', reason: 'itemNotFound' })
  }
}

/**
 * Answers with a JSON body, marked as the demo's.
 * @param status The status.
 * @param body The body.
 * @returns The answer.
 */
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', [DEMO_HEADER]: DEMO_MARKER } })
}

/**
 * Finds the entry of a list a name stands for, ignoring case, accents and extra spaces, or adds it with the writing
 * rule.
 * @param list The list.
 * @param text The name as sent.
 * @returns The entry.
 */
function listed(list: ListEntry[], text: string): ListEntry {
  const name = listName(text)
  const held = list.find((entry) => optionKey(entry.name) === optionKey(name))
  if (held) {
    return held
  }
  const entry = { id: crypto.randomUUID(), name }
  list.push(entry)
  return entry
}

/**
 * Joins the catalog a new server starts with to the lists: each of its brands and models is the list entry of its
 * name, added when the lists don't hold it.
 * @param db The demo's data.
 */
function joinCatalog(db: Db): void {
  db.catalog = {
    brands: TEST_CATALOG_DATA.brands.map((brand) => {
      const brandId = listed(db.vehicleBrands, brand.name).id
      for (const model of brand.models) {
        const held = db.vehicleModels.find((each) => each.brandId === brandId && optionKey(each.name) === optionKey(model.name))
        db.catalogModels.set(model.id, (held ?? modelOf(db, brandId, model.name)).id)
      }
      return { ...structuredClone(brand), id: brandId }
    }),
  }
}

/**
 * Forgets the vehicle model of each catalog model the catalog no longer has, after a brand or model left it.
 * @param db The demo's data.
 */
function forgetCatalogModels(db: Db): void {
  const held = new Set(db.catalog.brands.flatMap((brand) => brand.models.map((model) => model.id)))
  for (const id of [...db.catalogModels.keys()]) {
    if (!held.has(id)) {
      db.catalogModels.delete(id)
    }
  }
}

/**
 * Lists the routes of the four lists: listing, creating, renaming, merging and deleting entries.
 * @param db The demo's data.
 * @returns The routes.
 */
function listRoutes(db: Db): Route[] {
  const routes: Route[] = []
  /** Whether the catalog has a vehicle brand or model, by its id. */
  const inCatalog = {
    brand: (id: string) => db.catalog.brands.some((brand) => brand.id === id),
    model: (id: string) => [...db.catalogModels.values()].includes(id),
  }
  for (const kind of NAME_LISTS) {
    const path = ITEM_LIST_PATHS[kind]
    const list = () => db[kind]
    /** An entry as the API sends it: a vehicle brand says whether the catalog has it. */
    const toEntry = (entry: ListEntry) => (kind === 'vehicleBrands' ? { ...entry, inCatalog: inCatalog.brand(entry.id) } : entry)
    routes.push(
      { method: 'GET', path, answer: () => json(200, byName(list()).map(toEntry)) },
      {
        method: 'POST',
        path,
        answer: ({ body }) => {
          const sent = read(listEntryCreateSchema, body)
          if (!sent.ok) {
            return sent.answer
          }
          const held = list().find((entry) => optionKey(entry.name) === optionKey(listName(sent.value.name)))
          return held ? json(200, toEntry(held)) : json(201, toEntry(listed(list(), sent.value.name)))
        },
      },
      {
        method: 'PATCH',
        path: `${path}/:id`,
        answer: ({ params, body }) => {
          const id = read(listEntryIdParamsSchema, params)
          const sent = read(listEntryCreateSchema, body)
          if (!id.ok) {
            return id.answer
          }
          if (!sent.ok) {
            return sent.answer
          }
          const held = list().find((entry) => entry.id === id.value.id)
          if (!held) {
            return entryNotFound()
          }
          const name = listName(sent.value.name)
          const other = list().find((entry) => optionKey(entry.name) === optionKey(name))
          if (other && other.id !== held.id) {
            return conflict('entryTaken', `"${other.name}" is already in the list.`, { entryId: other.id })
          }
          held.name = name
          return json(200, toEntry(held))
        },
      },
      {
        method: 'POST',
        path: `${path}/:id/merge`,
        answer: ({ params, body }) => {
          const id = read(listEntryIdParamsSchema, params)
          const sent = read(listEntryMergeSchema, body)
          if (!id.ok) {
            return id.answer
          }
          if (!sent.ok) {
            return sent.answer
          }
          const held = list().find((entry) => entry.id === id.value.id)
          const kept = list().find((entry) => entry.id === sent.value.into)
          if (!held || !kept) {
            return entryNotFound()
          }
          if (held.id === kept.id) {
            return conflict('mergeSame', "An entry can't be merged into itself.")
          }
          const both = kind === 'partBrands' ? db.items.filter((item) => ITEMS_USING.partBrands(item, held.id) && ITEMS_USING.partBrands(item, kept.id)).length : 0
          if (both > 0) {
            return conflict('mergeShared', `${both} items have both "${held.name}" and "${kept.name}".`, { itemCount: both })
          }
          return json(200, { moved: merge(db, kind, held.id, kept.id) })
        },
      },
      {
        method: 'DELETE',
        path: `${path}/:id`,
        answer: ({ params }) => {
          const id = read(listEntryIdParamsSchema, params)
          if (!id.ok) {
            return id.answer
          }
          const held = list().find((entry) => entry.id === id.value.id)
          if (!held) {
            return entryNotFound()
          }
          const itemCount = db.items.filter((item) => ITEMS_USING[kind](item, held.id)).length
          if (itemCount > 0) {
            return conflict('entryInUse', `"${held.name}" is used by ${itemCount} items.`, { itemCount })
          }
          list().splice(list().indexOf(held), 1)
          if (kind === 'vehicleBrands') {
            // Its models go with it, and so does its place in the catalog, with its models' trees.
            db.vehicleModels = db.vehicleModels.filter((model) => model.brandId !== held.id)
            db.catalog = { brands: db.catalog.brands.filter((brand) => brand.id !== held.id) }
            forgetCatalogModels(db)
          }
          return noContent()
        },
      },
    )
  }

  const modelsPath = ITEM_LIST_PATHS.vehicleModels
  /** A model as the API sends it, with its vehicle brand's id, saying whether the catalog has it. */
  const toModel = (model: Db['vehicleModels'][number]) => ({
    id: model.id,
    name: model.name,
    vehicleBrandId: model.brandId,
    inCatalog: inCatalog.model(model.id),
  })
  routes.push(
    { method: 'GET', path: modelsPath, answer: () => json(200, byName(db.vehicleModels).map(toModel)) },
    {
      method: 'POST',
      path: modelsPath,
      answer: ({ body }) => {
        const sent = read(vehicleModelCreateSchema, body)
        if (!sent.ok) {
          return sent.answer
        }
        const brandId = sent.value.vehicleBrandId
        if (!db.vehicleBrands.some((entry) => entry.id === brandId)) {
          return json(404, { statusCode: 404, error: 'Not Found', message: 'Vehicle brand not found.', reason: 'vehicleBrandNotFound' })
        }
        const name = listName(sent.value.name)
        const held = db.vehicleModels.find((model) => model.brandId === brandId && optionKey(model.name) === optionKey(name))
        return held ? json(200, toModel(held)) : json(201, toModel(modelOf(db, brandId, name)))
      },
    },
    {
      method: 'PATCH',
      path: `${modelsPath}/:id`,
      answer: ({ params, body }) => {
        const id = read(listEntryIdParamsSchema, params)
        const sent = read(listEntryCreateSchema, body)
        if (!id.ok) {
          return id.answer
        }
        if (!sent.ok) {
          return sent.answer
        }
        const held = db.vehicleModels.find((model) => model.id === id.value.id)
        if (!held) {
          return entryNotFound()
        }
        const name = listName(sent.value.name)
        const other = db.vehicleModels.find((model) => model.brandId === held.brandId && optionKey(model.name) === optionKey(name))
        if (other && other.id !== held.id) {
          return conflict('modelTaken', `"${other.name}" is already a model of this brand.`, { entryId: other.id })
        }
        held.name = name
        return json(200, toModel(held))
      },
    },
    {
      method: 'POST',
      path: `${modelsPath}/:id/merge`,
      answer: ({ params, body }) => {
        const id = read(listEntryIdParamsSchema, params)
        const sent = read(listEntryMergeSchema, body)
        if (!id.ok) {
          return id.answer
        }
        if (!sent.ok) {
          return sent.answer
        }
        const held = db.vehicleModels.find((model) => model.id === id.value.id)
        const kept = db.vehicleModels.find((model) => model.id === sent.value.into)
        if (!held || !kept) {
          return entryNotFound()
        }
        if (held.id === kept.id) {
          return conflict('mergeSame', "An entry can't be merged into itself.")
        }
        if (held.brandId !== kept.brandId) {
          return conflict('mergeOtherBrand', 'A model can only be merged into a model of its brand.')
        }
        return json(200, { moved: merge(db, 'vehicleModels', held.id, kept.id) })
      },
    },
    {
      method: 'DELETE',
      path: `${modelsPath}/:id`,
      answer: ({ params }) => {
        const id = read(listEntryIdParamsSchema, params)
        if (!id.ok) {
          return id.answer
        }
        const held = db.vehicleModels.find((model) => model.id === id.value.id)
        if (!held) {
          return entryNotFound()
        }
        const itemCount = db.items.filter((item) => ITEMS_USING.vehicleModels(item, held.id)).length
        if (itemCount > 0) {
          return conflict('entryInUse', `"${held.name}" is used by ${itemCount} items.`, { itemCount })
        }
        db.vehicleModels = db.vehicleModels.filter((model) => model.id !== held.id)
        // Its place in the catalog goes with it, with its tree.
        const ids = new Set([...db.catalogModels].filter(([, modelId]) => modelId === held.id).map(([id]) => id))
        db.catalog = { brands: db.catalog.brands.map((brand) => ({ ...brand, models: brand.models.filter((model) => !ids.has(model.id)) })) }
        forgetCatalogModels(db)
        return noContent()
      },
    },
  )
  return routes

  /** Sorts entries by name the way the form shows them, accents in their alphabetical place. */
  function byName<Entry extends ListEntry>(entries: Entry[]) {
    return [...entries].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }

  /** Answers 404 for an entry that doesn't exist. */
  function entryNotFound() {
    return json(404, { statusCode: 404, error: 'Not Found', message: 'List entry not found.', reason: 'entryNotFound' })
  }
}

/**
 * Reads a path against a route's path, its :params taking the path's segments.
 * @param pattern The route's path, e.g. "/items/:id".
 * @param path The request's path, without /api.
 * @returns The params, or null when the path isn't the route's.
 */
function matchPath(pattern: string, path: string): Record<string, string> | null {
  const wanted = pattern.split('/')
  const given = path.split('/')
  if (wanted.length !== given.length) {
    return null
  }
  const params: Record<string, string> = {}
  for (const [index, part] of wanted.entries()) {
    if (part.startsWith(':')) {
      params[part.slice(1)] = decodeURIComponent(given[index])
    } else if (part !== given[index]) {
      return null
    }
  }
  return params
}

/**
 * Merges an entry into another of its list: the items using it move there and it is deleted. A vehicle brand's models
 * move to the other brand, and one whose name that brand already has joins its model; an item left with a vehicle twice
 * keeps it once. A vehicle brand or model of the catalog takes its place and trees there along, as the API does: a
 * brand's place goes to a brand the catalog doesn't have, or its models join the other's after its own, and a model's
 * tree moves to a model with none, or joins its tree.
 * @param db The demo's data.
 * @param kind The list.
 * @param id The entry merged away.
 * @param into The entry it is merged into.
 * @returns How many items moved; for part brands, how many of the items' brands.
 */
function merge(db: Db, kind: ItemListKind, id: string, into: string): number {
  if (kind === 'categories') {
    const moved = db.items.filter((item) => item.categoryId === id)
    moved.forEach((item) => (item.categoryId = into))
    db.categories = db.categories.filter((entry) => entry.id !== id)
    return moved.length
  }
  if (kind === 'partBrands') {
    const moved = db.items.flatMap((item) => item.brands).filter((brand) => brand.partBrandId === id)
    moved.forEach((brand) => (brand.partBrandId = into))
    db.partBrands = db.partBrands.filter((entry) => entry.id !== id)
    return moved.length
  }
  const moved = db.items.filter((item) => ITEMS_USING[kind](item, id))
  if (kind === 'vehicleModels') {
    mergeCatalogModel(db, id, into)
    moved.forEach((item) => item.vehicles.forEach((vehicle) => vehicle.modelId === id && (vehicle.modelId = into)))
    db.vehicleModels = db.vehicleModels.filter((model) => model.id !== id)
  } else {
    for (const model of db.vehicleModels.filter((each) => each.brandId === id)) {
      const twin = db.vehicleModels.find((each) => each.brandId === into && optionKey(each.name) === optionKey(model.name))
      if (twin) {
        mergeCatalogModel(db, model.id, twin.id)
        db.items.forEach((item) => item.vehicles.forEach((vehicle) => vehicle.modelId === model.id && (vehicle.modelId = twin.id)))
        db.vehicleModels = db.vehicleModels.filter((each) => each.id !== model.id)
      } else {
        model.brandId = into
      }
    }
    const from = db.catalog.brands.find((brand) => brand.id === id)
    const to = db.catalog.brands.find((brand) => brand.id === into)
    if (from && to) {
      to.models.push(...from.models)
      db.catalog = { brands: db.catalog.brands.filter((brand) => brand !== from) }
    } else if (from) {
      from.id = into
    }
    moved.forEach((item) => item.vehicles.forEach((vehicle) => vehicle.brandId === id && (vehicle.brandId = into)))
    db.vehicleBrands = db.vehicleBrands.filter((entry) => entry.id !== id)
  }
  moved.forEach(dropRepeatedVehicles)
  return moved.length
}

/**
 * Takes a vehicle model's place in the catalog to another it is merged into: its tree moves there when that model has
 * none, or joins its tree (joinCatalogTrees), as the API does.
 * @param db The demo's data.
 * @param from The vehicle model merged away.
 * @param into The vehicle model it is merged into.
 */
function mergeCatalogModel(db: Db, from: string, into: string): void {
  /** The catalog model of a vehicle model, if any. */
  const catalogIdOf = (vehicleModelId: string) => [...db.catalogModels].find(([, held]) => held === vehicleModelId)?.[0]
  const merged = catalogIdOf(from)
  const kept = catalogIdOf(into)
  if (!merged) {
    return
  }
  if (!kept) {
    db.catalogModels.set(merged, into)
    return
  }
  const models = db.catalog.brands.flatMap((brand) => brand.models)
  const keptModel = models.find((model) => model.id === kept)!
  const joined = joinCatalogTrees(keptModel, models.find((model) => model.id === merged)!)
  keptModel.generations = joined.generations
  // The vehicles of a generation or version dropped go to its twin, as the API does.
  for (const step of joined.steps) {
    if (step.kind === 'drop') {
      for (const vehicle of db.items.flatMap((item) => item.vehicles)) {
        if (step.level === 'generation' && vehicle.generationId === step.id) {
          vehicle.generationId = step.into
        } else if (step.level === 'version' && vehicle.versionId === step.id) {
          vehicle.versionId = step.into
        }
      }
    }
  }
  db.catalog = { brands: db.catalog.brands.map((brand) => ({ ...brand, models: brand.models.filter((model) => model.id !== merged) })) }
  db.catalogModels.delete(merged)
}

/**
 * Adds a vehicle model under its brand.
 * @param db The demo's data.
 * @param brandId Its vehicle brand.
 * @param name Its name, written by the rule.
 * @returns The model.
 */
function modelOf(db: Db, brandId: string, name: string): Db['vehicleModels'][number] {
  const model = { id: crypto.randomUUID(), name, brandId }
  db.vehicleModels.push(model)
  return model
}

/**
 * Answers 204, with no body.
 * @returns The answer.
 */
function noContent(): Response {
  return new Response(null, { status: 204, headers: { [DEMO_HEADER]: DEMO_MARKER } })
}

/**
 * Lists the routes of the photos: setting a brand's photos at once, and serving a photo's file.
 * @param db The demo's data.
 * @returns The routes.
 */
function photoRoutes(db: Db): Route[] {
  return [
    {
      method: 'PUT',
      path: '/items/:id/brands/:brandId/photos',
      answer: async ({ request, params }) => {
        const ids = read(itemBrandIdParamsSchema, params)
        if (!ids.ok) {
          return ids.answer
        }
        const entries: ({ keep: string } | { copy: string } | { file: Blob })[] = []
        const problems: string[] = []
        for (const [name, value] of (await request.formData()).entries()) {
          const number = entries.length + problems.length + 1
          if (name === PHOTO_PARTS.file && value instanceof Blob) {
            const problem = await fileProblem(value)
            if (problem) {
              problems.push(`Photo ${number} ${problem}.`)
            } else {
              entries.push({ file: value })
            }
          } else if (name === PHOTO_PARTS.keep && typeof value === 'string' && UUID.test(value)) {
            entries.push({ keep: value })
          } else if (name === PHOTO_PARTS.copy && typeof value === 'string' && UUID.test(value)) {
            entries.push({ copy: value })
          } else {
            problems.push(`Part ${number} is neither a "${PHOTO_PARTS.keep}" or "${PHOTO_PARTS.copy}" photo id nor a "${PHOTO_PARTS.file}" file.`)
          }
        }
        if (entries.length + problems.length > ITEM_PHOTO_LIMIT) {
          problems.push(`A brand of an item holds at most ${ITEM_PHOTO_LIMIT} photos.`)
        }
        if (problems.length > 0) {
          return badPhotos(problems)
        }
        const item = db.items.find((each) => each.id === ids.value.id)
        if (!item) {
          return json(404, { statusCode: 404, error: 'Not Found', message: 'Item not found.', reason: 'itemNotFound' })
        }
        const brand = item.brands.find((each) => each.id === ids.value.brandId)
        if (!brand) {
          return json(404, { statusCode: 404, error: 'Not Found', message: 'Brand not found on this item.', reason: 'brandNotFound' })
        }
        const kept = entries.flatMap((entry) => ('keep' in entry ? [entry.keep] : []))
        if (kept.some((id) => !brand.photos.some((photo) => photo.id === id)) || new Set(kept).size < kept.length) {
          return badPhotos(["Kept photos must be this brand's photos, each kept once."])
        }
        const everyPhoto = db.items.flatMap((each) => each.brands.flatMap((held) => held.photos))
        const copied = entries.flatMap((entry) => ('copy' in entry ? [entry.copy] : []))
        if (copied.some((id) => !everyPhoto.some((photo) => photo.id === id))) {
          return badPhotos(['Copied photos must be saved photos.'])
        }
        const photos = entries.map((entry): ItemPhoto => {
          if ('keep' in entry) {
            return brand.photos.find((photo) => photo.id === entry.keep)!
          }
          const id = crypto.randomUUID()
          const source = 'copy' in entry ? everyPhoto.find((photo) => photo.id === entry.copy)! : undefined
          const file = source ? db.files.get(source.id) : (entry as { file: Blob }).file
          if (!file) {
            return { id, url: source!.url, thumbUrl: source!.thumbUrl }
          }
          db.files.set(id, file)
          const url = URL.createObjectURL(file)
          return { id, url, thumbUrl: url }
        })
        forget(db, brand.photos.filter((photo) => !kept.includes(photo.id)))
        brand.photos = photos
        item.updatedAt = new Date().toISOString()
        return json(200, toItem(db, item))
      },
    },
    {
      method: 'GET',
      path: '/photos/:file',
      open: true,
      answer: ({ params }) => {
        const named = /^([0-9a-f-]{36})(-thumb)?\.(jpg|png|webp)$/.exec(params.file)
        if (!named) {
          return badRequest({ issues: [{ path: ['file'], message: 'Not a photo file.' }] })
        }
        const file = db.files.get(named[1])
        return file
          ? new Response(file, { headers: { 'content-type': file.type, [DEMO_HEADER]: DEMO_MARKER } })
          : json(404, { statusCode: 404, error: 'Not Found', message: 'Photo not found.', reason: 'photoNotFound' })
      },
    },
  ]
}

/**
 * Reads a query as the API's server does: a key given once is a string, given more times a list.
 * @param query The query.
 * @returns The query as an object.
 */
function queryObject(query: URLSearchParams): Record<string, string | string[]> {
  return Object.fromEntries([...new Set(query.keys())].map((key) => [key, query.getAll(key).length > 1 ? query.getAll(key) : query.get(key)!]))
}

/**
 * Reads a query, a body or path parameters with their schema.
 * @param schema The schema.
 * @param value What came in.
 * @returns The value read, or the 400 answer.
 */
function read<Value>(schema: Schema<Value>, value: unknown): { ok: true; value: Value } | { ok: false; answer: Response } {
  const parsed = schema.safeParse(value)
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, answer: badRequest(parsed.error) }
}

/**
 * Lists the devices' routes the demo does: a nonce to sign, which nothing checks, and every device authorized.
 * @returns The routes.
 */
function deviceRoutes(): Route[] {
  return [
    { method: 'GET', path: '/devices/challenge', open: true, answer: () => json(200, { nonce: crypto.randomUUID() }) },
    { method: 'POST', path: '/devices/status', open: true, answer: () => json(200, { status: 'authorized' }) },
  ]
}

/**
 * Lists the routes the demo doesn't do (DEMO_UNAVAILABLE_ROUTES), each answered 501 saying so in the language chosen.
 * @returns The routes.
 */
function unavailableRoutes(): Route[] {
  const unavailable = () => {
    const saved = readStored(LOCALE_STORAGE_KEY)
    return json(501, { statusCode: 501, error: 'Not Implemented', message: WEB_TEXTS[isLocale(saved) ? saved : DEFAULT_LOCALE].demo.unavailable })
  }
  return DEMO_UNAVAILABLE_ROUTES.map((route) => {
    const [method, path] = route.split(' ')
    // A phone logs in with an entry code before it has a session, as on the API.
    return { method, path, open: path === '/sessions/pairing', answer: unavailable }
  })
}

/**
 * Lists the routes of signing up, logging in and out, the tutorial and the health check.
 * @param db The demo's data.
 * @returns The routes.
 */
function sessionRoutes(db: Db): Route[] {
  /** Starts a session for a user, answering with them and its token. */
  const loggedIn = (status: number, user: User) => {
    const token = crypto.randomUUID()
    db.sessions.set(token, user.id)
    const { id, username, displayName, inventoryTutorialSeen } = user
    return json(status, { id, username, displayName, initials: initials(displayName), inventoryTutorialSeen, token })
  }
  return [
    {
      method: 'GET',
      path: '/health',
      open: true,
      answer: () => json(200, { status: 'ok', timestamp: new Date().toISOString(), version: RELEASE_VERSION }),
    },
    {
      method: 'POST',
      path: '/users',
      open: true,
      answer: ({ body }) => {
        const sent = read(userCreateRequestSchema, body)
        if (!sent.ok) {
          return sent.answer
        }
        const { username, displayName, password } = sent.value
        if (db.users.some((user) => user.username === username)) {
          const message = `Username "${username}" is already taken.`
          return json(409, { statusCode: 409, error: 'Conflict', message, reason: 'usernameTaken', details: [{ field: 'username', message }] })
        }
        const user = { id: crypto.randomUUID(), username, displayName, password, inventoryTutorialSeen: false }
        db.users.push(user)
        return loggedIn(201, user)
      },
    },
    {
      method: 'POST',
      path: '/sessions',
      open: true,
      answer: ({ body }) => {
        const sent = read(loginRequestSchema, body)
        if (!sent.ok) {
          return sent.answer
        }
        const user = db.users.find((each) => each.username === sent.value.username && each.password === sent.value.password)
        return user ? loggedIn(200, user) : json(401, { statusCode: 401, error: 'Unauthorized', message: 'Wrong username or password.', reason: 'loginRefused' })
      },
    },
    {
      method: 'DELETE',
      path: '/sessions/current',
      answer: ({ token }) => {
        db.sessions.delete(token!)
        return noContent()
      },
    },
    {
      method: 'PUT',
      path: '/users/me/inventory-tutorial',
      answer: ({ userId }) => {
        db.users.find((user) => user.id === userId)!.inventoryTutorialSeen = true
        return noContent()
      },
    },
  ]
}

/**
 * Reduces an optional text to what is kept: the written text, or null when empty.
 * @param value Text as sent.
 * @returns The text with a capital first letter, or null.
 */
function textOrNull(value: string | undefined): string | null {
  return value?.trim() ? capitalizeFirst(value) : null
}

/**
 * Turns an item as the demo keeps it into the item the API sends, with its entries' names and its quantity.
 * @param db The demo's data.
 * @param item The item.
 * @returns The item as itemSchema describes it.
 */
function toItem(db: Db, item: StoredItem): Item {
  const { categoryId, vehicles, brands, ...own } = item
  const name = (list: ListEntry[], id: string) => list.find((entry) => entry.id === id)!.name
  return {
    ...own,
    category: name(db.categories, categoryId),
    vehicles: vehicles.map((vehicle) => ({
      vehicleBrand: name(db.vehicleBrands, vehicle.brandId),
      vehicleModel: vehicle.modelId ? name(db.vehicleModels, vehicle.modelId) : null,
      ...catalogVehicle(db, vehicle),
    })),
    quantity: brands.reduce((sum, brand) => sum + brand.quantity, 0),
    brands: brands.map(({ partBrandId, ...brand }) => ({ ...brand, partBrand: name(db.partBrands, partBrandId) })),
  }
}

/**
 * Applies an edit to an item: its own fields, and, when sent, its whole new vehicles, original codes and brands, a
 * brand with its id kept with its photos, one without added, one left out removed.
 * @param db The demo's data.
 * @param item The item.
 * @param fields Its own fields sent.
 * @param lists Its lists sent.
 */
function updateItem(
  db: Db,
  item: StoredItem,
  fields: Partial<Pick<ItemCreate, 'name' | 'category' | 'position' | 'side' | 'minQuantity' | 'material' | 'description'>>,
  lists: { brands?: ItemBrandCreate[]; originalCodes?: string[]; vehicles?: ItemVehicleCreate[] },
): void {
  if (fields.name !== undefined) {
    item.name = capitalizeFirst(fields.name)
  }
  if (fields.category !== undefined) {
    item.categoryId = listed(db.categories, fields.category).id
  }
  item.position = fields.position ?? item.position
  item.side = fields.side ?? item.side
  item.minQuantity = fields.minQuantity ?? item.minQuantity
  // An empty material or description clears it, as on the API.
  for (const note of ['material', 'description'] as const) {
    if (fields[note] !== undefined) {
      item[note] = textOrNull(fields[note])
    }
  }
  if (lists.vehicles) {
    item.vehicles = lists.vehicles.map((vehicle) => vehicleOf(db, vehicle))
  }
  if (lists.originalCodes) {
    item.originalCodes = lists.originalCodes.map((code) => code.trim().toUpperCase())
  }
  if (lists.brands) {
    const kept = new Set(lists.brands.flatMap((brand) => (brand.id ? [brand.id] : [])))
    forget(db, item.brands.filter((brand) => !kept.has(brand.id)).flatMap((brand) => brand.photos))
    item.brands = lists.brands.map((brand) => brandOf(db, brand, item.brands.find((held) => held.id === brand.id)))
  }
  item.updatedAt = new Date().toISOString()
}

/**
 * Finds the entries of a vehicle an item fits, adding the brand, or the model under its brand, the lists don't hold.
 * @param db The demo's data.
 * @param vehicle The vehicle as sent.
 * @returns Its brand's and model's ids, the model null for any model of the brand, with its generation and version in
 * the catalog (see catalogLinks).
 */
function vehicleOf(db: Db, vehicle: ItemVehicleCreate): StoredItem['vehicles'][number] {
  const brandId = listed(db.vehicleBrands, vehicle.vehicleBrand).id
  const model = vehicle.vehicleModel?.trim()
  if (!model) {
    return { brandId, modelId: null, generationId: null, versionId: null }
  }
  const name = listName(model)
  const held = db.vehicleModels.find((each) => each.brandId === brandId && optionKey(each.name) === optionKey(name))
  const modelId = (held ?? modelOf(db, brandId, name)).id
  return { brandId, modelId, ...catalogLinks(db, brandId, modelId, vehicle) }
}

/**
 * Links a vehicle to the catalog's generation and version, as the API does: the model's generation of the same years
 * and the generation's version of the same name, ignoring case and accents, adding what the catalog lacks at the end
 * of its siblings: the brand (with its letters), the model, a generation named after its place ("G3") and the version.
 * @param db The demo's data.
 * @param brandId The vehicle's brand in the lists.
 * @param modelId Its model in the lists.
 * @param vehicle The vehicle as sent.
 * @returns Its generation's and version's ids, null without a generation.
 */
function catalogLinks(db: Db, brandId: string, modelId: string, vehicle: ItemVehicleCreate): { generationId: string | null; versionId: string | null } {
  if (vehicle.firstYear == null) {
    return { generationId: null, versionId: null }
  }
  let brand = db.catalog.brands.find((each) => each.id === brandId)
  if (!brand) {
    const brandName = db.vehicleBrands.find((each) => each.id === brandId)!.name
    brand = { id: brandId, name: brandName, mark: brandMark(brandName), models: [] }
    db.catalog.brands.push(brand)
  }
  const catalogId = [...db.catalogModels].find(([, held]) => held === modelId)?.[0]
  let model = brand.models.find((each) => each.id === catalogId)
  if (!model) {
    model = { id: crypto.randomUUID(), name: db.vehicleModels.find((each) => each.id === modelId)!.name, generations: [] }
    brand.models.push(model)
    db.catalogModels.set(model.id, modelId)
  }
  const lastYear = vehicle.lastYear ?? null
  let generation = model.generations.find((each) => each.firstYear === vehicle.firstYear && each.lastYear === lastYear)
  if (!generation) {
    generation = { id: crypto.randomUUID(), name: `G${model.generations.length + 1}`, firstYear: vehicle.firstYear, lastYear, versions: [] }
    model.generations.push(generation)
  }
  const versionName = vehicle.version?.trim()
  if (!versionName) {
    return { generationId: generation.id, versionId: null }
  }
  let version = generation.versions.find((each) => optionKey(each.name) === optionKey(versionName))
  if (!version) {
    version = { id: crypto.randomUUID(), name: listName(versionName), years: [] }
    generation.versions.push(version)
  }
  return { generationId: generation.id, versionId: version.id }
}

/**
 * Reads a vehicle's generation and version from the catalog, as the API sends them: the generation's years and its
 * number among its model's generations, and the version's name.
 * @param db The demo's data.
 * @param vehicle The vehicle as the demo keeps it.
 * @returns Its years, number and version, null without them.
 */
function catalogVehicle(db: Db, vehicle: StoredItem['vehicles'][number]) {
  for (const model of db.catalog.brands.flatMap((brand) => brand.models)) {
    const index = model.generations.findIndex((each) => each.id === vehicle.generationId)
    if (index >= 0) {
      const generation = model.generations[index]
      return {
        firstYear: generation.firstYear,
        lastYear: generation.lastYear,
        generationNumber: index + 1,
        version: generation.versions.find((each) => each.id === vehicle.versionId)?.name ?? null,
      }
    }
  }
  return { firstYear: null, lastYear: null, generationNumber: null, version: null }
}

/**
 * Counts the items with a vehicle of a catalog brand or node, or of something under it, which keep it from being deleted.
 * @param db The demo's data.
 * @param id The brand's vehicle brand, or the node.
 * @returns How many items.
 */
function itemsUsing(db: Db, id: string): number {
  const generations = db.catalog.brands.flatMap((brand) =>
    brand.models.flatMap((model) =>
      model.generations.map((generation) => ({ generation, under: [brand.id, model.id, generation.id], versions: generation.versions.map((each) => each.id) })),
    ),
  )
  const generationIds = new Set(generations.filter((each) => each.under.includes(id)).map((each) => each.generation.id))
  const versionIds = new Set(generations.flatMap((each) => each.versions).filter((each) => each === id))
  return db.items.filter((item) => item.vehicles.some((vehicle) => generationIds.has(vehicle.generationId ?? '') || versionIds.has(vehicle.versionId ?? ''))).length
}
