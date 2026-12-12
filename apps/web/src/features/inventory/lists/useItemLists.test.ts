import { createElement, useEffect } from 'react'
import { EMPTY_ITEM_LISTS, ITEM_LIST_PATHS, type ItemListKind, type ItemLists } from '@apc/domain/lists'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { useItemLists } from './useItemLists.ts'

// The lists the item form picks from: loaded from the API, and again on reload; a change made through them kept in
// the lists at once, without loading them again, except a merge, which moves names around and loads them again; and
// lists that can't be loaded left empty, so the form offers to create each name.

const CHEVROLET = { id: '00000000-0000-4000-8000-0000000000c1', name: 'Chevrolet' }
const BRAKES = { id: '00000000-0000-4000-8000-0000000000f1', name: 'Freios' }
const ENGINE = { id: '00000000-0000-4000-8000-0000000000f2', name: 'Motor' }
const OPALA = { id: '00000000-0000-4000-8000-0000000000d1', name: 'Opala', vehicleBrandId: CHEVROLET.id }
/** The lists the server holds. */
const SERVER: ItemLists = { categories: [BRAKES, ENGINE], partBrands: [], vehicleBrands: [CHEVROLET], vehicleModels: [OPALA] }

/** What the hook last gave. */
let shown: ReturnType<typeof useItemLists>
/** The lists the server sends, which a test may change. */
let held: ItemLists
/** How many times each list was asked for. */
let loads: number

/** Uses the hook, as the Inventory does. */
function Probe() {
  const lists = useItemLists()
  useEffect(() => {
    shown = lists
  })
  return null
}

/**
 * Answers the next change to a list.
 * @param status Its status.
 * @param body Its JSON body.
 */
function answerChange(status: number, body?: unknown) {
  vi.mocked(fetch).mockResolvedValueOnce(body === undefined ? new Response(null, { status }) : Response.json(body, { status }))
}

beforeEach(() => {
  held = SERVER
  loads = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(input instanceof Request ? input.url : String(input), location.href).pathname.replace(/^\/api/, '')
      const kind = (Object.keys(ITEM_LIST_PATHS) as ItemListKind[]).find((each) => ITEM_LIST_PATHS[each] === path)
      if (kind === 'categories') {
        loads += 1
      }
      return kind ? Response.json(held[kind]) : new Response(null, { status: 404 })
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// Loads the four lists as the server sends them, then again on reload, with what changed on the server.
test('Web: the item form’s lists load, and load again on reload', async () => {
  await render(createElement(Probe))
  await expect.poll(() => shown.lists).toEqual(SERVER)

  held = { ...SERVER, categories: [BRAKES] }
  shown.reload()
  await expect.poll(() => shown.lists.categories).toEqual([BRAKES])
  expect(loads).toBe(2)
})

// A server that can't send the lists leaves them empty, so the form offers to create each name.
test('Web: lists that can’t be loaded stay empty', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 500 }))
  await render(createElement(Probe))
  await new Promise((resolve) => setTimeout(resolve, 50))

  expect(shown.lists).toEqual(EMPTY_ITEM_LISTS)
})

// A name created, renamed or deleted shows in its list at once, with no new load; one the server refuses changes
// nothing. A merge moves names, a brand's models too, so the lists load again.
test('Web: a change to a list shows at once, and a merge loads the lists again', async () => {
  await render(createElement(Probe))
  await expect.poll(() => shown.lists).toEqual(SERVER)

  const clutch = { id: '00000000-0000-4000-8000-0000000000f3', name: 'Embreagem' }
  answerChange(201, clutch)
  expect(await shown.create('categories', 'embreagem')).toEqual(clutch)
  await expect.poll(() => shown.lists.categories).toEqual([clutch, BRAKES, ENGINE])

  answerChange(200, { ...ENGINE, name: 'Motor e câmbio' })
  expect(await shown.rename('categories', ENGINE.id, 'Motor e câmbio')).toEqual({ ...ENGINE, name: 'Motor e câmbio' })
  await expect.poll(() => shown.lists.categories.map((entry) => entry.name)).toEqual(['Embreagem', 'Freios', 'Motor e câmbio'])

  answerChange(204)
  expect(await shown.remove('categories', clutch.id)).toBe(true)
  await expect.poll(() => shown.lists.categories.map((entry) => entry.name)).toEqual(['Freios', 'Motor e câmbio'])

  answerChange(500)
  expect(await shown.create('categories', 'Elétrica')).toBeNull()
  answerChange(500)
  expect(await shown.rename('categories', BRAKES.id, 'Freio')).toBeNull()
  answerChange(500)
  expect(await shown.remove('categories', BRAKES.id)).toBe(false)
  answerChange(500)
  expect(await shown.merge('categories', BRAKES.id, ENGINE.id)).toBeNull()
  expect(shown.lists.categories.map((entry) => entry.name)).toEqual(['Freios', 'Motor e câmbio'])
  expect(loads).toBe(1)

  held = { ...SERVER, categories: [ENGINE] }
  answerChange(200, { moved: 4 })
  expect(await shown.merge('categories', BRAKES.id, ENGINE.id)).toBe(4)
  await expect.poll(() => shown.lists.categories).toEqual([ENGINE])
  expect(loads).toBe(2)
})
