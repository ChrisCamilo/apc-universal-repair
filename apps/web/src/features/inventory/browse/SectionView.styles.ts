import type { CSSProperties } from 'react'
import { SECTION_TEXT_COLOR } from '@apc/domain/item-sections'
import { DISPLAY_LABEL } from '../../../styles/shared.ts'
import { recipe, tv } from '../../../styles/tv.ts'

// The look of the Inventory by section. On the desktop: the section bar, its chips each with the section's swatch and
// count, "Todas" and "Nenhuma" and the summary in mono; under it the blocks, two columns from `desktop:` (1280px) up
// and one below, which scroll while the bar stays. A block has a bar of the section's color along its top, the swatch,
// the name as a heading and the counts, then the table of its parts, each quantity between its − and + (32px on the
// desktop, 44px on a phone), at its right. On a phone the page scrolls as a whole: the
// sections are 64px rows, and an open section has its header with the back arrow. The swatch holds the number in white,
// 20px and bold (in a 28px swatch on a chip), so it reads at 3:1 on every hue; smaller text never sits on the
// color. The section's color is a runtime value: swatchBox paints a swatch with it, and sectionBox sets it on a block
// as --section-color, which the block's bar reads.

/** The Inventory by section: the bar, the blocks, a phone's rows and an open section's header. */
export const sectionView = recipe(
  'inventory.section-view',
  tv({
    slots: {
      base: 'flex min-h-0 flex-1 flex-col gap-3 max-card:flex-none',
      bar: 'flex flex-wrap items-center gap-1.5',
      chip: 'inline-flex items-center gap-2 py-1 pr-3 pl-1',
      chipName: 'font-body text-sm normal-case tracking-normal',
      chipCount: 'font-mono text-xs tabular-nums',
      summary: 'm-0 ml-auto font-mono text-xs tabular-nums text-text-muted max-card:ml-0 max-card:w-full',
      blocks: 'grid min-h-0 flex-1 content-start gap-3 overflow-y-auto desktop:grid-cols-2 max-card:flex-none max-card:overflow-visible',
      block: 'grid min-w-0 content-start gap-2 rounded-tile border border-hairline-soft border-t-4 border-t-[var(--section-color)] p-3',
      header: 'flex items-center gap-3',
      swatch: [
        'grid h-9 min-w-9 shrink-0 place-items-center rounded-tile px-1.5',
        'font-mono text-xl/none font-bold tabular-nums',
      ],
      heading: 'm-0 min-w-0 flex-1 truncate text-base font-semibold',
      counts: 'm-0 font-mono text-xs tabular-nums text-text-muted',
      name: 'grid gap-0.5',
      description: 'text-xs text-text-muted',
      code: 'font-mono text-xs',
      muted: 'text-text-muted',
      steps: 'inline-flex items-center justify-end gap-1',
      amount: 'min-w-8 text-center',
      list: 'm-0 grid list-none gap-2 p-0',
      row: [
        'flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-tile border border-hairline-soft bg-panel px-3 text-left',
        'text-text outline-none transition-colors hover:border-hairline focus-visible:shadow-ring',
      ],
      rowText: 'grid min-w-0 flex-1 gap-0.5',
      rowName: `truncate text-sm ${DISPLAY_LABEL}`,
      top: 'flex items-center gap-3',
    },
    variants: {
      // A chip's swatch, smaller so the bar stays low; its number keeps its 20px.
      compact: { true: { swatch: 'h-7 min-w-7 px-1' } },
    },
  }),
  {
    base: '',
    bar: 'bar',
    chip: 'bar.chip',
    chipName: 'bar.chip.name',
    chipCount: 'bar.chip.count',
    summary: 'bar.summary',
    blocks: 'blocks',
    block: 'blocks.block',
    header: 'blocks.block.header',
    swatch: 'swatch',
    heading: 'blocks.block.header.heading',
    counts: 'blocks.block.header.counts',
    name: 'blocks.block.name',
    description: 'blocks.block.name.description',
    code: 'blocks.block.code',
    muted: 'blocks.block.muted',
    steps: 'blocks.block.steps',
    amount: 'blocks.block.steps.amount',
    list: 'list',
    row: 'list.row',
    rowText: 'list.row.text',
    rowName: 'list.row.text.name',
    top: 'top',
  },
)

/**
 * Sets a section's color on its block, for the bar along its top to read.
 * @param color The section's color, from sectionColor.
 * @returns The style that holds it as --section-color.
 */
export function sectionBox(color: string): CSSProperties {
  return { '--section-color': color } as CSSProperties
}

/**
 * Paints a section's swatch: its color, with the number in white whatever the style and mode.
 * @param color The section's color, from sectionColor.
 * @returns The swatch's background and text color.
 */
export function swatchBox(color: string): CSSProperties {
  return { backgroundColor: color, color: SECTION_TEXT_COLOR }
}
