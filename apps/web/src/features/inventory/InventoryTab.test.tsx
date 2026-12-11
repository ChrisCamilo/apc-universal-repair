import type { AuthService, SessionUser } from '@apc/domain/auth'
import { COMMON_TEXTS } from '@apc/domain/app-texts'
import { listItems } from '@apc/domain/item-filters'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { itemListQuerySchema, type Item } from '@apc/domain/items'
import { ITEM_LIST_PATHS, type ItemListKind } from '@apc/domain/lists'
import { DEFAULT_LOCALE } from '@apc/domain/locale'
import { TEST_CATALOG_DATA } from '@apc/domain/test-catalog'
import { testItem } from '@apc/domain/test-items'
import { itemListsOf } from '@apc/domain/test-lists'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH } from '@apc/ui-spec/screens'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { ToastProvider } from '../../components/Toast'
import '../../app/fonts.ts'
import '../../index.css'
import { SessionProvider } from '../auth/SessionProvider.tsx'
import { DashboardLayout } from '../dashboard/DashboardLayout.tsx'
import { InventoryTab } from './InventoryTab.tsx'

// The Inventory tab as the Dashboard opens it, against a stand-in server: loading rows until the items come, the
// error with a way to load again, the empty inventory, and the list loading again after an item is saved. The list's
// filters, form and the rest are the E2E's (docs/testing.md, Coverage map).

const texts = INVENTORY_SCREEN_TEXTS[DEFAULT_LOCALE]
const common = COMMON_TEXTS[DEFAULT_LOCALE]
/** A user who has seen the Inventory's tutorial, so nothing opens over the list. */
const USER: SessionUser = { id: 'user-test', username: 'test.user', displayName: 'Test User', initials: 'TU', inventoryTutorialSeen: true }
const AUTH: AuthService = {
  login: async () => null,
  pair: async () => ({ refused: '' }),
  register: async () => ({ refused: '' }),
  deviceStatus: async () => 'authorized',
  logout: async () => {},
  markInventoryTutorialSeen: async (user) => user,
  currentUser: async () => USER,
}
const FILTER = testItem({ name: 'Filtro de óleo', code: 'W 712', category: 'Motor', partBrand: 'Mann', quantity: 8 })
const PADS = testItem({ name: 'Pastilha de freio', code: 'N-123', category: 'Freios', partBrand: 'Cobreq', quantity: 2 })

/** The server's items, which a save changes. */
let held: Item[]
/** How many times the page of the list was asked for. */
let pageLoads: number
/** The server's answers to the list's page, waiting for the test to let them go while on. */
let hold: { on: boolean; release: () => void }

/**
 * Answers the API's requests as the server would: the items and the page a list query asks for, the lists and the
 * catalog, and an item's edit, kept in the items.
 * @param input The request's address.
 * @param init The request.
 * @returns The answer.
 */
async function serve(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  const path = url.pathname.replace(/^\/api/, '')
  if (path === '/items' && url.searchParams.has('page')) {
    pageLoads += 1
    if (hold.on) {
      await new Promise<void>((resolve) => (hold.release = resolve))
    }
  }
  if (path === '/items') {
    return Response.json(listItems(held, itemListQuerySchema.parse(Object.fromEntries(url.searchParams))))
  }
  const edited = path.match(/^\/items\/([^/]+)$/)
  if (edited && init?.method === 'PATCH') {
    const changes = JSON.parse(String(init.body)) as Partial<Item>
    held = held.map((item) => (item.id === edited[1] ? { ...item, name: changes.name ?? item.name } : item))
    return Response.json(held.find((item) => item.id === edited[1]))
  }
  const kind = (Object.keys(ITEM_LIST_PATHS) as ItemListKind[]).find((each) => ITEM_LIST_PATHS[each] === path)
  if (kind) {
    return Response.json(itemListsOf(held)[kind])
  }
  return path === '/catalog' ? Response.json(TEST_CATALOG_DATA) : new Response(null, { status: 404 })
}

/**
 * Opens the Dashboard on the Inventory, as a logged user.
 * @returns The screen.
 */
function openInventory() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/inventory']}>
        <SessionProvider auth={AUTH}>
          <Routes>
            <Route path="/" element={<DashboardLayout userMenu={null} />}>
              <Route path="inventory" element={<InventoryTab />} />
            </Route>
          </Routes>
        </SessionProvider>
      </MemoryRouter>
    </ToastProvider>,
  )
}

beforeEach(async () => {
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  held = [FILTER, PADS]
  pageLoads = 0
  hold = { on: false, release: () => {} }
  vi.stubGlobal('fetch', vi.fn(serve))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// The list shows loading rows while the server hasn't sent the page, then the items in their place.
test('Web: the Inventory shows loading rows until its items come', async () => {
  hold.on = true
  const screen = await openInventory()
  await expect.element(screen.getByTestId('inventory.inventory-tab.loading')).toBeVisible()
  expect(screen.getByText(FILTER.name).query()).toBeNull()

  hold.on = false
  hold.release()
  await expect.element(screen.getByText(FILTER.name)).toBeVisible()
  expect(screen.getByTestId('inventory.inventory-tab.loading').query()).toBeNull()
})

// A server that fails to send the list leaves the error in its place, with Tentar de novo, which loads it. The button
// is clicked through the page: the test runner's click also brings the window to the foreground, which loads the list
// by itself (useAutoReload).
test('Web: an Inventory that can’t load says so, and Tentar de novo loads it', async () => {
  vi.mocked(fetch).mockImplementation(async (input, init) =>
    String(input instanceof Request ? input.url : input).includes('/items') ? new Response(null, { status: 500 }) : serve(input, init),
  )
  const screen = await openInventory()
  await expect.element(screen.getByText(texts.error.title)).toBeVisible()

  vi.mocked(fetch).mockImplementation(serve)
  ;(screen.getByRole('button', { name: common.retry }).element() as HTMLElement).click()
  await expect.element(screen.getByText(FILTER.name)).toBeVisible()
  expect(screen.getByText(texts.error.title).query()).toBeNull()
  expect(pageLoads).toBe(1)
})

// An inventory with no items says so, and offers to add the first one.
test('Web: an empty Inventory offers to add the first item', async () => {
  held = []
  const screen = await openInventory()

  await expect.element(screen.getByText(texts.empty.none.title)).toBeVisible()
  await screen.getByRole('button', { name: texts.newItem }).last().click()
  await expect.element(screen.getByLabelText('Nome')).toBeVisible()
})

// An item renamed through its form: once saved, the list loads its page again and shows the new name, keeping the
// rows on screen while it loads rather than going back to loading.
test('Web: after an item is saved the list loads again and shows the change', async () => {
  const screen = await openInventory()
  await expect.element(screen.getByText(FILTER.name)).toBeVisible()
  const before = pageLoads

  await screen.getByRole('button', { name: common.editNamed(FILTER.name) }).click()
  await screen.getByLabelText('Nome').fill('Filtro de óleo Mann')
  hold.on = true
  await screen.getByRole('button', { name: texts.form.saveChanges }).click()

  await expect.poll(() => pageLoads).toBe(before + 1)
  expect(screen.getByTestId('inventory.inventory-tab.loading').query()).toBeNull()
  await expect.element(screen.getByText(PADS.name)).toBeVisible()
  hold.on = false
  hold.release()
  await expect.element(screen.getByText('Filtro de óleo Mann')).toBeVisible()
})
