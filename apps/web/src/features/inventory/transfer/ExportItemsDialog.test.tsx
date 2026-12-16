import { strFromU8, unzipSync } from 'fflate'
import { CSV_COLUMNS, CSV_PHOTOS_COLUMN } from '@apc/domain/item-csv'
import type { Item } from '@apc/domain/items'
import { sectionKey } from '@apc/domain/item-sections'
import { MERCADO_LIVRE_COLUMNS } from '@apc/domain/mercado-livre-csv'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { MODES, STYLES, themes } from '@apc/tokens/theme'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { ToastProvider } from '../../../components/Toast'
import '../../../app/fonts.ts'
import '../../../index.css'
import { themeCss } from '../../../app/theme.ts'
import { ExportItemsDialog } from './ExportItemsDialog.tsx'
import { testItem } from '@apc/domain/test-items'
import { LocaleContext } from '../../../app/useLocale.ts'

// An item as the API sends it, with a photo.
const ITEM: Item = testItem({
  id: '00000000-0000-4000-8000-000000000001',
  code: 'BKR6E',
  name: 'Vela de ignição',
  category: 'Motor',
  partBrand: 'NGK',
  vehicleBrand: 'Volkswagen',
  vehicleModel: null,
  position: 'N/A',
  side: 'N/A',
  color: 'N/A',
  location: 'A-3',
  quantity: 24,
  minQuantity: 8,
  unitPriceCents: 2490,
  photos: [{ id: '00000000-0000-4000-8000-0000000000a1', url: '/photos/a1.jpg', thumbUrl: '/photos/a1-thumb.webp' }],
  createdAt: '2026-10-03T12:00:00.000Z',
  updatedAt: '2026-10-03T12:00:00.000Z',
})
// The bytes the stand-in answers the item's photo with.
const PHOTO_BYTES = new Uint8Array([255, 216, 255, 224, 1, 2, 3])
// The stock the spreadsheet chooses from: the item, and parts in two sections, one of them with none left.
const STOCK: Item[] = [
  ITEM,
  testItem({ name: 'Pastilha de freio', code: 'BP-1020', location: 'Seção 02', quantity: 4 }),
  testItem({ name: 'Amortecedor', code: 'AM-501', location: 'Seção 10', quantity: 0 }),
]
const root = document.documentElement

/**
 * Converts a hex color to the `rgb(r, g, b)` form the browser reports for computed styles.
 * @param hex Color as `#RRGGBB`.
 * @returns The same color as `rgb(r, g, b)`.
 */
function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

/**
 * Renders the dialog open, with a toast to confirm the export.
 * @param props What the list and the stock hold, the sections chosen at first, and what the dialog does on close.
 * @returns The rendered screen.
 */
async function open(props: { count?: number; narrowed?: boolean; stock?: Item[]; initial?: ReadonlySet<string>; onClose?: () => void } = {}) {
  return render(
    <ToastProvider>
      <ExportItemsDialog
        open
        query="status=low&sort=price&order=desc"
        count={props.count ?? 12}
        narrowed={props.narrowed ?? true}
        stock={props.stock ?? STOCK}
        initial={props.initial ?? null}
        onClose={props.onClose ?? (() => {})}
      />
    </ToastProvider>,
  )
}

/**
 * Catches the download the export starts, reading the file it would save.
 * @returns The file's name, text and bytes, once the download starts.
 */
function catchDownload(): Promise<{ name: string; text: string; bytes: Uint8Array }> {
  return new Promise((resolve) => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      const name = this.download
      void fetch(this.href)
        .then((response) => response.arrayBuffer())
        .then((buffer) => resolve({ name, text: new TextDecoder().decode(buffer), bytes: new Uint8Array(buffer) }))
    })
  })
}

/**
 * Stands in for the API: the list answers with the item, and its photo with a few bytes, or fails when asked. Any
 * other request, such as the test's own reading of the download, goes through.
 * @param photo Whether the photo comes, or fails.
 * @returns The stand-in for fetch, to read its calls to the API.
 */
function serveItemAndPhoto(photo: 'ok' | 'fail' = 'ok') {
  const passThrough = globalThis.fetch.bind(globalThis)
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input)
    if (url.startsWith('/api/items')) {
      return new Response(JSON.stringify({ items: [ITEM], total: 1 }), { status: 200 })
    }
    if (url.startsWith('/api/photos/')) {
      return new Response(photo === 'ok' ? PHOTO_BYTES : null, { status: photo === 'ok' ? 200 : 404 })
    }
    return passThrough(input, init)
  })
}

