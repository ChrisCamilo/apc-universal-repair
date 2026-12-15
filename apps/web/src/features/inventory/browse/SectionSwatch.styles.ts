import type { CSSProperties } from 'react'
import { SECTION_TEXT_COLOR } from '@apc/domain/item-sections'
import { recipe, tv } from '../../../styles/tv.ts'

// The look of a section's swatch: the number in white, 20px and bold, on a 36px square of the section's color (28px on
// a chip), so it reads at 3:1 on every hue; a long number widens it. The color is a runtime value, which swatchBox
// paints.

/** A section's swatch. */
export const sectionSwatch = recipe(
  'inventory.section-swatch',
  tv({
    slots: {
      base: [
        'grid h-9 min-w-9 shrink-0 place-items-center rounded-tile px-1.5',
        'font-mono text-xl/none font-bold tabular-nums',
      ],
    },
    variants: {
      // A chip's swatch, smaller so the bar stays low; its number keeps its 20px.
      compact: { true: { base: 'h-7 min-w-7 px-1' } },
    },
  }),
  { base: '' },
)

/**
 * Paints a section's swatch: its color, with the number in white whatever the style and mode.
 * @param color The section's color, from sectionColor.
 * @returns The swatch's background and text color.
 */
export function swatchBox(color: string): CSSProperties {
  return { backgroundColor: color, color: SECTION_TEXT_COLOR }
}
