import { COMMON_TEXTS, COMPONENT_TEXTS } from '@apc/domain/app-texts'
import { IMPORT_TUTORIAL_CODES, type ImportTutorialScreen } from '@apc/domain/import-tutorial'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import type { Locale } from '@apc/domain/locale'
import { testItem } from '@apc/domain/test-items'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { TOUR_CARD_GAP, TOUR_SPOT_PADDING } from '@apc/ui-spec/tour'
import { afterEach, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../../index.css'
import { LocaleContext } from '../../../app/useLocale.ts'
import { BOTTOM_BAR_HEIGHT } from '../../dashboard/DashboardLayout.styles.ts'
import { ImportTutorial } from './ImportTutorial.tsx'

// The import tour on the web, over a page built as the Inventory tab draws it: it points at Mais ações (a phone's "⋯"),
// then at Importar Peças once the menu or the sheet is open, so the card doesn't cover it; later at the first test
// item's row; and on a phone its card keeps clear of the bottom bar while Importar Peças is closed. The Tour's own
// tests check how it draws.

/** The Inventory tab as the tour sees it, before Importar Peças opens. */
const CLOSED: Omit<ImportTutorialScreen<Element>, 'target'> = {
  importer: null,
  templateTaken: false,
  items: [],
  busy: false,
  phone: false,
  openImporter: () => {},
  takeTemplate: () => {},
  chooseSample: () => {},
  importSample: () => {},
}

/** What the page shows around the tour. */
type PageProps = {
  /** Mais ações' menu, on the desktop, or a phone's sheet, while open. */
  open?: 'menu' | 'sheet'
  /** Whether the first test item's row is in the list. */
  row?: boolean
  screen?: Partial<typeof CLOSED>
  locale?: Locale
}

/**
 * Draws the Inventory tab's parts the tour points at, and the tour over them.
 * @param props What the page shows.
 * @returns The page.
 */
function Inventory({ open, row = false, screen = {}, locale = 'pt-BR' }: PageProps) {
  const importItems = INVENTORY_SCREEN_TEXTS[locale].importItems
  return (
    <LocaleContext value={{ locale, setLocale: () => {} }}>
      <div className="flex justify-end p-4">
        <button data-tour="more-actions">{COMMON_TEXTS[locale].moreActions}</button>
      </div>
      {open === 'menu' && (
        <div role="menu" className="ml-auto w-48">
          <div role="menuitem">{importItems}</div>
        </div>
      )}
      {open === 'sheet' && (
        <dialog open className="fixed inset-x-0 bottom-0">
          <button>{importItems}</button>
        </dialog>
      )}
      <button data-tour="import-template">Baixar modelo</button>
      <table>
        <tbody>
          <tr>
            <td>Filtro de óleo</td>
          </tr>
          {row && (
            <tr data-testid="row">
              <td>Item de teste do CSV 1</td>
              <td>{IMPORT_TUTORIAL_CODES[0]}</td>
            </tr>
          )}
        </tbody>
      </table>
      <ImportTutorial open onClose={() => {}} screen={{ ...CLOSED, ...screen }} code={IMPORT_TUTORIAL_CODES[0]} />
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

// On the desktop the first step rings Mais ações; once its menu is open it rings Importar Peças in the menu, which
// the card would cover if it stayed on the button.
test('Web: the import tour points at Mais ações, then at Importar Peças in its menu', async () => {
  const screen = await render(<Inventory />)
  await expect.element(screen.getByText('Clique em Mais ações e escolha Importar Peças.')).toBeVisible()
  await ringed(screen.getByRole('button', { name: 'Mais ações' }).element())

  await screen.rerender(<Inventory open="menu" />)
  await ringed(screen.getByRole('menuitem', { name: 'Importar Peças' }).element())
})

// In English the menu item is found by its English name.
test('Web: in English the import tour finds Import parts in the menu', async () => {
  const screen = await render(<Inventory open="menu" locale="en-US" />)
  await expect.element(screen.getByText('Click More actions and choose Import parts.')).toBeVisible()
  await ringed(screen.getByRole('menuitem', { name: 'Import parts' }).element())
})

// On a phone the first step rings the "⋯", its card clear of the bottom bar; with the sheet open it rings the sheet's
// Importar Peças. Once Importar Peças opens, its dialog covers the bar, so the card goes down to the screen's edge.
test('Web: on a phone the import tour keeps clear of the bottom bar until Importar Peças opens', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await render(<Inventory screen={{ phone: true }} />)
  await expect.element(screen.getByText('Toque no ⋯ do Estoque e em Importar Peças.')).toBeVisible()
  await ringed(screen.getByRole('button', { name: 'Mais ações' }).element())
  await expect.poll(() => card().bottom).toBeCloseTo(MIN_MOBILE_HEIGHT - BOTTOM_BAR_HEIGHT - TOUR_CARD_GAP, 0)

  await screen.rerender(<Inventory open="sheet" screen={{ phone: true }} />)
  await ringed(screen.getByRole('button', { name: 'Importar Peças' }).element())

  await screen.rerender(<Inventory screen={{ phone: true, importer: { codes: [], errors: 0 } }} />)
  await ringed(screen.getByRole('button', { name: 'Baixar modelo' }).element())
  await expect.poll(() => card().bottom).toBeCloseTo(MIN_MOBILE_HEIGHT - TOUR_CARD_GAP, 0)
})

// With the sample file read and imported, the tour goes on to the list, where it rings the first test item's row,
// found by its part code among the others.
test('Web: the import tour points at the first test item’s row once it is imported', async () => {
  const imported = { templateTaken: true, items: IMPORT_TUTORIAL_CODES.map((code) => testItem({ code })) }
  const screen = await render(<Inventory row screen={{ ...imported, importer: { codes: IMPORT_TUTORIAL_CODES, errors: 0 } }} />)
  const next = screen.getByRole('button', { name: COMPONENT_TEXTS['pt-BR'].tour.next })
  await expect.element(screen.getByText('Confira antes')).toBeVisible()
  await next.click()
  await expect.element(screen.getByText('Importe', { exact: true })).toBeVisible()

  await screen.rerender(<Inventory row screen={imported} />)
  await expect.element(screen.getByText('Na lista')).toBeVisible()
  await ringed(screen.getByTestId('row').element())
})
