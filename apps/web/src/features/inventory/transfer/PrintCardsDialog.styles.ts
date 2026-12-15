import { recipe, tv } from '../../../styles/tv.ts'

// The look of the dialog that prints the sections as cards: the switch and what will be printed, counted in mono, with
// a line in the warn color when a section is left with no card, on top so a long list leaves them in sight; then
// "Todas" and "Nenhuma" and the sections in two columns (one on a phone), each a framed line with a check box, its
// swatch, its name and its count in mono, the frame and the box in the accent once chosen. On a phone the
// lines are 44px tall at least, inside the bottom sheet's own margins, and "Gerar PDF" fills its footer.

/** The dialog's body: the sections to choose, and the counts; and the phone's button. */
export const printCardsDialog = recipe(
  'inventory.print-cards-dialog',
  tv({
    slots: {
      base: 'grid gap-3 max-card:px-4 max-card:pb-4',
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
      submit: 'w-full',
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
    submit: 'submit',
  },
)
