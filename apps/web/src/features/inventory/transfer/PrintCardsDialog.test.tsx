import type { Item } from '@apc/domain/items'
import { NO_LOCATION_KEY, sectionKey } from '@apc/domain/item-sections'
import type { Locale } from '@apc/domain/locale'
import { testItem } from '@apc/domain/test-items'
import { MODES, STYLES } from '@apc/tokens/theme'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../../app/fonts.ts'
import '../../../index.css'
import { themeCss } from '../../../app/theme.ts'
import { LocaleContext } from '../../../app/useLocale.ts'
import { ToastProvider } from '../../../components/Toast'
import type { DesktopBridge } from '../../desktop/desktopBridge.ts'
import { PrintCardsDialog } from './PrintCardsDialog.tsx'

/** The test stock: two rows in Seção 02, one of them with no stock, one with no stock in Seção 10, one with no location. */
const STOCK: Item[] = [
  part(1, 'Pastilha de freio', 'BP-1020', 'Seção 02', 4),
  part(2, 'Filtro de óleo', 'W 712/95', 'Seção 02', 0),
  part(3, 'Amortecedor', 'AM-501', 'Seção 10', 0),
  part(4, 'Vela de ignição', 'BPR6ES', null, 12),
]
const root = document.documentElement

/**
 * Makes an item of one brand.
 * @param id A number for its id.
 * @param name Its name.
 * @param code Its code.
 * @param location Its location.
 * @param quantity Its quantity.
 * @returns The item.
 */
