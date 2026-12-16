import { useState } from 'react'
import { EMPTY_ITEM_FILTERS } from '@apc/domain/item-filters'
import { itemSections, steppedStock, type ItemSection, type SectionRow } from '@apc/domain/item-sections'
import type { Item, ItemBrand } from '@apc/domain/items'
import type { Locale } from '@apc/domain/locale'
import { testItem } from '@apc/domain/test-items'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { MODES, STYLES } from '@apc/tokens/theme'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../../app/fonts.ts'
import '../../../index.css'
import { themeCss } from '../../../app/theme.ts'
import { LocaleContext } from '../../../app/useLocale.ts'
import { SectionView } from './SectionView.tsx'

const root = document.documentElement
/** The stock: two sections numbered 2 and 10 (typed out of order), an item with brands in both, and one with none. */
const STOCK = [
  testItem({ name: 'Filtro de óleo', minQuantity: 1, brands: [brand('1', 'W 712/95', 'Seção 10', 8)] }),
  testItem({ name: 'Pastilha de freio', description: 'Cerâmica', position: 'D', minQuantity: 1, brands: [brand('2', 'BP-1020', 'Seção 02', 0), brand('3', 'BP-2040', 'Seção 10', 3)] }),
  testItem({ name: 'Bomba d’água', minQuantity: 0, brands: [brand('4', 'BA-77', null, 2)] }),
]

/**
 * Builds a brand of a test item.
 * @param id The end of its id.
 * @param code Its code.
 * @param location Its location.
 * @param quantity Its quantity.
 * @returns The brand.
 */
function brand(id: string, code: string, location: string | null, quantity: number): ItemBrand {
  return { id: `00000000-0000-4000-b000-${id.padStart(12, '0')}`, partBrand: 'Bosch', code, color: 'N/A', location, quantity, unitPriceCents: 100, photos: [] }
}

beforeAll(async () => {
  const tag = document.createElement('style')
  tag.textContent = themeCss()
  document.head.append(tag)
  await document.fonts.ready
})

