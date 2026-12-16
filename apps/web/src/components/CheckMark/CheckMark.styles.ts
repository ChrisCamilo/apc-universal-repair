import { DISPLAY_LABEL } from '../../styles/shared.ts'
import { recipe, tv } from '../../styles/tv.ts'

// The look of a value still to check: the value in the danger color, and the mark that says so in words, a small pill
// framed in the same color, so it doesn't rely on the color alone.

/** A value to check, and its "Conferir" mark. */
export const checkMark = recipe(
  'common.check-mark',
  tv({
    slots: {
      base: `inline-flex shrink-0 items-center rounded-pill border border-danger px-2 py-px text-[11px]/4 whitespace-nowrap ${DISPLAY_LABEL} text-danger`,
      value: 'text-danger',
    },
  }),
  { base: '', value: 'value' },
)
