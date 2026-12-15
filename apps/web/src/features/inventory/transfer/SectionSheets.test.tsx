import type { Item } from '@apc/domain/items'
import type { Locale } from '@apc/domain/locale'
import { sectionCards, stockSections } from '@apc/domain/section-cards'
import { testItem } from '@apc/domain/test-items'
import { MODES, STYLES } from '@apc/tokens/theme'
import { MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { beforeAll, expect, test, vi } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../../app/fonts.ts'
import '../../../index.css'
import { themeCss } from '../../../app/theme.ts'
import { LocaleContext } from '../../../app/useLocale.ts'
import { SectionSheets } from './SectionSheets.tsx'

const DAY = new Date(2026, 11, 15)
const LONG_NAME = 'Kit de embreagem completo com platô, disco e rolamento para motores a gasolina e a etanol'
const root = document.documentElement

/**
 * Makes an item of one brand.
 * @param id A number for its id and its code.
 * @param location Its location.
 * @param given What else matters for the test.
 * @returns The item.
 */
function part(id: number, location: string | null, given: Parameters<typeof testItem>[0] = {}): Item {
  return testItem({ id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`, name: `Peça ${String(id).padStart(3, '0')}`, code: `C-${id}`, location, ...given })
}

/**
 * Prints the whole stock and waits for its sheets.
 * @param stock The items.
 * @param locale The language.
 * @returns The sheets.
 */
async function print(stock: Item[], locale: Locale = 'pt-BR'): Promise<HTMLElement[]> {
  const ready = vi.fn()
  const cards = sectionCards(stock, new Set(stockSections(stock).map(({ key }) => key)), true)
  await render(
    <LocaleContext.Provider value={{ locale, setLocale: () => {} }}>
      <SectionSheets cards={cards} day={DAY} onReady={ready} />
    </LocaleContext.Provider>,
  )
  await vi.waitFor(() => expect(ready).toHaveBeenCalledOnce())
  return slot(document, '')
}

/**
 * Finds a slot's elements of the print page.
 * @param within Where to look.
 * @param name The slot's path under a sheet, e.g. ".header.number"; empty for the sheets.
 * @returns The elements.
 */
function slot(within: ParentNode, name: string): HTMLElement[] {
  return [...within.querySelectorAll<HTMLElement>(`[data-testid="inventory.section-sheets.sheet${name}"]`)]
}

/**
 * Reads a table's rows as text.
 * @param card The card.
 * @returns Each row's cells, the blank ones included.
 */
function rowsOf(card: HTMLElement): string[][] {
  return [...card.querySelector('table')!.tBodies[0].rows].map((row) => [...row.cells].map((cell) => cell.textContent))
}

beforeAll(() => {
  const style = document.createElement('style')
  style.textContent = themeCss()
  document.head.append(style)
})

// A sheet has the title, the sections, the date and its number, and each section's card its name, its counts, its rows
// with the values of the screen and two blank rows; a position and a color that don't apply leave their cells empty.
test('Web: a sheet holds each section’s card, its rows and two blank ones', async () => {
  const [sheet, ...others] = await print([
    part(1, 'Seção 06', { name: 'Pára-choque', code: '0168', partBrand: 'DTS', color: 'PRETO', position: 'Ambos', description: '2004/2010', quantity: 2 }),
    part(2, null, { name: 'Vela', code: 'BPR6ES', partBrand: 'NGK', color: 'N/A', position: 'N/A', description: null, quantity: 0 }),
  ])
  expect(others).toEqual([])
  const header = (name: string) => slot(sheet, `.header.${name}`)[0].textContent
  expect([header('title'), header('span'), header('date'), header('number')]).toEqual([
    'Estoque por seção',
    '2 seções, de Seção 06 a Sem local',
    '15 de dez. de 2026',
    'Folha 1 de 1',
  ])
  const cards = slot(sheet, '.cards.card')
  expect(cards.map((card) => [...slot(card, '.cards.card.header')[0].children].map((child) => child.textContent))).toEqual([
    ['06', 'Seção 06', '1 item · 2 peças'],
    ['—', 'Sem local', '1 item · 0 peças'],
  ])
  const blank = ['', '', '', '', '', '', '']
  expect(rowsOf(cards[0])).toEqual([['Pára-choque', 'D/T', 'DTS', '0168', 'PRETO', '2004/2010', '2'], blank, blank])
  expect(rowsOf(cards[1])).toEqual([['Vela', '', 'NGK', 'BPR6ES', '', '', '0'], blank, blank])
})

// A section longer than a sheet goes on to the next, between rows: the first part says it continues and has no blank
// rows, the next is titled as its continuation, and every row is printed once.
test('Web: a long section goes on to the next sheet as its continuation', async () => {
  const sheets = await print(Array.from({ length: 50 }, (_, index) => part(index + 1, 'Seção 01')))
  expect(sheets.length).toBe(2)
  const [first, second] = sheets.map((sheet) => slot(sheet, '.cards.card')[0])
  expect(slot(first, '.cards.card.continues')[0].textContent).toBe('Continua na próxima folha →')
  expect(slot(first, '.cards.card.table.blank')).toEqual([])
  expect(slot(second, '.cards.card.header.name')[0].textContent).toBe('Seção 01 · continuação')
  expect(slot(second, '.cards.card.continues')).toEqual([])
  expect(slot(second, '.cards.card.table.blank')).toHaveLength(14)
  expect([...rowsOf(first), ...rowsOf(second).slice(0, -2)].map(([name]) => name)).toEqual(Array.from({ length: 50 }, (_, index) => `Peça ${String(index + 1).padStart(3, '0')}`))
})

// Long names wrap, whole, and make their rows taller, so fewer fit: each sheet still holds its cards inside its
// margins, on a phone's screen too, where the sheets are as wide as paper.
test('Web: names that wrap are measured, so no card leaves its sheet', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  const sheets = await print(
    Array.from({ length: 60 }, (_, index) => part(index + 1, `Seção ${String((index % 3) + 1).padStart(2, '0')}`, index % 2 ? { name: LONG_NAME, code: 'X'.repeat(40) } : {})),
  )
  expect(sheets.length).toBeGreaterThan(2)
  for (const sheet of sheets) {
    const room = slot(sheet, '.cards')[0].getBoundingClientRect()
    expect(Math.round(sheet.getBoundingClientRect().width)).toBe(794)
    expect(slot(sheet, '.cards.card').at(-1)!.getBoundingClientRect().bottom).toBeLessThanOrEqual(room.bottom + 0.5)
    for (const cell of slot(sheet, '.cards.card.table.cell')) {
      expect(cell.scrollWidth).toBeLessThanOrEqual(cell.clientWidth)
    }
  }
})

// The sheets in English, with the section with no location by its name there.
test('Web: the cards print in English', async () => {
  const [sheet] = await print([part(1, null, { quantity: 1 })], 'en-US')
  expect(slot(sheet, '.header.span')[0].textContent).toBe('1 section, No location')
  expect(slot(sheet, '.header.date')[0].textContent).toBe('Dec 15, 2026')
  expect(slot(sheet, '.cards.card.table.column').map((column) => column.textContent)).toEqual(['Name', 'Pos.', 'Brand', 'Code', 'Color', 'Description', 'Qty'])
})

for (const style of STYLES) {
  for (const mode of MODES) {
    // Paper is the same in each style and mode: near-black ink on white, text of 12px or more and rules of 1px or more.
    test(`Web: the cards read on paper in ${style}/${mode}`, async () => {
      root.dataset.style = style
      root.dataset.mode = mode
      const [sheet] = await print([part(1, 'Seção 06')])
      const cell = getComputedStyle(slot(sheet, '.cards.card.table.cell')[0])
      expect(cell.color).toBe('rgb(22, 24, 29)')
      expect(parseFloat(cell.borderBottomWidth)).toBeGreaterThanOrEqual(1)
      expect(getComputedStyle(sheet.parentElement!).backgroundColor).toBe('rgb(255, 255, 255)')
      for (const element of sheet.querySelectorAll('*')) {
        expect(parseFloat(getComputedStyle(element).fontSize)).toBeGreaterThanOrEqual(12)
      }
    })
  }
}