beforeEach(async () => {
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

afterEach(async () => {
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

// The blocks come in section order, numbers before no location, each with its rows and counts; an item with brands
// in two sections shows in each, once per brand.
test('Web: the sections show in order with their counts', async () => {
  const screen = await render(<Sample />)
  const headings = screen.getByRole('heading', { level: 3 }).elements()
  expect(headings.map((heading) => heading.textContent)).toEqual(['Seção 02', 'Seção 10', 'Sem local'])
  await expect.element(screen.getByRole('region', { name: 'Seção 10' }).getByText('2 itens · 11 peças')).toBeVisible()
  await expect.element(screen.getByRole('table', { name: 'Peças de Seção 10' }).getByText('BP-2040')).toBeVisible()
  await expect.element(screen.getByText('3 seções · 4 itens · 13 peças')).toBeVisible()
})

// A chip turns its section off and on; "Nenhuma" leaves the message to choose one, and "Todas" brings them back.
test('Web: the section bar turns sections off and on', async () => {
  const screen = await render(<Sample />)
  const chip = screen.getByRole('button', { name: 'Seção 10, 2 itens' })
  await chip.click()
  await expect.element(chip).toHaveAttribute('aria-pressed', 'false')
  await expect.element(screen.getByRole('region', { name: 'Seção 10' })).not.toBeInTheDocument()
  await expect.element(screen.getByText('2 seções · 2 itens · 2 peças')).toBeVisible()
  await screen.getByRole('button', { name: 'Nenhuma' }).click()
  await expect.element(screen.getByText('Escolha ao menos uma seção.')).toBeVisible()
  await screen.getByRole('button', { name: 'Todas' }).click()
  await expect.element(screen.getByRole('region', { name: 'Seção 10' })).toBeVisible()
})

// A row out of stock is tinted and says so to screen readers even when its item has stock in another section, and a
// row opens its item on its own brand, with a click or with Enter.
test('Web: a row says when it is out of stock and opens its brand', async () => {
  const opened = vi.fn<(row: SectionRow) => void>()
  const screen = await render(<Sample onOpen={opened} />)
  const out = screen.getByRole('table', { name: 'Peças de Seção 02' }).getByRole('row').nth(1)
  await expect.element(out.getByText(/^Esgotado/)).toBeInTheDocument()
  expect(out.element().dataset.status).toBe('danger')
  await out.click()
  expect(opened.mock.lastCall?.[0].brand.code).toBe('BP-1020')
  screen.getByRole('table', { name: 'Peças de Seção 10' }).getByRole('row').nth(1).element().focus()
  await userEvent.keyboard('{Enter}')
  expect(opened.mock.lastCall?.[0].brand.code).toBe('BP-2040')
})

// A search narrows each section to the brands it finds, saying how many of the section's items show.
test('Web: a search leaves the brands found, counted against the section', async () => {
  const screen = await render(<Sample search="2040" />)
  expect(screen.getByRole('heading', { level: 3 }).elements().map((heading) => heading.textContent)).toEqual(['Seção 10'])
  await expect.element(screen.getByText('1 de 2 itens · 3 peças')).toBeVisible()
})

// On a phone the sections are rows of 64px; one opens as a screen with the back arrow, which goes back to the list.
test('Web: a phone lists the sections and opens one as a screen', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await render(<Sample />)
  const row = screen.getByRole('button', { name: /Seção 10/ })
  expect(row.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(64)
  await row.click()
  await expect.element(screen.getByRole('heading', { name: 'Seção 10', level: 2 })).toBeVisible()
  await expect.element(screen.getByText('Filtro de óleo')).toBeVisible()
  await screen.getByRole('button', { name: 'Voltar às seções' }).click()
  await expect.element(screen.getByRole('list', { name: 'Seções do estoque' })).toBeVisible()
})

// A search on a phone shows the parts found as cards, each naming its section, in place of the list of sections.
test('Web: a phone search shows the parts found with their sections', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await render(<Sample search="pastilha" />)
  await expect.element(screen.getByText(/^Seção 10 · Cerâmica/)).toBeVisible()
  await expect.element(screen.getByText(/^Seção 02 · Cerâmica/)).toBeVisible()
  await expect.element(screen.getByRole('list', { name: 'Seções do estoque' })).not.toBeInTheDocument()
})

for (const style of STYLES) {
  for (const mode of MODES) {
    // In each style and mode the swatch's number is white, bold and at least 19px on the section's color, so it reads
    // on every hue, and the block's bar takes the same color.
    test(`Web: the swatches follow the ${style}/${mode} theme`, async () => {
      root.dataset.style = style
      root.dataset.mode = mode
      const screen = await render(<Sample />)
      const block = screen.getByRole('region', { name: 'Seção 10' }).element()
      const swatch = block.querySelector('[data-testid="inventory.section-swatch"]')!
      const look = getComputedStyle(swatch)
      expect(look.color).toBe('rgb(255, 255, 255)')
      expect(Number(look.fontWeight)).toBeGreaterThanOrEqual(700)
      expect(parseFloat(look.fontSize)).toBeGreaterThanOrEqual(19)
      expect(look.backgroundColor).toBe(getComputedStyle(block).borderTopColor)
    })
  }
}

// A row's − and + are named for the part, 32px on the desktop, and step its quantity by one: the row, the section's
// counts and the summary show it at once, and the quantity is read out as it changes. Pressing them doesn't open the
// item.
test('Web: − and + step a row’s quantity, named for the part', async () => {
  const opened = vi.fn()
  const screen = await render(<Sample onOpen={opened} />)
  const plus = screen.getByRole('button', { name: 'Pôr mais uma de Filtro de óleo W 712/95' })
  expect(plus.element().getBoundingClientRect().height).toBe(32)
  await plus.click()
  await plus.click()
  const row = screen.getByRole('table', { name: 'Peças de Seção 10' }).getByRole('row').filter({ hasText: 'W 712/95' })
  const amount = row.getByTestId('inventory.section-view.blocks.block.steps.amount')
  await expect.element(amount).toHaveTextContent('10')
  expect(amount.element().getAttribute('aria-live')).toBe('polite')
  await expect.element(screen.getByRole('region', { name: 'Seção 10' }).getByText('2 itens · 13 peças')).toBeVisible()
  await expect.element(screen.getByText('3 seções · 4 itens · 15 peças')).toBeVisible()
  await screen.getByRole('button', { name: 'Tirar uma de Filtro de óleo W 712/95' }).click()
  await expect.element(amount).toHaveTextContent('9')
  expect(opened).not.toHaveBeenCalled()
})

// A row at 0 can't go lower and shows out of stock; a piece put in takes the tint away, and taking it out again
// brings it back.
test('Web: a row at 0 shows out of stock and its − can’t go lower', async () => {
  const screen = await render(<Sample />)
  const row = screen.getByRole('table', { name: 'Peças de Seção 02' }).getByRole('row').nth(1)
  const minus = screen.getByRole('button', { name: 'Tirar uma de Pastilha de freio BP-1020' })
  await expect.element(minus).toBeDisabled()
  await screen.getByRole('button', { name: 'Pôr mais uma de Pastilha de freio BP-1020' }).click()
  await expect.element(minus).toBeEnabled()
  expect(row.element().dataset.status).toBeUndefined()
  await minus.click()
  await expect.element(minus).toBeDisabled()
  expect(row.element().dataset.status).toBe('danger')
})

// A key held down on + presses it once: its repeats are held back, and a press of Enter steps by one.
test('Web: a key held down on − or + presses it once', async () => {
  const screen = await render(<Sample />)
  const plus = screen.getByRole('button', { name: 'Pôr mais uma de Filtro de óleo W 712/95' })
  const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true })
  plus.element().dispatchEvent(repeat)
  expect(repeat.defaultPrevented).toBe(true)
  ;(plus.element() as HTMLElement).focus()
  await userEvent.keyboard('{Enter}')
  const row = screen.getByRole('table', { name: 'Peças de Seção 10' }).getByRole('row').filter({ hasText: 'W 712/95' })
  await expect.element(row.getByTestId('inventory.section-view.blocks.block.steps.amount')).toHaveTextContent('9')
})

// On a phone the − and + of an open section's cards are 44px.
test('Web: a phone’s − and + are 44px', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const screen = await render(<Sample />)
  await screen.getByRole('button', { name: /Seção 10/ }).click()
  for (const name of ['Tirar uma de Filtro de óleo W 712/95', 'Pôr mais uma de Filtro de óleo W 712/95']) {
    const box = screen.getByRole('button', { name }).element().getBoundingClientRect()
    expect([box.width, box.height]).toEqual([44, 44])
  }
})