function part(id: number, name: string, code: string, location: string | null, quantity: number): Item {
  return testItem({ id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`, name, code, location, quantity })
}

/**
 * Renders the dialog open, with the app's toasts.
 * @param props The stock, the sections chosen at first, every one by default, the language, and what closing does.
 * @returns The rendered screen.
 */
async function open(props: { stock?: Item[]; initial?: ReadonlySet<string>; locale?: Locale; onClose?: () => void } = {}) {
  return render(
    <LocaleContext.Provider value={{ locale: props.locale ?? 'pt-BR', setLocale: () => {} }}>
      <ToastProvider>
        <PrintCardsDialog open stock={props.stock ?? STOCK} initial={props.initial ?? null} onClose={props.onClose ?? (() => {})} />
      </ToastProvider>
    </LocaleContext.Provider>,
  )
}

/**
 * Finds the print page's cards, which are out of sight on screen.
 * @returns Their sections' names, in order.
 */
function printedNames(): (string | null)[] {
  return [...document.querySelectorAll('[data-testid="inventory.section-sheets.sheet.cards.card.header.name"]')].map((name) => name.textContent)
}

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = themeCss()
  document.head.append(style)
})

beforeEach(async () => {
  root.dataset.style = 'anos80'
  root.dataset.mode = 'night'
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

afterEach(() => {
  vi.restoreAllMocks()
  delete window.apcDesktop
})

// Every section of the stock is listed with its count and chosen, the one with no location too, and what will be
// printed is counted; a section turned off leaves the counts.
test('Web: the print dialog lists every section and counts what is printed', async () => {
  const screen = await open()
  const boxes = screen.getByRole('group', { name: 'Seções para imprimir' }).getByRole('checkbox')
  expect(boxes.elements().map((box) => [box.getAttribute('aria-label'), box.getAttribute('aria-checked')])).toEqual([
    ['Seção 02, 2 itens', 'true'],
    ['Seção 10, 1 item', 'true'],
    ['Sem local, 1 item', 'true'],
  ])
  await expect.element(screen.getByText('3 cartões · 4 itens · 16 peças · cerca de 1 folha')).toBeVisible()
  await screen.getByRole('checkbox', { name: 'Seção 02, 2 itens' }).click()
  await expect.element(screen.getByText('2 cartões · 2 itens · 12 peças · cerca de 1 folha')).toBeVisible()
})

// "Nenhuma" leaves nothing to print, so Gerar PDF can't be pressed, and says so; "Todas" chooses them all again.
test('Web: Gerar PDF needs a section chosen', async () => {
  const screen = await open()
  const submit = screen.getByRole('button', { name: 'Gerar PDF' })
  await screen.getByRole('button', { name: 'Nenhuma' }).click()
  await expect.element(submit).toBeDisabled()
  await expect.element(screen.getByText('Escolha ao menos uma seção.')).toBeVisible()
  await screen.getByRole('button', { name: 'Todas' }).click()
  await expect.element(submit).toBeEnabled()
})

// The dialog opens with only the sections given chosen, as a section's own print button asks, the one with no location
// included.
test('Web: the print dialog opens with the sections given', async () => {
  const screen = await open({ initial: new Set([NO_LOCATION_KEY]) })
  await expect.element(screen.getByRole('checkbox', { name: 'Sem local, 1 item' })).toHaveAttribute('aria-checked', 'true')
  await expect.element(screen.getByRole('checkbox', { name: 'Seção 02, 2 itens' })).toHaveAttribute('aria-checked', 'false')
  await expect.element(screen.getByText('1 cartão · 1 item · 12 peças · cerca de 1 folha')).toBeVisible()
})

// With the switch off, the parts with no stock leave the counts, and a section left with none gets no card, which the
// dialog says; with only that section chosen there is nothing to print.
test('Web: the parts out of stock can be left out', async () => {
  const screen = await open()
  await screen.getByRole('switch', { name: 'Incluir as peças sem estoque' }).click()
  await expect.element(screen.getByText('2 cartões · 2 itens · 16 peças · cerca de 1 folha')).toBeVisible()
  await expect.element(screen.getByText('1 seção fica sem cartão: nenhuma peça dela tem estoque.')).toBeVisible()
  await screen.getByRole('button', { name: 'Nenhuma' }).click()
  await screen.getByRole('checkbox', { name: 'Seção 10, 0 itens' }).click()
  await expect.element(screen.getByRole('button', { name: 'Gerar PDF' })).toBeDisabled()
})

// In a browser, Gerar PDF lays out the cards chosen and opens the print dialog under the file's name; once it closes,
// the page has its title back and the dialog closes. The cards stay for a browser still drawing them, and leave when
// the user is back on the page.
test('Web: Gerar PDF prints the cards from the browser', async () => {
  const title = document.title
  const closed = vi.fn()
  const printed = vi.spyOn(window, 'print').mockImplementation(() => {
    expect(document.title).toMatch(/^cartoes-estoque-\d{4}-\d{2}-\d{2}$/)
    expect(printedNames()).toEqual(['Seção 02', 'Sem local'])
    window.dispatchEvent(new Event('afterprint'))
  })
  const screen = await open({ initial: new Set([sectionKey('Seção 02'), NO_LOCATION_KEY]), onClose: closed })
  await screen.getByRole('button', { name: 'Gerar PDF' }).click()
  await vi.waitFor(() => expect(closed).toHaveBeenCalledOnce())
  expect(printed).toHaveBeenCalledOnce()
  expect(document.title).toBe(title)
  expect(printedNames()).toHaveLength(2)
  await userEvent.keyboard('{Shift}')
  await vi.waitFor(() => expect(printedNames()).toEqual([]))
})

// In the desktop app, the PDF is saved with no print dialog: once saved, a toast says so and the dialog closes; when
// the user cancels, the dialog stays; when it fails, a toast says so and the dialog stays.
test('Web: the desktop app saves the PDF without the print dialog', async () => {
  const closed = vi.fn()
  const printed = vi.spyOn(window, 'print').mockImplementation(() => {})
  const savePdf = vi.fn<NonNullable<DesktopBridge['savePdf']>>()
  window.apcDesktop = { savePdf } as unknown as DesktopBridge
  const screen = await open({ onClose: closed })
  const submit = screen.getByRole('button', { name: 'Gerar PDF' })

  savePdf.mockResolvedValueOnce('canceled')
  await submit.click()
  await vi.waitFor(() => expect(savePdf).toHaveBeenCalledTimes(1))
  expect(savePdf.mock.lastCall![0]).toMatch(/^cartoes-estoque-\d{4}-\d{2}-\d{2}\.pdf$/)
  await expect.element(submit).toBeEnabled()

  savePdf.mockRejectedValueOnce(new Error('no disk'))
  await submit.click()
  await expect.element(screen.getByText('Não deu para gerar o PDF. Tente de novo.')).toBeInTheDocument()
  expect(closed).not.toHaveBeenCalled()

  savePdf.mockResolvedValueOnce('saved')
  await submit.click()
  await expect.element(screen.getByText('PDF salvo.')).toBeInTheDocument()
  expect(closed).toHaveBeenCalledOnce()
  expect(printed).not.toHaveBeenCalled()
  expect(printedNames()).toEqual([])
})

// With nothing in stock there is nothing to choose or print.
test('Web: with no stock there is nothing to print', async () => {
  const screen = await open({ stock: [] })
  await expect.element(screen.getByText('Ainda não há peças no estoque para imprimir.')).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Gerar PDF' })).toBeDisabled()
})

// On a phone it is a sheet docked to the bottom of the screen, with every control at least 44px tall.
test('Web: the print dialog is a bottom sheet on a phone', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await open()
  const sheet = screen.getByRole('dialog', { name: 'Imprimir cartões' })
  await vi.waitFor(() => expect(Math.round(sheet.element().getBoundingClientRect().bottom)).toBe(MIN_MOBILE_HEIGHT))
  for (const control of [...sheet.getByRole('checkbox').elements(), ...sheet.getByRole('button').elements()]) {
    expect(control.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
  }
})

// The dialog in English, its counts and the section with no location too.
test('Web: the print dialog reads in English', async () => {
  const screen = await open({ locale: 'en-US' })
  await expect.element(screen.getByRole('dialog', { name: 'Print cards' })).toBeVisible()
  await expect.element(screen.getByRole('checkbox', { name: 'No location, 1 item' })).toBeVisible()
  await expect.element(screen.getByText('3 cards · 4 items · 16 pieces · about 1 sheet')).toBeVisible()
})

for (const style of STYLES) {
  for (const mode of MODES) {
    // In each style and mode a section chosen has its frame and its check box in the accent, and one that isn't doesn't.
    test(`Web: the sections chosen to print follow the ${style}/${mode} theme`, async () => {
      root.dataset.style = style
      root.dataset.mode = mode
      const screen = await open({ initial: new Set([NO_LOCATION_KEY]) })
      const accent = document.createElement('span')
      accent.style.color = 'var(--accent)'
      document.body.append(accent)
      const color = getComputedStyle(accent).color
      accent.remove()
      const chosen = screen.getByRole('checkbox', { name: 'Sem local, 1 item' }).element()
      await vi.waitFor(() => expect(getComputedStyle(chosen).borderTopColor).toBe(color))
      expect(getComputedStyle(chosen.firstElementChild!).backgroundColor).toBe(color)
      expect(getComputedStyle(screen.getByRole('checkbox', { name: 'Seção 02, 2 itens' }).element()).borderTopColor).not.toBe(color)
    })
  }
}
