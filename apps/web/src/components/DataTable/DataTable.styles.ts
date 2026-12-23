import { DISPLAY_LABEL } from '../../styles/shared.ts'
import { recipe, tv } from '../../styles/tv.ts'

// The look of the data table: headers in the muted display face, the sorted one in the accent with its arrow; rows on a
// soft hairline that light up on hover, tinted with a bar on their first cell when they need attention (warn or
// danger); numbers right-aligned in tabular mono figures. Below the card breakpoint each row becomes a card in a grid
// (thumbnail | main | end and actions, with a foot, at the right, on a line of its own under them), the header hides
// and the "Ordenar" select takes its place. A row that opens on a click gets the pointer and an accent outline inside
// its edges while focused by keyboard. A nested row, such as a brand under its item, is indented on its first cell
// (after the lead column, when there is one), or on the card at phone width; it fades in as it comes and out while it
// leaves, inert, in the motion's duration, at once with reduced motion. A lead column, such as an item's chevron, is a
// narrow first column, and on the card a column at its left. A table with no thumbnail column leaves the thumbnail's
// room off its cards. A table that fills its column (fill) takes the room left and scrolls inside it, both ways, with
// the header row pinned on the panel's fill; with no rows, the empty state is centered in that room. Below the card
// breakpoint it doesn't scroll on its own: the screen scrolls the cards with what is above them. The scroll box holds
// the rows' status, written out only for screen readers, so far down a long list it doesn't make the page scroll. The
// table's body only groups the rows, so it adds no level to their ids, which are the same as on mobile.

// A tinted row: its fill, its hover, and the bar on its first cell, or on the card at phone width.
const TINT = {
  warn: [
    'bg-warn-soft hover:bg-warn-soft-hover [&>td:first-child]:shadow-[inset_calc(var(--spacing)*0.75)_0_0_var(--warn)]',
    'max-card:shadow-[inset_calc(var(--spacing)*0.75)_0_0_var(--warn)] max-card:[&>td:first-child]:shadow-none',
  ],
  danger: [
    'bg-danger-soft hover:bg-danger-soft-hover [&>td:first-child]:shadow-[inset_calc(var(--spacing)*0.75)_0_0_var(--danger)]',
    'max-card:shadow-[inset_calc(var(--spacing)*0.75)_0_0_var(--danger)] max-card:[&>td:first-child]:shadow-none',
  ],
}