// Each section's header prints that section alone; on a phone, the footer of the section open does, 44px tall and on
// one line.
test('Web: a section has its own print button', async () => {
  const printed = vi.fn<(section: ItemSection) => void>()
  const screen = await render(<Sample onPrint={printed} />)
  await screen.getByRole('region', { name: 'Seção 10' }).getByRole('button', { name: 'Imprimir o cartão de Seção 10' }).click()
  expect(printed.mock.lastCall?.[0].name).toBe('Seção 10')
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  await screen.getByRole('button', { name: /^Seção 02(?!,)/ }).click()
  const footer = screen.getByRole('button', { name: 'Imprimir o cartão desta seção' })
  expect(footer.element().getBoundingClientRect().height).toBe(44)
  await footer.click()
  expect(printed.mock.lastCall?.[0].name).toBe('Seção 02')
})

// A row with fields to check names them under its name, with their values in danger and not its other ones, on the
// desktop's table and on a phone's card; a row with none has no such line.
test('Web: a row says which of its fields are to check', async () => {
  const screen = await render(<Sample stock={[{ ...STOCK[0], brands: [{ ...STOCK[0].brands[0], check: ['code', 'quantity'] }] }, STOCK[1]]} />)
  const danger = (element: Element) => element.matches('[data-testid="common.check-mark.value"]')
  await expect.element(screen.getByText('Conferir: código, quantidade')).toBeVisible()
  expect(screen.getByText(/^Conferir:/).elements()).toHaveLength(1)
  expect(['W 712/95', '8', 'Filtro de óleo'].map((text) => danger(screen.getByText(text, { exact: true }).last().element()))).toEqual([true, true, false])
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  await screen.getByRole('button', { name: /^Seção 10(?!,)/ }).click()
  await expect.element(screen.getByText('Conferir: código, quantidade')).toBeVisible()
  expect(danger(screen.getByText('W 712/95').first().element())).toBe(true)
})

// The view in English: the bar, the counts and "No location".
test('Web: the view by section reads in English', async () => {
  const screen = await render(<Sample locale="en-US" />)
  await expect.element(screen.getByRole('heading', { name: 'No location' })).toBeVisible()
  await expect.element(screen.getByText('3 sections · 4 items · 13 pieces')).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'None' })).toBeVisible()
})

/** The view on the test stock, or another, with the bar's choices and the steps of − and + kept as the tab keeps them. */
function Sample({
  search = '',
  onOpen = () => {},
  onPrint = () => {},
  locale = 'pt-BR',
  stock = STOCK,
}: {
  search?: string
  onOpen?: (row: SectionRow) => void
  onPrint?: (section: ItemSection) => void
  locale?: Locale
  stock?: Item[]
}) {
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const [steps, setSteps] = useState<ReadonlyMap<string, number>>(new Map())
  const step = ({ brand }: SectionRow, delta: number) => setSteps((current) => new Map(current).set(brand.id, (current.get(brand.id) ?? 0) + delta))
  const sections = itemSections(steppedStock(stock, steps), { filters: EMPTY_ITEM_FILTERS, status: null, search, sort: null })
  return (
    <LocaleContext.Provider value={{ locale, setLocale: () => {} }}>
      <SectionView sections={sections} off={off} onOffChange={setOff} sort={null} onSortChange={() => {}} onOpen={onOpen} onStep={step} onPrint={onPrint} searching={search !== ''} empty={null} />
    </LocaleContext.Provider>
  )
}