beforeAll(async () => {
  const tag = document.createElement('style')
  tag.textContent = themeCss()
  document.head.append(tag)
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

afterEach(async () => {
  vi.restoreAllMocks()
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

for (const style of STYLES) {
  for (const mode of MODES) {
    // Opens the export in one style and mode and checks it says which items go, offers the photo paths switched off,
    // and "Exportar" is filled with the accent.
    test(`Web: the CSV export follows the ${style}/${mode} theme`, async () => {
      const { colors } = themes[style][mode]
      root.dataset.style = style
      root.dataset.mode = mode
      const screen = await open()
      await expect.element(screen.getByText('12 itens, com a busca e os filtros atuais.')).toBeVisible()
      await expect.element(screen.getByRole('switch', { name: 'Incluir o caminho das fotos' })).toHaveAttribute('aria-checked', 'false')
      await expect.element(screen.getByRole('switch', { name: 'Exportar para o Mercado Livre' })).toHaveAttribute('aria-checked', 'false')
      expect(getComputedStyle(screen.getByRole('button', { name: 'Exportar' }).element()).backgroundColor).toBe(rgb(colors.accent))
    })
  }
}

// Opens Exportar Peças in English, and checks its title, what goes in the file and its switches read in English.
test('Web: Exportar Peças reads in English', async () => {
  const screen = await render(
    <LocaleContext.Provider value={{ locale: 'en-US', setLocale: () => {} }}>
      <ToastProvider>
        <ExportItemsDialog open query="" count={12} narrowed={false} stock={STOCK} initial={null} onClose={() => {}} />
      </ToastProvider>
    </LocaleContext.Provider>,
  )
  const dialog = screen.getByRole('dialog', { name: 'Export parts' })
  await expect.element(dialog.getByText("Every page goes in the file, in the import template's format.")).toBeVisible()
  await expect.element(dialog.getByRole('switch', { name: 'Export to Mercado Livre' })).toBeVisible()
  await expect.element(dialog.getByRole('switch', { name: "Include the photos' paths" })).toBeVisible()
  await expect.element(dialog.getByRole('button', { name: 'Export' })).toBeVisible()
  await dialog.getByRole('radio', { name: 'Excel (.xlsx)' }).click()
  await expect.element(dialog.getByRole('group', { name: 'Sections to export' })).toBeVisible()
  await expect.element(dialog.getByText('3 sections · 3 items · 28 pieces')).toBeVisible()
})

// Turns the photo paths on and exports, and checks every item of the list is fetched with the list query and no
// page, the file is named after the day and has the photos column, a toast confirms it and the dialog closes.
test('Web: Exportar fetches the whole list and downloads it with the photo paths', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ items: [ITEM], total: 1 }), { status: 200 }))
  const onClose = vi.fn()
  const screen = await open({ count: 1, onClose })
  const downloaded = catchDownload()
  await screen.getByRole('switch', { name: 'Incluir o caminho das fotos' }).click()
  await screen.getByRole('button', { name: 'Exportar' }).click()
  const { name, text } = await downloaded
  expect(fetch.mock.calls[0][0]).toBe('/api/items?status=low&sort=price&order=desc')
  expect(name).toMatch(/^estoque-\d{4}-\d{2}-\d{2}\.csv$/)
  const [header, row] = text.split('\r\n')
  expect(header).toBe(`${CSV_COLUMNS.join(',')},${CSV_PHOTOS_COLUMN}`)
  expect(row.endsWith(',/photos/a1.jpg')).toBe(true)
  await expect.element(screen.getByText('1 item exportado.')).toBeVisible()
  expect(onClose).toHaveBeenCalledTimes(1)
})

// Exports with the photo paths left off, and checks the file has only the template's columns.
test('Web: without the switch the file has no photos column', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ items: [ITEM], total: 1 }), { status: 200 }))
  const screen = await open({ count: 1 })
  const downloaded = catchDownload()
  await screen.getByRole('button', { name: 'Exportar' }).click()
  expect((await downloaded).text.split('\r\n')[0]).toBe(CSV_COLUMNS.join(','))
})

