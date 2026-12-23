import { useState, type ComponentProps } from 'react'
import { pencilIcon, trashIcon } from '@apc/tokens/icons'
import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH, MIN_MOBILE_HEIGHT, MIN_MOBILE_WIDTH } from '@apc/ui-spec/screens'
import { sortRows, type Sort } from '@apc/domain/list-query'
import { MODES, STYLES, themes } from '@apc/tokens/theme'
import { beforeAll, expect, test, vi } from 'vitest'
import { commands, page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import '../../index.css'
import { themeCss } from '../../app/theme.ts'
import { DataTable, RowAction, TableThumbnail, TableTitle } from './DataTable.tsx'

const ITEMS: Item[] = [
  { code: 'FR-0142', name: 'Pastilha de freio', loc: 'A-10', qty: 12, photo: null },
  { code: 'MO-0031', name: 'Junta do cabeçote', loc: 'a-2', qty: 2, photo: null },
  { code: 'SU-0007', name: 'Amortecedor', loc: 'B-1', qty: 0, photo: null },
]
const root = document.documentElement

type Item = { code: string; name: string; loc: string; qty: number; photo: string | null }
/** A row of the openable table: an item, or one of its brands under it. */
type Part = { code: string; name: string; brand: boolean }

/**
 * Lets the browser compute a theme color laid over transparency at an opacity, as it reports it.
 * @param hex Color as `#RRGGBB`.
 * @param percent Opacity in percent.
 * @returns The computed color.
 */
function mixed(hex: string, percent: number): string {
  const probe = document.createElement('span')
  probe.style.color = `color-mix(in srgb, ${hex} ${percent}%, transparent)`
  document.body.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}

/**
 * Ends the transitions running on an element, as if their time had passed.
 * @param element The element.
 */
function finish(element: Element): void {
  for (const animation of element.getAnimations()) {
    animation.finish()
  }
}

/**
 * Reads the quantities down the table, to check the row order.
 * @returns The text of the quantity cell of each row.
 */
function quantities(): string[] {
  return [...document.querySelectorAll('tbody tr')].map((row) => row.children[3].textContent ?? '')
}

/**
 * Converts a hex color to the `rgb(r, g, b)` form the browser reports for computed styles.
 * @param hex Color as `#RRGGBB`.
 * @returns The same color as `rgb(r, g, b)`.
 */
function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

beforeAll(async () => {
  const tag = document.createElement('style')
  tag.textContent = themeCss()
  document.head.append(tag)
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

for (const style of STYLES) {
  for (const mode of MODES) {
    // Renders an in-stock, a low and an out-of-stock row in one style and mode and checks the low row takes
    // the soft warn tint and a warn stripe, the out row the danger ones, and every row keeps the text color.
    test(`Web: table rows follow the ${style}/${mode} status colors`, async () => {
      const { colors } = themes[style][mode]
      root.dataset.style = style
      root.dataset.mode = mode
      const screen = await render(<Inventory />)
      const rows = [...screen.container.querySelectorAll('tbody tr')]
      const [ok, low, out] = rows.map((row) => getComputedStyle(row))

      expect(ok.backgroundColor).toBe('rgba(0, 0, 0, 0)')
      expect(low.backgroundColor).toBe(mixed(colors.warn, 15))
      expect(out.backgroundColor).toBe(mixed(colors.danger, 13))
      expect(getComputedStyle(rows[1].children[0]).boxShadow).toContain(`${rgb(colors.warn)} 3px 0px 0px 0px inset`)
      expect(getComputedStyle(rows[2].children[0]).boxShadow).toContain(`${rgb(colors.danger)} 3px 0px 0px 0px inset`)
      for (const row of [ok, low, out]) {
        expect(row.color).toBe(rgb(colors.text))
      }
    })
  }
}

// Checks the status is also written out for screen readers, and in-stock rows say nothing extra.
test('Web: row status is read out, not only shown in color', async () => {
  const screen = await render(<Inventory />)
  const rows = screen.container.querySelectorAll('tbody tr')
  expect(rows[0].textContent).not.toContain('Estoque baixo')
  expect(rows[1].textContent).toContain('Estoque baixo: ')
  expect(rows[2].textContent).toContain('Esgotado: ')
  const hidden = rows[2].querySelector('.sr-only')!
  expect(hidden.getBoundingClientRect().width).toBeLessThanOrEqual(1)
})

// Sorts by a text and a numeric column with the headers: the first click sorts ascending, the second
// descending, with aria-sort and the arrow following, and the other columns back to none.
test('Web: header clicks sort ascending, then descending', async () => {
  const screen = await render(<Inventory />)
  const qty = screen.getByRole('button', { name: /Qtd\./ })
  const loc = screen.getByRole('button', { name: /Local/ })
  const header = (button: typeof qty) => button.element().closest('th')!

  await qty.click()
  expect(header(qty).getAttribute('aria-sort')).toBe('ascending')
  expect(quantities()).toEqual(['0', '2', '12'])
  await expect.element(qty).toHaveTextContent('Qtd.↑')
  await qty.click()
  expect(header(qty).getAttribute('aria-sort')).toBe('descending')
  expect(quantities()).toEqual(['12', '2', '0'])
  await expect.element(qty).toHaveTextContent('Qtd.↓')

  await loc.click()
  expect(header(loc).getAttribute('aria-sort')).toBe('ascending')
  expect(header(qty).getAttribute('aria-sort')).toBe('none')
  expect(quantities()).toEqual(['2', '12', '0'])
})

// Checks numeric columns align right with tabular figures, and the photo and actions columns are not
// sortable and keep their header for screen readers only.
test('Web: numeric columns align right and data-less columns do not sort', async () => {
  const screen = await render(<Inventory />)
  const qtyCell = screen.container.querySelectorAll('tbody tr')[0].children[3]
  expect(getComputedStyle(qtyCell).textAlign).toBe('right')
  expect(getComputedStyle(qtyCell).fontVariantNumeric).toBe('tabular-nums')

  const headers = [...screen.container.querySelectorAll('th')]
  const photo = headers.find((th) => th.textContent === 'Foto')!
  expect(photo.hasAttribute('aria-sort')).toBe(false)
  expect(photo.querySelector('button')).toBeNull()
  expect(photo.querySelector('.sr-only')).not.toBeNull()
  await expect.element(screen.getByRole('columnheader', { name: 'Ações' })).toBeInTheDocument()
})

// Opens a photo from the thumbnail and runs the row actions, finding each by its accessible name, and
// checks a thumbnail without a photo shows the placeholder icon.
test('Web: thumbnails and row actions are named buttons', async () => {
  const onOpen = vi.fn()
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  const screen = await render(
    <>
      <TableThumbnail label="Ver foto de Amortecedor" onOpen={onOpen} />
      <RowAction icon={pencilIcon} label="Editar Amortecedor" onClick={onEdit} />
      <RowAction icon={trashIcon} label="Excluir Amortecedor" tone="danger" onClick={onDelete} />
    </>,
  )
  const thumbnail = screen.getByRole('button', { name: 'Ver foto de Amortecedor' })
  expect(thumbnail.element().querySelector('svg')).not.toBeNull()
  expect(thumbnail.element().querySelector('img')).toBeNull()
  await thumbnail.click()
  await screen.getByRole('button', { name: 'Editar Amortecedor' }).click()
  await screen.getByRole('button', { name: 'Excluir Amortecedor' }).click()
  expect(onOpen).toHaveBeenCalledOnce()
  expect(onEdit).toHaveBeenCalledOnce()
  expect(onDelete).toHaveBeenCalledOnce()
})

// Renders an edit and a delete action and checks each takes its color at rest, the accent and the danger color,
// without a hover.
test('Web: row actions take their colors at rest', async () => {
  root.dataset.style = 'eighties'
  root.dataset.mode = 'night'
  const { colors } = themes.eighties.night
  const screen = await render(
    <>
      <RowAction icon={pencilIcon} label="Editar Amortecedor" onClick={() => {}} />
      <RowAction icon={trashIcon} label="Excluir Amortecedor" tone="danger" onClick={() => {}} />
    </>,
  )
  expect(getComputedStyle(screen.getByRole('button', { name: 'Editar Amortecedor' }).element()).color).toBe(rgb(colors.accent))
  expect(getComputedStyle(screen.getByRole('button', { name: 'Excluir Amortecedor' }).element()).color).toBe(rgb(colors.danger))
})

// Shows the empty slot instead of the table when there are no rows.
test('Web: the empty state replaces the table with no rows', async () => {
  const screen = await render(<Inventory items={[]} />)
  await expect.element(screen.getByText('Nenhum item encontrado')).toBeVisible()
  expect(screen.getByRole('table').query()).toBeNull()
})

// Puts a filling table with many rows and one with none, each in a 240px column, and checks the rows scroll inside
// the table under a header row that stays pinned at the top, and the empty state is centered in the room.
test('Web: a filling table scrolls inside its column with the header pinned', async () => {
  const many = Array.from({ length: 30 }, (_, index) => ({ ...ITEMS[0], code: `P-${index}`, name: `Peça ${index}` }))
  const column = { display: 'flex', flexDirection: 'column', height: 240 } as const
  const screen = await render(
    <>
      <div style={column}>
        <Inventory items={many} fill />
      </div>
      <div style={column}>
        <Inventory items={[]} fill />
      </div>
    </>,
  )
  const scroll = screen.getByTestId('common.data-table.scroll').element()
  expect(scroll.getBoundingClientRect().height).toBeLessThanOrEqual(240)
  scroll.scrollTop = 300
  await expect.poll(() => scroll.scrollTop).toBe(300)
  const header = screen.getByRole('columnheader', { name: /Item/ }).element()
  expect(Math.abs(header.getBoundingClientRect().top - scroll.getBoundingClientRect().top)).toBeLessThanOrEqual(1)

  const box = screen.getByTestId('common.data-table.empty').element().getBoundingClientRect()
  const text = screen.getByText('Nenhum item encontrado').element().getBoundingClientRect()
  expect(box.height).toBeGreaterThan(200)
  expect(Math.abs(text.top + text.height / 2 - (box.top + box.height / 2))).toBeLessThanOrEqual(2)
})

// Puts a filling table of many out-of-stock rows in a 240px column, on a desktop and a phone, and checks the page
// doesn't scroll: the status each row writes out for screen readers stays in the table, however far down the row is.
test('Web: the rows status far down a filling table does not make the page scroll', async () => {
  const many = Array.from({ length: 30 }, (_, index) => ({ ...ITEMS[2], code: `P-${index}`, name: `Peça ${index}` }))
  await render(
    <div style={{ display: 'flex', flexDirection: 'column', height: 240, overflow: 'auto' }}>
      <Inventory items={many} fill />
    </div>,
  )
  for (const [width, height] of [[MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT], [MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT]]) {
    await page.viewport(width, height)
    await expect.poll(() => document.documentElement.scrollHeight).toBe(window.innerHeight)
  }
  await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
})

// Opens an item of two brands with motion on, slowed so nothing ends on its own, and checks its brands fade in from
// transparent; closing it keeps them in place, inert and fading out, until their fade ends, and opening it again
// meanwhile brings them back.
test('Web: a row opening and closing fades its nested rows in and out', async () => {
  const root = document.documentElement
  await commands.reduceMotion(false)
  root.style.setProperty('--motion-duration', '60s')
  try {
    const screen = await render(<Openable />)
    const brands = () => [...screen.container.querySelectorAll<HTMLElement>('tbody tr')].slice(1, -1)
    await screen.getByText('Cabo de embreagem').click()
    await expect.poll(() => brands().map((row) => row.textContent)).toEqual(['Cofap', 'Bosch'])
    expect(Number(getComputedStyle(brands()[0]).opacity)).toBeLessThan(0.1)
    brands().forEach(finish)
    expect(getComputedStyle(brands()[0]).opacity).toBe('1')

    await screen.getByText('Cabo de embreagem').click()
    await expect.poll(() => brands().every((row) => row.inert)).toBe(true)
    expect(brands()).toHaveLength(2)
    expect(brands()[0].getAttribute('aria-expanded')).toBeNull()
    await screen.getByText('Cabo de embreagem').click()
    await expect.poll(() => brands().some((row) => row.inert)).toBe(false)
    brands().forEach(finish)

    await screen.getByText('Cabo de embreagem').click()
    await expect.poll(() => brands().every((row) => row.inert)).toBe(true)
    brands().forEach(finish)
    await expect.poll(() => brands()).toHaveLength(0)
    expect(screen.container.querySelector('tbody tr:last-child')!.textContent).toBe('Pastilha de freio')
  } finally {
    root.style.removeProperty('--motion-duration')
    await commands.reduceMotion(true)
  }
})

// Opens and closes the item with reduced motion, as every test starts, and checks its brands show with no transition
// and go at once.
test('Web: with reduced motion nested rows show and go at once', async () => {
  const screen = await render(<Openable />)
  await screen.getByText('Cabo de embreagem').click()
  const brand = screen.getByText('Cofap').element().closest('tr')!
  expect(getComputedStyle(brand).transitionProperty).toBe('none')
  await screen.getByText('Cabo de embreagem').click()
  expect(screen.container.querySelectorAll('tbody tr')).toHaveLength(2)
})

// At phone width, checks the header hides, rows become cards with only the card cells, and the "Ordenar"
// select sorts the same way the headers do.
test('Web: at phone width rows become cards sorted by a select', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  try {
    const screen = await render(<Inventory />)
    expect(getComputedStyle(screen.container.querySelector('thead')!).display).toBe('none')
    const card = screen.container.querySelector('tbody tr')!
    expect(getComputedStyle(card).display).toBe('grid')
    expect(getComputedStyle(card.children[2]).display).toBe('none')

    const select = screen.getByRole('combobox', { name: 'Ordenar' })
    await expect.element(select).toHaveTextContent('Ordem de cadastro')
    await select.click()
    await screen.getByRole('option', { name: 'Quantidade (maior → menor)' }).click()
    expect(quantities()).toEqual(['12', '2', '0'])
  } finally {
    await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  }
})

// A foot column, on a phone, has a line of its own under the main cell, at the card's right, beside the thumbnail, so the
// main cell keeps the card's width.
test('Web: a card’s foot sits on a line of its own under the main cell', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  try {
    const screen = await render(
      <DataTable
        label="Itens"
        columns={[
          { key: 'photo', header: 'Foto', card: 'thumb', cell: () => <TableThumbnail label="Foto" /> },
          { key: 'name', header: 'Nome', card: 'main', cell: (row) => row.name },
          { key: 'qty', header: 'Qtd.', card: 'foot', cell: (row) => row.qty },
        ]}
        rows={ITEMS}
        rowKey={(row) => row.code}
        sort={null}
        onSortChange={() => {}}
        unsortedLabel="Ordem de cadastro"
        empty={null}
      />,
    )
    const card = screen.container.querySelector('tbody tr')!
    const [thumb, main, foot] = [...card.children].map((cell) => cell.getBoundingClientRect())
    const right = card.getBoundingClientRect().right - parseFloat(getComputedStyle(card).paddingRight)
    expect(foot.top).toBeGreaterThanOrEqual(main.bottom)
    expect(foot.left).toBeGreaterThan(thumb.right)
    expect(foot.right).toBeCloseTo(right, 0)
    expect(main.right).toBeCloseTo(right - parseFloat(getComputedStyle(card).columnGap), 0)
  } finally {
    await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  }
})

// A table with no thumbnail column leaves the thumbnail's room off its cards: the main cell starts at the card's
// left padding.
test('Web: a card with no thumbnail column has no room for one', async () => {
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  try {
    const screen = await render(
      <DataTable
        label="Itens"
        columns={[
          { key: 'name', header: 'Nome', card: 'main', cell: (row) => row.name },
          { key: 'qty', header: 'Qtd.', card: 'end', cell: (row) => row.qty },
        ]}
        rows={ITEMS}
        rowKey={(row) => row.code}
        sort={null}
        onSortChange={() => {}}
        unsortedLabel="Ordem de cadastro"
        empty={null}
      />,
    )
    const card = screen.container.querySelector('tbody tr')!
    const left = parseFloat(getComputedStyle(card).paddingLeft)
    expect(card.children[0].getBoundingClientRect().left - card.getBoundingClientRect().left).toBe(left)
  } finally {
    await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  }
})

// Shows a row's name, code and details in the title cell, and checks the code takes the mono face and the muted
// color, and the details line stays hidden on the desktop table, where its columns show, and appears on a card.
test('Web: the title cell shows the code, and the details only on a phone card', async () => {
  root.dataset.style = 'gt4'
  root.dataset.mode = 'day'
  const screen = await render(
    <DataTable
      label="Itens do estoque"
      rows={ITEMS.slice(0, 1)}
      rowKey={(item) => item.code}
      sort={null}
      onSortChange={() => {}}
      unsortedLabel="Ordem de cadastro"
      empty={null}
      columns={[
        { key: 'name', header: 'Item', card: 'main', cell: (item) => <TableTitle title={item.name} code={item.code} details={`Freios · ${item.loc}`} /> },
        { key: 'loc', header: 'Local', cell: (item) => item.loc },
      ]}
    />,
  )
  const code = getComputedStyle(screen.getByText('FR-0142').element())
  expect(code.fontFamily).toMatch(/JetBrains Mono/)
  expect(code.color).toBe(rgb(themes.gt4.day.colors.textMuted))
  await expect.element(screen.getByText('Pastilha de freio')).toBeVisible()
  await expect.element(screen.getByText('Freios · A-10')).not.toBeVisible()
  await page.viewport(MIN_MOBILE_WIDTH, MIN_MOBILE_HEIGHT)
  try {
    await expect.element(screen.getByText('Freios · A-10')).toBeVisible()
  } finally {
    await page.viewport(MIN_DESKTOP_WIDTH, MIN_DESKTOP_HEIGHT)
  }
})

// Opens rows by a click and by Enter and Space on a focused row, and checks a click or Enter on the row's own button
// keeps to the button without opening the row, the rows show the pointer and an accent outline when focused by keyboard, and
// rows aren't in the Tab order when they don't open.
test('Web: rows open on a click or Enter and Space, except on their own buttons', async () => {
  const { colors } = themes.eighties.night
  root.dataset.style = 'eighties'
  root.dataset.mode = 'night'
  const onRowOpen = vi.fn()
  const onEdit = vi.fn()
  const screen = await render(<Inventory onRowOpen={onRowOpen} onEdit={onEdit} />)
  const rows = [...screen.container.querySelectorAll('tbody tr')] as HTMLElement[]

  await userEvent.click(screen.getByText('Junta do cabeçote'))
  expect(onRowOpen).toHaveBeenLastCalledWith(ITEMS[1])
  await screen.getByRole('button', { name: 'Editar Amortecedor' }).click()
  expect(onEdit).toHaveBeenCalledWith(ITEMS[2])
  expect(onRowOpen).toHaveBeenCalledTimes(1)

  expect(getComputedStyle(rows[0]).cursor).toBe('pointer')
  rows[0].focus()
  await userEvent.keyboard('{Enter}')
  expect(onRowOpen).toHaveBeenLastCalledWith(ITEMS[0])
  // Tab goes through the row's own button, whose Enter is the button's, not the row's, then to the next row.
  await userEvent.keyboard('{Tab}')
  await expect.element(screen.getByRole('button', { name: 'Editar Pastilha de freio' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(onEdit).toHaveBeenLastCalledWith(ITEMS[0])
  expect(onRowOpen).toHaveBeenCalledTimes(2)
  await userEvent.keyboard('{Tab}')
  await expect.element(rows[1]).toHaveFocus()
  expect(getComputedStyle(rows[1]).outlineColor).toBe(rgb(colors.accent))
  expect(getComputedStyle(rows[1]).outlineStyle).toBe('solid')
  await userEvent.keyboard(' ')
  expect(onRowOpen).toHaveBeenLastCalledWith(ITEMS[1])
  expect(onRowOpen).toHaveBeenCalledTimes(3)

  screen.unmount()
  const still = await render(<Inventory />)
  const row = still.container.querySelector('tbody tr') as HTMLElement
  expect(row.tabIndex).toBe(-1)
  expect(getComputedStyle(row).cursor).not.toBe('pointer')
})

function Inventory({
  items = ITEMS,
  fill,
  onRowOpen,
  onEdit,
}: {
  items?: Item[]
  fill?: boolean
  onRowOpen?: (item: Item) => void
  onEdit?: (item: Item) => void
}) {
  const [sort, setSort] = useState<Sort | null>(null)
  const sorted = sort ? sortRows(items, (item) => item[sort.key as keyof Item] ?? '', sort.dir) : items
  const props: ComponentProps<typeof DataTable<Item>> = {
    label: 'Itens do estoque',
    rows: sorted,
    rowKey: (item) => item.code,
    rowStatus: (item) =>
      item.qty === 0 ? { tone: 'danger', label: 'Esgotado' } : item.qty <= 2 ? { tone: 'warn', label: 'Estoque baixo' } : undefined,
    sort,
    onSortChange: setSort,
    unsortedLabel: 'Ordem de cadastro',
    empty: <p>Nenhum item encontrado</p>,
    fill,
    onRowOpen,
    columns: [
      { key: 'photo', header: 'Foto', headerHidden: true, card: 'thumb', cell: (item) => item.photo },
      { key: 'name', header: 'Item', sortable: true, card: 'main', cell: (item) => item.name },
      { key: 'loc', header: 'Local', sortable: true, cell: (item) => item.loc },
      { key: 'qty', header: 'Qtd.', sortLabel: 'Quantidade', numeric: true, sortable: true, card: 'end', cell: (item) => item.qty },
      {
        key: 'actions',
        header: 'Ações',
        headerHidden: true,
        card: 'actions',
        cell: (item) => onEdit && <RowAction icon={pencilIcon} label={`Editar ${item.name}`} onClick={() => onEdit(item)} />,
      },
    ],
  }
  return <DataTable {...props} />
}

function Openable() {
  const [open, setOpen] = useState(false)
  const item = { code: 'CB-4500', name: 'Cabo de embreagem', brand: false }
  const brands = [
    { code: 'CB-4500/cofap', name: 'Cofap', brand: true },
    { code: 'CB-4500/bosch', name: 'Bosch', brand: true },
  ]
  const props: ComponentProps<typeof DataTable<Part>> = {
    label: 'Itens do estoque',
    rows: [item, ...(open ? brands : []), { code: 'FR-0142', name: 'Pastilha de freio', brand: false }],
    rowKey: (part) => part.code,
    rowNested: (part) => part.brand,
    rowExpanded: (part) => (part === item ? open : undefined),
    onRowOpen: (part) => part === item && setOpen(!open),
    sort: null,
    onSortChange: () => {},
    unsortedLabel: 'Ordem de cadastro',
    empty: null,
    columns: [{ key: 'name', header: 'Item', card: 'main', cell: (part) => part.name }],
  }
  return <DataTable {...props} />
}
