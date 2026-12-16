import { recipe, tv } from '../../styles/tv.ts'

// The look of a field's value shown for reading: the label on top and the value in a frame the size and shape of a
// TextField, with the soft hairline and no fill, so it reads as text and not as a disabled input. A value to check is
// in the danger color, with its mark beside the label and what confirms it beside the frame.

/** A value for reading: the group, the label with a value to check's mark, and the value's frame with what confirms it. */
export const fieldValue = recipe(
  'common.field-value',
  tv({
    slots: {
      base: 'grid content-start gap-1.5',
      head: 'flex items-center gap-2',
      // The mark is taller than the label: it reaches past the line, so the frame stays level with the field beside it.
      mark: '-my-1 flex',
      row: 'flex items-center gap-2',
      // On a phone the line is 30px, so the frame is a text field's 52px there too.
      value: 'm-0 min-w-0 truncate rounded-pill border border-hairline-soft px-4 py-2.5 font-body text-base text-text max-card:leading-7.5',
    },
    variants: { check: { true: { value: 'flex-1 text-danger' } } },
    defaultVariants: { check: false },
  }),
  { base: '', head: 'head', mark: 'head.mark', row: 'row', value: 'value' },
)