// Makes the items fail to come, and checks a toast says so, nothing downloads and the dialog stays open.
test('Web: a failed export says so and keeps the dialog open', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 500 }))
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const onClose = vi.fn()
  const screen = await open({ onClose })
  await screen.getByRole('button', { name: 'Exportar' }).click()
  await expect.element(screen.getByText('Não foi possível exportar os itens. Tente de novo.')).toBeVisible()
  expect(click).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
})

// Turns on Exportar para o Mercado Livre and checks the photo paths' switch hides, then exports: the download is a zip
// named after the day, with the listings' CSV in Mercado Livre's columns and the item's photo, fetched from the API and
// named after its code; the toast counts the listings, and the dialog closes.
test('Web: Exportar para o Mercado Livre downloads a zip with the listings and their photos', async () => {
  const fetch = serveItemAndPhoto()
  const onClose = vi.fn()
  const screen = await open({ count: 1, onClose })
  await expect.element(screen.getByText(/Para copiar na planilha baixada do Anunciador em massa/)).toBeVisible()
  await screen.getByRole('switch', { name: 'Exportar para o Mercado Livre' }).click()
  await expect.element(screen.getByRole('switch', { name: 'Incluir o caminho das fotos' })).not.toBeInTheDocument()
  await expect.element(screen.getByText('Todas as páginas vão no arquivo, um anúncio por marca, nas palavras do Mercado Livre.')).toBeVisible()
  const downloaded = catchDownload()
  await screen.getByRole('button', { name: 'Exportar' }).click()
  const { name, bytes } = await downloaded
  expect(fetch.mock.calls.map(([input]) => String(input)).filter((url) => url.startsWith('/api/'))).toEqual(['/api/items?status=low&sort=price&order=desc', '/api/photos/a1.jpg'])
  expect(name).toMatch(/^mercado-livre-\d{4}-\d{2}-\d{2}\.zip$/)
  const files = unzipSync(bytes)
  expect(Object.keys(files).filter((file) => !file.endsWith('/'))).toEqual(['anuncios.csv', 'fotos/BKR6E-1.jpg'])
  const [header, row] = strFromU8(files['anuncios.csv']).replace(/^﻿/, '').split('\r\n')
  expect(header).toBe(MERCADO_LIVRE_COLUMNS.join(';'))
  expect(row.startsWith('Vela de ignição NGK BKR6E Volkswagen;Novo;NGK;BKR6E;BKR6E;;24;24,90;')).toBe(true)
  expect(files['fotos/BKR6E-1.jpg']).toEqual(PHOTO_BYTES)
  await expect.element(screen.getByText('1 anúncio exportado.')).toBeVisible()
  expect(onClose).toHaveBeenCalledTimes(1)
})

// Makes the item's photo fail to come, and checks a toast says so, nothing downloads and the dialog stays open.
test('Web: a Mercado Livre export whose photo fails says so and keeps the dialog open', async () => {
  serveItemAndPhoto('fail')
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const onClose = vi.fn()
  const screen = await open({ count: 1, onClose })
  await screen.getByRole('switch', { name: 'Exportar para o Mercado Livre' }).click()
  await screen.getByRole('button', { name: 'Exportar' }).click()
  await expect.element(screen.getByText('Não foi possível exportar os itens. Tente de novo.')).toBeVisible()
  expect(click).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
})

// Opens the export with the whole inventory and then with an empty list, and checks it says which items go and,
// with none, can't export.
test('Web: the export says which items go, and has nothing to export from an empty list', async () => {
  const whole = await open({ count: 40, narrowed: false })
  await expect.element(whole.getByText('Todos os 40 itens do estoque.')).toBeVisible()
  await whole.unmount()
  const empty = await open({ count: 0 })
  await expect.element(empty.getByText('Nenhum item na lista para exportar.')).toBeVisible()
  await expect.element(empty.getByRole('button', { name: 'Exportar' })).toBeDisabled()
})

