import { createElement, useEffect } from 'react'
import type { Item, ItemBrand } from '@apc/domain/items'
import { testItem } from '@apc/domain/test-items'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { useQuantitySteps } from './useQuantitySteps.ts'

// The taps of − and + of the view by section: shown at once, sent one at a time per brand in the order they were
// made, each brand on its own, and, when one is refused or can't be sent, undone with the taps queued after it, which
// are never sent.

/** The item tapped: two brands, 5 and 2 pieces. */
const ITEM = testItem({ name: 'Pastilha de freio', brands: [brand('1', 5), brand('2', 2)] })
const [FIRST, SECOND] = ITEM.brands

/** What the hook last gave. */
let shown: ReturnType<typeof useQuantitySteps>
/** The steps the server was sent, as "brand code delta", e.g. "BP-1 +1". */
let sent: string[]
/** The most steps the server held at once. */
let busiest: number
/** Tells the server's answer to each step, by its place among the steps sent, from 0. */
let answer: (index: number) => 'saved' | 'refused' | 'unreachable'
/** Holds the server's answers while on, until the test lets them go. */
let hold: { on: boolean; release: () => void }
/** The items the hook handed back as saved, and the failures it told of. */
let saved: Item[]
let failed: string[]

/**
 * Builds a brand of the test item.
 * @param id The end of its id, which also ends its code.
 * @param quantity Its pieces.
 * @returns The brand.
 */
function brand(id: string, quantity: number): ItemBrand {
  return { id: `00000000-0000-4000-b000-${id.padStart(12, '0')}`, partBrand: 'Bosch', code: `BP-${id}`, color: 'N/A', location: 'A-1', quantity, unitPriceCents: 100, photos: [] }
}

/**
 * Uses the hook, as the Inventory does.
 * @returns Nothing on screen.
 */
function Probe() {
  const steps = useQuantitySteps(
    (item) => saved.push(item),
    (item, held) => failed.push(`${item.name} ${held.code}`),
  )
  useEffect(() => {
    shown = steps
  })
  return null
}

beforeEach(() => {
  sent = []
  busiest = 0
  saved = []
  failed = []
  answer = () => 'saved'
  const waiting: (() => void)[] = []
  hold = { on: false, release: () => waiting.splice(0).forEach((go) => go()) }
  let busy = 0
  const quantities = new Map(ITEM.brands.map((each) => [each.id, each.quantity]))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const brandId = String(input instanceof Request ? input.url : input).split('/').at(-2)!
      const { delta } = JSON.parse(String(init?.body)) as { delta: number }
      const index = sent.push(`${ITEM.brands.find((each) => each.id === brandId)!.code} ${delta > 0 ? '+' : ''}${delta}`) - 1
      busy += 1
      busiest = Math.max(busiest, busy)
      if (hold.on) {
        await new Promise<void>((resolve) => waiting.push(resolve))
      }
      busy -= 1
      const outcome = answer(index)
      if (outcome === 'unreachable') {
        throw new TypeError('Failed to fetch')
      }
      if (outcome === 'refused') {
        return Response.json({ statusCode: 409, error: 'Conflict', message: 'Out of range.', reason: 'quantityOutOfRange' }, { status: 409 })
      }
      quantities.set(brandId, quantities.get(brandId)! + delta)
      const brands = ITEM.brands.map((each) => ({ ...each, quantity: quantities.get(each.id)! }))
      return Response.json({ ...ITEM, brands, quantity: brands.reduce((sum, each) => sum + each.quantity, 0) })
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// Taps + three times and − once on one brand while the server holds its answers: all four show at once as +2, the
// server gets one at a time in the order they were made, and once all are saved, none is left to show on top.
test('Web: the taps of a brand show at once and are sent one at a time, in order', async () => {
  await render(createElement(Probe))
  hold.on = true
  for (const delta of [1, 1, 1, -1]) {
    shown.step(ITEM, FIRST, delta)
  }
  await expect.poll(() => shown.steps.get(FIRST.id)).toBe(2)
  await expect.poll(() => sent).toEqual(['BP-1 +1'])
  hold.on = false
  hold.release()

  await expect.poll(() => saved.length).toBe(4)
  expect(sent).toEqual(['BP-1 +1', 'BP-1 +1', 'BP-1 +1', 'BP-1 -1'])
  expect(busiest).toBe(1)
  expect(shown.steps.size).toBe(0)
  expect(saved.at(-1)!.brands[0].quantity).toBe(7)
})

// Taps two brands while the server holds its answers: each brand sends its own tap without waiting for the other's.
test('Web: each brand sends its taps on its own', async () => {
  await render(createElement(Probe))
  hold.on = true
  shown.step(ITEM, FIRST, 1)
  shown.step(ITEM, SECOND, -1)
  await expect.poll(() => sent).toEqual(['BP-1 +1', 'BP-2 -1'])
  expect(busiest).toBe(2)
  hold.on = false
  hold.release()
  await expect.poll(() => saved.length).toBe(2)
})

// The server refuses the second of three taps: the first stays saved, the second and the third are undone, the third
// never sent, the failure names the part, and a tap after it is sent and shown again.
test('Web: a tap refused is undone with the taps queued after it', async () => {
  answer = (index) => (index === 1 ? 'refused' : 'saved')
  await render(createElement(Probe))
  hold.on = true
  for (let tap = 0; tap < 3; tap += 1) {
    shown.step(ITEM, FIRST, -1)
  }
  await expect.poll(() => shown.steps.get(FIRST.id)).toBe(-3)
  hold.on = false
  hold.release()

  await expect.poll(() => failed).toEqual(['Pastilha de freio BP-1'])
  expect(sent).toEqual(['BP-1 -1', 'BP-1 -1'])
  expect(saved).toHaveLength(1)
  expect(shown.steps.size).toBe(0)

  shown.step(ITEM, FIRST, 1)
  await expect.poll(() => saved.length).toBe(2)
  expect(sent.at(-1)).toBe('BP-1 +1')
})

// The server can't be reached: the tap is undone and the failure told, as for a refusal.
test('Web: a tap that can’t be sent is undone', async () => {
  answer = () => 'unreachable'
  await render(createElement(Probe))
  shown.step(ITEM, SECOND, 1)
  await expect.poll(() => failed).toEqual(['Pastilha de freio BP-2'])
  expect(shown.steps.size).toBe(0)
  expect(saved).toHaveLength(0)
})
