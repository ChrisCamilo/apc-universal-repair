import type { CSSProperties } from 'react'
import { recipe, tv } from '../../../styles/tv.ts'

// The look of the sections' cards on paper: A4 sheets with 40px margins of their own, the page's being 0 so the browser
// leaves its header and footer out. It is the same in every style and mode, near-black ink on white: the text is 12px
// or larger and the rules 1px. A card has its swatch, its name on the light tint of its color and its counts, then the
// table, its columns at the same widths on every card, with a rule under each row; a name too long for its cell wraps,
// and a code with no spaces breaks. The blank rows are a little taller, to write in. On screen the page is there, out of
// sight, so its rows can be measured; printing shows only it.

/** The ink of the text and of the rules, on white paper whatever the app's style and mode. */
export const PAPER = { ink: '#16181D', paper: '#FFFFFF', rule: '#8A8F98' }
/**
 * What printing does while the cards are on the page: A4 with no margins, and nothing of the app but them. The page is
 * found by its style id.
 */
export const PRINT_CSS = `
@page { size: A4 portrait; margin: 0; }
@media print {
  html, body { height: auto !important; margin: 0 !important; background: ${PAPER.paper} !important; }
  body > :not([data-testid="inventory.section-sheets"]) { display: none !important; }
}`

/** The sheets of cards. */
export const sectionSheets = recipe(
  'inventory.section-sheets',
  tv({
    slots: {
      base: [
        'invisible fixed top-0 left-0 font-body text-xs [print-color-adjust:exact] [text-rendering:geometricPrecision]',
        'print:visible print:static',
      ],
      // A little under A4's 297mm, so rounding never adds a blank page after it.
      sheet: 'box-border flex h-[296.5mm] w-[210mm] flex-col gap-4 p-10 break-after-page last:break-after-auto',
      header: 'grid shrink-0 grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-(--paper-rule) pb-2',
      title: 'm-0 text-base font-bold',
      span: 'm-0 wrap-anywhere',
      date: 'm-0 text-right',
      number: 'm-0 text-right font-semibold tabular-nums',
      cards: 'flex min-h-0 flex-1 flex-col gap-4',
      card: 'shrink-0',
      cardHeader: 'flex items-center gap-3 rounded-sm p-1.5',
      name: 'm-0 min-w-0 flex-1 text-base/5 font-bold wrap-anywhere',
      counts: 'm-0 shrink-0 tabular-nums',
      table: 'w-full table-fixed border-separate border-spacing-0',
      column: 'border-b border-(--paper-ink) px-1.5 py-1 text-left align-bottom font-semibold',
      cell: 'border-b border-(--paper-rule) px-1.5 py-1 align-top wrap-anywhere',
      blank: 'h-8 border-b border-(--paper-rule) p-0',
      continues: 'm-0 pt-1.5 text-right font-semibold',
    },
    variants: {
      // The quantities, at the right of their column.
      numeric: { true: { column: 'text-right', cell: 'text-right tabular-nums' } },
      // The codes, in mono.
      code: { true: { cell: 'font-mono' } },
      // Each column's width, the same on every card.
      width: {
        name: { column: 'w-[26%]' },
        position: { column: 'w-[7%]' },
        partBrand: { column: 'w-[13%]' },
        code: { column: 'w-[16%]' },
        color: { column: 'w-[12%]' },
        description: { column: 'w-[18%]' },
        quantity: { column: 'w-[8%]' },
      },
    },
  }),
  {
    base: '',
    sheet: 'sheet',
    header: 'sheet.header',
    title: 'sheet.header.title',
    span: 'sheet.header.span',
    date: 'sheet.header.date',
    number: 'sheet.header.number',
    cards: 'sheet.cards',
    card: 'sheet.cards.card',
    cardHeader: 'sheet.cards.card.header',
    name: 'sheet.cards.card.header.name',
    counts: 'sheet.cards.card.header.counts',
    table: 'sheet.cards.card.table',
    column: 'sheet.cards.card.table.column',
    cell: 'sheet.cards.card.table.cell',
    blank: 'sheet.cards.card.table.blank',
    continues: 'sheet.cards.card.continues',
  },
)

/**
 * Sets the paper's ink and rules on the sheets.
 * @returns The page's colors.
 */
export function paperBox(): CSSProperties {
  return { '--paper-ink': PAPER.ink, '--paper-rule': PAPER.rule, color: PAPER.ink, backgroundColor: PAPER.paper } as CSSProperties
}

/**
 * Paints a card's header with the light tint of its section's color.
 * @param tint The tint, from sectionTint.
 * @returns The header's background.
 */
export function tintBox(tint: string): CSSProperties {
  return { backgroundColor: tint }
}
