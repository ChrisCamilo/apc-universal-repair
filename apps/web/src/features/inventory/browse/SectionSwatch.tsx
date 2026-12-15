import type { ItemSection } from '@apc/domain/item-sections'
import { sectionSwatch, swatchBox } from './SectionSwatch.styles.ts'

// A section's swatch: its number as written, its first letter, or a dash with no location, in white on its color;
// smaller on a chip. The section's name is always written beside it, or read out by what holds it, so screen readers
// skip it.

type SectionSwatchProps = {
  section: Pick<ItemSection, 'label' | 'color'>
  /** Smaller, for a chip. */
  compact?: boolean
}

export function SectionSwatch({ section, compact = false }: SectionSwatchProps) {
  const { classes, ids } = sectionSwatch({ compact })
  return (
    <span aria-hidden="true" className={classes.base()} data-testid={ids.base} style={swatchBox(section.color)}>
      {section.label}
    </span>
  )
}
