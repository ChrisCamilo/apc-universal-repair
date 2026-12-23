import { createElement, useEffect } from 'react'
import type { Item } from '@apc/domain/items'
import { SCROLL_PAGE_SIZE } from '@apc/domain/list-query'
import { testItem } from '@apc/domain/test-items'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { useItemPages, type ItemPagesState } from './useItemPages.ts'

// A list query's pages, as a phone's list loads them while it scrolls: joined in order, fetching only the pages not
// loaded yet, starting over for a new query, and loading every page shown again on a reload while it keeps showing
// what it has, so the list stays where it was.

/** The first page's query, as the Inventory writes it. */
const QUERY = `pageSize=${SCROLL_PAGE_SIZE}`
/** The server's items: two full pages and part of a third. */
const ITEMS: Item[] = Array.from({ length: SCROLL_PAGE_SIZE * 2 + 5 }, (_, index) => testItem({ name: `Peça ${index + 1}` }))

/** What the hook last gave. */
let shown: ItemPagesState & { reload: () => void; replace: (item: Item) => void }
/** The pages the server was asked for, as "page" or "query · page" for another query. */
let asked: string[]
/** The items the server holds, which a test may change. */
let held: Item[]
/** Holds the server's answers while on, until the test lets them all go. */
let hold: { on: boolean; release: () => void }

/**
 * Uses the hook, as the Inventory does.
 * @param props The query, how many pages, and whether to fetch.
 * @returns Nothing on screen.
 */
function Probe({ query, pages, enabled = true }: { query: string; pages: number; enabled?: boolean }) {
  const state = useItemPages(query, pages, enabled)
  useEffect(() => {
    shown = state
  })
  return null
}

/**
 * Tells the items a state shows.
 * @returns Their names, or the state's status while it shows none.
 */
function names(): string[] | string {
  return shown.status === 'ready' ? shown.items.map((item) => item.name) : shown.status
}

/**
 * Names a slice of the items.
 * @param from The first, from 0.
 * @param to The one after the last.
 * @param items The items, the server's unless given.
 * @returns Their names.
 */
function slice(from: number, to: number, items = held): string[] {
  return items.slice(from, to).map((item) => item.name)
}

beforeEach(() => {
  asked = []
  held = ITEMS
  const waiting: (() => void)[] = []
  hold = {
    on: false,
    release: () => waiting.splice(0).forEach((answer) => answer()),
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input), location.href)
      const page = Number(url.searchParams.get('page'))
      const size = Number(url.searchParams.get('pageSize'))
      url.searchParams.delete('page')
      const query = url.searchParams.toString()
      asked.push(query === QUERY ? String(page) : `${query} · ${page}`)
      if (hold.on) {
        await new Promise<void>((resolve) => waiting.push(resolve))
      }
      const matching = held.filter((item) => item.name.includes(url.searchParams.get('q') ?? ''))
      return Response.json({ items: matching.slice((page - 1) * size, page * size), total: matching.length })
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// Shows one page, then three: the first stays while the next two come, with more on its way, and then all three
// show in order, the server asked for the second and the third only. Back to two pages, the ones held show.
test('Web: the list’s pages join in order, fetching only the ones not loaded', async () => {
  const screen = await render(createElement(Probe, { query: QUERY, pages: 1 }))
  await expect.poll(names).toEqual(slice(0, SCROLL_PAGE_SIZE))
  expect(shown).toMatchObject({ total: ITEMS.length, more: false })

  hold.on = true
  await screen.rerender(createElement(Probe, { query: QUERY, pages: 3 }))
  expect(names()).toEqual(slice(0, SCROLL_PAGE_SIZE))
  expect(shown).toMatchObject({ more: true })
  hold.on = false
  hold.release()

  await expect.poll(names).toEqual(slice(0, ITEMS.length))
  expect(shown).toMatchObject({ total: ITEMS.length, more: false })
  expect(asked).toEqual(['1', '2', '3'])

  await screen.rerender(createElement(Probe, { query: QUERY, pages: 2 }))
  expect(names()).toEqual(slice(0, SCROLL_PAGE_SIZE * 2))
  expect(asked).toEqual(['1', '2', '3'])
})

// A search makes a new query: its first page replaces the pages shown, though the list had more of the old one.
test('Web: a new query starts over from its first page', async () => {
  const screen = await render(createElement(Probe, { query: QUERY, pages: 2 }))
  await expect.poll(names).toEqual(slice(0, SCROLL_PAGE_SIZE * 2))

  await screen.rerender(createElement(Probe, { query: `q=Peça+1&${QUERY}`, pages: 1 }))

  const found = ITEMS.filter((item) => item.name.includes('Peça 1'))
  await expect.poll(names).toEqual(slice(0, SCROLL_PAGE_SIZE, found))
  expect(shown).toMatchObject({ total: found.length })
  expect(asked).toEqual(['1', '2', `q=Pe%C3%A7a+1&${QUERY} · 1`])
})

// After an item is saved, the list loads every page shown again; until they come it keeps showing the old ones, so it
// doesn't jump back to the top, and then it shows what changed.
test('Web: a reload keeps the pages shown until the new ones come', async () => {
  await render(createElement(Probe, { query: QUERY, pages: 2 }))
  await expect.poll(names).toEqual(slice(0, SCROLL_PAGE_SIZE * 2))

  held = [testItem({ name: 'Peça nova' }), ...ITEMS]
  hold.on = true
  shown.reload()
  await expect.poll(() => asked.length).toBeGreaterThan(2)
  expect(names()).toEqual(slice(0, SCROLL_PAGE_SIZE * 2, ITEMS))
  hold.on = false
  hold.release()

  await expect.poll(names).toEqual(slice(0, SCROLL_PAGE_SIZE * 2))
  expect(names()[0]).toBe('Peça nova')
  expect(asked).toEqual(['1', '2', '1', '2'])
})

// An item changed takes its place on the page at once, asking the server for nothing; since the change may move it to
// another page, the next page asked for loads the first again too, so no item shows twice or is left out.
test('Web: an item replaced keeps its place until the next page loads the list again', async () => {
  const screen = await render(createElement(Probe, { query: QUERY, pages: 1 }))
  await expect.poll(names).toEqual(slice(0, SCROLL_PAGE_SIZE))

  const changed = { ...ITEMS[0], name: 'Peça mudada' }
  shown.replace(changed)
  await expect.poll(names).toEqual(['Peça mudada', ...slice(1, SCROLL_PAGE_SIZE)])
  expect(asked).toEqual(['1'])

  held = [...ITEMS.slice(1), changed]
  await screen.rerender(createElement(Probe, { query: QUERY, pages: 2 }))
  await expect.poll(names).toEqual(slice(0, SCROLL_PAGE_SIZE * 2))
  expect(asked).toEqual(['1', '1', '2'])
})

// A page the server fails to send shows the error; loading again shows as loading, then the pages.
test('Web: a failed page shows the error, and a reload loads it again', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 500 }))
  await render(createElement(Probe, { query: QUERY, pages: 1 }))
  await expect.poll(names).toBe('error')

  shown.reload()
  await expect.poll(names).toEqual(slice(0, SCROLL_PAGE_SIZE))
})

// Off, as while the Inventory waits for the session, the hook stays loading and asks the server for nothing.
test('Web: the pages aren’t fetched while the list is off', async () => {
  await render(createElement(Probe, { query: QUERY, pages: 2, enabled: false }))
  await new Promise((resolve) => setTimeout(resolve, 50))

  expect(names()).toBe('loading')
  expect(asked).toEqual([])
})