/** The table: the block, the sort bar, the scroll box, the table, its header cells, sort buttons and arrows, rows and cells. */
export const dataTable = recipe(
  'common.data-table',
  tv({
    slots: {
      base: 'grid min-w-0 gap-3',
      sortBar: 'hidden items-center gap-2 max-card:flex',
      sortSelect: 'min-w-0 flex-1',
      scroll: 'relative overflow-x-auto max-card:overflow-visible',
      table: 'w-full border-collapse font-body text-sm text-text max-card:block',
      head: 'max-card:hidden',
      header: `whitespace-nowrap border-b border-hairline px-2.5 py-2 text-xs ${DISPLAY_LABEL} text-left text-text-muted`,
      hidden: 'sr-only',
      sort: 'inline-flex cursor-pointer items-center gap-1.5 rounded-tile uppercase tracking-[inherit] outline-none transition-colors focus-visible:shadow-ring',
      arrow: 'font-mono tracking-normal',
      body: 'max-card:block',
      row: [
        'transition-[background-color] max-card:grid max-card:grid-cols-[calc(var(--spacing)*11)_minmax(0,1fr)_auto]',
        "max-card:items-center max-card:gap-x-3 max-card:gap-y-1 max-card:[grid-template-areas:'thumb_main_end''thumb_main_actions']",
        'max-card:border-b max-card:border-hairline-soft max-card:py-2.5 max-card:pr-1 max-card:pl-2',
      ],
      cell: 'border-b border-hairline-soft px-2.5 py-2 align-middle max-card:border-0 max-card:p-0',
      status: 'sr-only',
      empty: '',
    },
    variants: {
      numeric: { true: { header: 'text-right', cell: 'text-right font-mono tabular-nums' } },
      sorted: { true: { header: 'text-accent' }, false: { sort: 'hover:text-text', arrow: 'opacity-45' } },
      fill: {
        true: {
          base: 'flex min-h-0 flex-1 flex-col max-card:flex-none',
          scroll: 'min-h-0 flex-1 overflow-auto max-card:flex-none',
          // Pinned, on the panel's fill; the hairline is a shadow, since a collapsed border scrolls away with the rows.
          header: 'sticky top-0 z-10 border-b-0 bg-panel shadow-[inset_0_-1px_0_var(--hairline)]',
          empty: 'flex min-h-0 flex-1 flex-col justify-center max-card:flex-none',
        },
      },
      tint: { none: { row: 'hover:bg-panel-raised' }, warn: { row: TINT.warn }, danger: { row: TINT.danger } },
      openable: {
        true: { row: 'cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-accent' },
      },
      nested: {
        true: {
          row: [
            '[&>td:first-child]:pl-8 max-card:pl-8',
            'transition-[background-color,opacity] starting:opacity-0 inert:opacity-0 motion-reduce:transition-none',
          ],
        },
      },
      area: {
        none: { cell: 'max-card:hidden' },
        thumb: { cell: 'max-card:[grid-area:thumb]' },
        main: { cell: 'max-card:[grid-area:main]' },
        end: { cell: 'max-card:[grid-area:end] max-card:justify-self-end' },
        actions: { cell: 'max-card:[grid-area:actions] max-card:justify-self-end' },
        lead: { cell: 'pr-0 max-card:[grid-area:lead]' },
        foot: { cell: 'max-card:[grid-area:foot] max-card:justify-self-end' },
      },
      thumb: {
        false: { row: "max-card:grid-cols-[minmax(0,1fr)_auto] max-card:[grid-template-areas:'main_end''main_actions']" },
      },
      foot: {
        true: {
          row: "max-card:gap-y-0 max-card:[grid-template-areas:'thumb_main_end''thumb_main_actions''thumb_foot_foot']",
        },
      },
      lead: {
        true: {
          row: "max-card:grid-cols-[auto_calc(var(--spacing)*11)_minmax(0,1fr)_auto] max-card:[grid-template-areas:'lead_thumb_main_end''lead_thumb_main_actions']",
        },
      },
    },
    // With a lead column, a nested row is indented after it, so the lead column stays narrow.
    // A foot adds its line to each of the card's shapes.
    compoundVariants: [
      { nested: true, lead: true, class: { row: '[&>td:first-child]:pl-2.5 [&>td:nth-child(2)]:pl-8' } },
      { foot: true, thumb: false, class: { row: "max-card:[grid-template-areas:'main_end''main_actions''foot_foot']" } },
      { foot: true, lead: true, class: { row: "max-card:[grid-template-areas:'lead_thumb_main_end''lead_thumb_main_actions''lead_thumb_foot_foot']" } },
    ],
    defaultVariants: { numeric: false, sorted: false, tint: 'none', openable: false, nested: false, area: 'none', fill: false, thumb: true, lead: false, foot: false },
  }),
  {
    base: '',
    sortBar: 'sort-bar',
    sortSelect: 'sort-bar.select',
    scroll: 'scroll',
    table: 'table',
    head: 'table.head',
    header: 'table.head.header',
    hidden: 'table.head.header.hidden',
    sort: 'table.head.header.sort',
    arrow: 'table.head.header.sort.arrow',
    body: 'table.body',
    row: 'table.row',
    cell: 'table.row.cell',
    status: 'table.row.status',
    empty: 'empty',
  },
)

/**
 * A row's icon action, in the accent, or in the danger color for one that deletes, with the panel's fill on hover; on a
 * phone, as big as a finger needs.
 */
export const rowAction = recipe(
  'common.row-action',
  tv({
    slots: {
      base: [
        'grid size-8 max-card:size-11 cursor-pointer place-items-center rounded-tile outline-none transition-colors hover:bg-panel focus-visible:shadow-ring',
        'disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent',
      ],
    },
    variants: { tone: { default: 'text-accent', danger: 'text-danger' } },
    defaultVariants: { tone: 'default' },
  }),
  { base: '' },
)

/** A row's thumbnail: a small tile with the photo, or a cube when there is none; one that opens lights up on hover. */
export const tableThumbnail = recipe(
  'common.table-thumbnail',
  tv({
    slots: {
      base: 'grid size-11 place-items-center overflow-hidden rounded-tile border border-hairline-soft bg-panel-raised text-text-muted',
      image: 'size-full object-cover',
    },
    variants: {
      opens: {
        true: { base: 'cursor-zoom-in outline-none transition-[border-color,box-shadow] hover:border-accent hover:shadow-glow focus-visible:shadow-ring' },
      },
    },
    defaultVariants: { opens: false },
  }),
  { base: '', image: 'image' },
)

/** A row's main cell: the name, the code under it, on a card what the hidden columns said, and what is still to check. */
export const tableTitle = recipe(
  'common.table-title',
  tv({
    slots: {
      base: 'grid min-w-0',
      // On a phone's card, each line stays one line, cut with an ellipsis, as in the Estoque mockup.
      title: 'font-semibold max-card:truncate max-card:text-base/5',
      code: 'font-mono text-xs text-text-muted max-card:truncate max-card:text-[13px]/4.5',
      details: 'hidden text-xs text-text-muted max-card:block max-card:truncate max-card:text-[13px]/4.5',
      // The fields still to check, in words, wrapping so every one shows.
      check: 'font-body text-xs font-semibold text-danger max-card:text-[13px]/4.5',
    },
  }),
  { base: '', title: 'title', code: 'code', details: 'details', check: 'check' },
)