for (const style of STYLES) {
  for (const mode of MODES) {
    for (const [size, width, height] of [
      ['desktop', MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT],
      ['phone', MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT],
    ] as const) {
      // In each style and mode, at both sizes, the CSV is the format chosen at first and the one filled with the accent;
      // choosing Excel moves the accent to it and shows the sections, framed in the accent once chosen, within the
      // dialog's width.
      test(`Web: the spreadsheet's choices follow the ${style}/${mode} theme on a ${size}`, async () => {
        await page.viewport(width, height)
        const { colors } = themes[style][mode]
        root.dataset.style = style
        root.dataset.mode = mode
        const screen = await open({ initial: new Set([sectionKey('Seção 02')]) })
        const look = (name: string) => getComputedStyle(screen.getByRole('radio', { name }).element()).backgroundColor
        await expect.element(screen.getByRole('radio', { name: 'CSV' })).toBeVisible()
        expect(look('CSV')).toBe(rgb(colors.accent))
        await screen.getByRole('radio', { name: 'Excel (.xlsx)' }).click()
        await vi.waitFor(() => expect(look('Excel (.xlsx)')).toBe(rgb(colors.accent)))
        const frame = (name: string) => getComputedStyle(screen.getByRole('checkbox', { name }).element()).borderTopColor
        expect(frame('Seção 02, 1 item')).toBe(rgb(colors.accent))
        expect(frame('Seção 10, 1 item')).not.toBe(rgb(colors.accent))
        const body = screen.getByTestId('common.dialog.body').element()
        expect(body.scrollWidth).toBe(body.clientWidth)
      })
    }
  }
}

// With Excel chosen, the CSV's own choices leave, and the sections of the whole stock show instead, counted, whatever
// the list holds; the parts with no stock can be left out, which leaves a section out, and with no section chosen there
// is nothing to export.
test('Web: the spreadsheet chooses among the sections of the whole stock', async () => {
  const screen = await open({ count: 0 })
  const submit = screen.getByRole('button', { name: 'Exportar' })
  await expect.element(submit).toBeDisabled()
  await screen.getByRole('radio', { name: 'Excel (.xlsx)' }).click()
  await expect.element(submit).toBeEnabled()
  await expect.element(screen.getByRole('switch', { name: 'Exportar para o Mercado Livre' })).not.toBeInTheDocument()
  await expect.element(screen.getByRole('switch', { name: 'Incluir o caminho das fotos' })).not.toBeInTheDocument()
  await expect.element(screen.getByText('3 seções · 3 itens · 28 peças')).toBeVisible()
  await screen.getByRole('switch', { name: 'Incluir as peças sem estoque' }).click()
  await expect.element(screen.getByText('2 seções · 2 itens · 28 peças')).toBeVisible()
  await expect.element(screen.getByText('1 seção fica de fora: nenhuma peça dela tem estoque.')).toBeVisible()
  await screen.getByRole('button', { name: 'Nenhuma' }).click()
  await expect.element(submit).toBeDisabled()
})

// Exports one section as a spreadsheet, and checks the download is an .xlsx named after the day with that section's item
// and no other, made without asking the API; a toast confirms it and the dialog closes.
test('Web: Exportar downloads the sections chosen as a spreadsheet', async () => {
  const fetch = serveItemAndPhoto()
  const onClose = vi.fn()
  const screen = await open({ initial: new Set([sectionKey('Seção 02')]), onClose })
  await screen.getByRole('radio', { name: 'Excel (.xlsx)' }).click()
  const downloaded = catchDownload()
  await screen.getByRole('button', { name: 'Exportar' }).click()
  const { name, bytes } = await downloaded
  expect(name).toMatch(/^estoque-\d{4}-\d{2}-\d{2}\.xlsx$/)
  const stock = strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml'])
  expect(stock).toContain('BP-1020')
  expect(stock).not.toContain('AM-501')
  expect(stock).not.toContain('BKR6E')
  expect(fetch.mock.calls.filter(([input]) => String(input).startsWith('/api/'))).toEqual([])
  await expect.element(screen.getByText('Planilha exportada com 1 seção.')).toBeVisible()
  expect(onClose).toHaveBeenCalledTimes(1)
})

// With no part in stock, the spreadsheet has no section to choose, which the dialog says, and nothing to export.
test('Web: the spreadsheet says when there is nothing in stock', async () => {
  const screen = await open({ stock: [] })
  await screen.getByRole('radio', { name: 'Excel (.xlsx)' }).click()
  await expect.element(screen.getByText('Ainda não há peças no estoque para exportar.')).toBeVisible()
  await expect.element(screen.getByRole('button', { name: 'Exportar' })).toBeDisabled()
})
