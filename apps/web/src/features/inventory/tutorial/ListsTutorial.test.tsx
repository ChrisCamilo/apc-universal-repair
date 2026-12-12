import { COMMON_TEXTS } from '@apc/domain/app-texts'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { LISTS_TUTORIAL_NAMES, type ListsTutorialScreen } from '@apc/domain/lists-tutorial'
import type { Locale } from '@apc/domain/locale'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { TOUR_CARD_GAP, TOUR_SPOT_PADDING } from '@apc/ui-spec/tour'
import { afterEach, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../../index.css'
import { LocaleContext } from '../../../app/useLocale.ts'
import { BOTTOM_BAR_HEIGHT } from '../../dashboard/DashboardLayout.styles.ts'
import { ListsTutorial } from './ListsTutorial.tsx'

// The lists tour on the web, over a page built as the Inventory tab draws it: it points at Mais ações (a phone's "⋯"),
// then at Gerenciar listas once the menu or the sheet is open, so the card doesn't cover it; at a test category's row,
// or the field renaming it once its pencil is clicked; and at Juntar once the question asks. On a phone its card keeps
// clear of the bottom bar while Gerenciar listas is closed. The Tour's own tests check how it draws.

const { first, second, renamed } = LISTS_TUTORIAL_NAMES
/** The Inventory tab as the tour sees it, before Gerenciar listas opens, with the tour's two test categories. */
const CLOSED: Omit<ListsTutorialScreen<Element>, 'target'> = {
  managing: false,
  categories: [first, second],
  merging: false,
  removing: null,
  busy: false,
  phone: false,
  openLists: () => {},
  rename: () => {},
  merge: () => {},
  remove: () => {},
}

/** What the page shows around the tour. */
type PageProps = {
  /** Mais ações' menu, on the desktop, or a phone's sheet, while open. */
  open?: 'menu' | 'sheet'
  /** In Gerenciar listas, the first test category's row, or the field renaming it once its pencil is clicked. */
  entry?: 'row' | 'renaming'
  /** Whether the question to join two names shows its Juntar. */
  join?: boolean
  screen?: Partial<typeof CLOSED>
  locale?: Locale
}

/**
 * Draws the Inventory tab's parts the tour points at, and the tour over them.
 * @param props What the page shows.
 * @returns The page.
 */
function Inventory({ open, entry, join = false, screen = {}, locale = 'pt-BR' }: PageProps) {
  const manage = INVENTORY_SCREEN_TEXTS[locale].lists.title
  return (
    <LocaleContext value={{ locale, setLocale: () => {} }}>
      <div className="flex justify-end p-4">
        <button data-tour="more-actions">{COMMON_TEXTS[locale].moreActions}</button>
      </div>
      {open === 'menu' && (
        <div role="menu" className="ml-auto w-48">
          <div role="menuitem">{manage}</div>
        </div>
      )}
      {open === 'sheet' && (
        <dialog open className="fixed inset-x-0 bottom-0">
          <button>{manage}</button>
        </dialog>
      )}
      <ul className="w-80 p-4">
        {entry === 'row' && (
          <li data-tour="entry-first" data-testid="row">
            {first}
          </li>
        )}
        {entry === 'renaming' && (
          <li>
            <input aria-label="Novo nome" data-tour="list-rename" defaultValue={first} />
          </li>
        )}
        <li>{second}</li>
      </ul>
      {join && <button data-tour="merge">Juntar</button>}
      <ListsTutorial open onClose={() => {}} screen={{ ...CLOSED, ...screen }} />
    </LocaleContext>
  )
}

/**
 * Tells where the tour's spotlight is.
 * @returns Its box, or null while it rings nothing.
 */
function spotlight(): DOMRect | null {
  return document.querySelector('[data-testid="common.tour.spotlight"]')?.getBoundingClientRect() ?? null
}

/**
 * Waits for the spotlight to ring an element: its whole box, as it slides from one target to the next.
 * @param target The element.
 */
async function ringed(target: Element) {
  const box = target.getBoundingClientRect()
  const ring = [box.left - TOUR_SPOT_PADDING, box.top - TOUR_SPOT_PADDING, box.width + 2 * TOUR_SPOT_PADDING]
  await expect
    .poll(() => {
      const spot = spotlight()
      return spot ? [spot.left, spot.top, spot.width].map((each, at) => Math.abs(each - ring[at]) < 0.01) : []
    })
    .toEqual([true, true, true])
}

/**
 * Finds the tour's card.
 * @returns Its box.
 */
function card(): DOMRect {
  return document.querySelector('[data-testid="common.tour.card"]')!.getBoundingClientRect()
}

afterEach(async () => {
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

// On the desktop the first step rings Mais ações, and once its menu is open, Gerenciar listas in it.
test('Web: the lists tour points at Mais ações, then at Gerenciar listas in its menu', async () => {
  const screen = await render(<Inventory />)
  await expect.element(screen.getByText('Abra Gerenciar listas')).toBeVisible()
  await ringed(screen.getByRole('button', { name: 'Mais ações' }).element())

  await screen.rerender(<Inventory open="menu" />)
  await ringed(screen.getByRole('menuitem', { name: 'Gerenciar listas' }).element())
})

// In English the menu item is found by its English name.
test('Web: in English the lists tour finds Manage lists in the menu', async () => {
  const screen = await render(<Inventory open="menu" locale="en-US" />)
  await expect.element(screen.getByText('Open Manage lists')).toBeVisible()
  await ringed(screen.getByRole('menuitem', { name: 'Manage lists' }).element())
})

// With Gerenciar listas open the tour rings the first test category's row; once its pencil turns it into the field
// that renames it, the row's mark is gone and the tour rings the field.
test('Web: the lists tour points at the test category, then at the field renaming it', async () => {
  const screen = await render(<Inventory entry="row" screen={{ managing: true }} />)
  await expect.element(screen.getByText('Renomeie')).toBeVisible()
  await ringed(screen.getByTestId('row').element())

  await screen.rerender(<Inventory entry="renaming" screen={{ managing: true }} />)
  await ringed(screen.getByRole('textbox', { name: 'Novo nome' }).element())
})

// Renamed into the second's name, the question to join them opens: the tour waits on Juntar, ringing nothing until it
// shows, then rings it.
test('Web: the lists tour points at Juntar once the question shows it', async () => {
  const merging = { managing: true, categories: [renamed, second], merging: true }
  const screen = await render(<Inventory screen={merging} />)
  await expect.element(screen.getByText('Confirme a junção')).toBeVisible()
  await expect.poll(spotlight).toBeNull()

  await screen.rerender(<Inventory join screen={merging} />)
  await ringed(screen.getByRole('button', { name: 'Juntar' }).element())
})

// On a phone the first step rings the "⋯", its card clear of the bottom bar, then the sheet's Gerenciar listas. Once
// Gerenciar listas opens, its dialog covers the bar, so the card goes down to the screen's edge.
test('Web: on a phone the lists tour keeps clear of the bottom bar until Gerenciar listas opens', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await render(<Inventory screen={{ phone: true }} />)
  await expect.element(screen.getByText(/Toque no ⋯ do Estoque e em Gerenciar listas/)).toBeVisible()
  await ringed(screen.getByRole('button', { name: 'Mais ações' }).element())
  await expect.poll(() => card().bottom).toBeCloseTo(MIN_MOBILE_HEIGHT - BOTTOM_BAR_HEIGHT - TOUR_CARD_GAP, 0)

  await screen.rerender(<Inventory open="sheet" screen={{ phone: true }} />)
  await ringed(screen.getByRole('button', { name: 'Gerenciar listas' }).element())

  await screen.rerender(<Inventory entry="row" screen={{ phone: true, managing: true }} />)
  await ringed(screen.getByTestId('row').element())
  await expect.poll(() => card().bottom).toBeCloseTo(MIN_MOBILE_HEIGHT - TOUR_CARD_GAP, 0)
})
