import { recipe, tv } from '../../../styles/tv.ts'

// The look of the sections to choose, for the printed cards and the spreadsheet: the switch and what goes, counted in
// mono, with a line in the warn color when a section is left out, on top so a long list leaves them in sight; then
// "Todas" and "Nenhuma" and the sections in two columns (one on a phone), each a framed line with a check box, its
// swatch, its name and its count in mono, the frame and the box in the accent once chosen. On a phone the lines are
// 44px tall at least.

/** The choice of sections: the counts, and the sections. */
export const sectionPicker = recipe(
  'inventory.section-picker',
  tv({
    slots: {
      base: 'grid gap-3',
      choices: 'flex gap-1.5',
      sections: 'grid grid-cols-2 gap-1.5 max-card:grid-cols-1',
      section: [
        'group flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-tile border border-hairline-soft bg-transparent px-2 py-1 text-left text-text',
        'outline-none transition-[background-color,border-color,box-shadow] hover:bg-panel-raised focus-visible:shadow-ring aria-checked:border-accent max-card:min-h-11',
      ],
      box: 'grid size-5 shrink-0 place-items-center rounded-sm border border-hairline group-aria-checked:border-accent group-aria-checked:bg-accent group-aria-checked:text-on-accent',
      name: 'min-w-0 flex-1 truncate text-sm',
      count: 'shrink-0 font-mono text-xs tabular-nums text-text-muted',
      totals: 'grid gap-1 font-mono text-xs tabular-nums text-text-muted',
      leftOut: 'text-warn',
    },
  }),
  {
    base: '',
    choices: 'choices',
    sections: 'sections',
    section: 'sections.section',
    box: 'sections.section.box',
    name: 'sections.section.name',
    count: 'sections.section.count',
    totals: 'totals',
    leftOut: 'totals.left-out',
  },
)
