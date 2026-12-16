import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { sectionName } from '@apc/domain/item-sections'
import { checkIcon, ICON_SIZES } from '@apc/tokens/icons'
import { useLocale } from '../../../app/useLocale.ts'
import { Button } from '../../../components/Button'
import { Icon } from '../../../components/Icon'
import { Switch } from '../../../components/Switch'
import { Text } from '../../../components/Typography'
import { SectionSwatch } from '../browse/SectionSwatch.tsx'
import { sectionPicker } from './SectionPicker.styles.ts'
import type { SectionChoice } from './useSectionChoice.ts'

// The sections of the whole stock to choose from, for the printed cards and the spreadsheet: each a checkbox with its
// swatch and its count of items, "Todas" and "Nenhuma", and whether the parts with no stock go too. Above them it
// counts what goes, as its dialog words it, and says when a section chosen is left out for having no part in stock.

type SectionPickerProps = {
  choice: SectionChoice
  /** What the sections are chosen for, e.g. "Seções para imprimir". */
  label: string
  /** What it says with no part in stock. */
  empty: string
  /** What goes, counted, while a section is chosen. */
  totals: string
  /** Says how many sections chosen are left out. */
  leftOut: (count: number) => string
}

export function SectionPicker({ choice, label, empty, totals, leftOut }: SectionPickerProps) {
  const { locale } = useLocale()
  const { sections: texts } = INVENTORY_SCREEN_TEXTS[locale]
  const { classes, ids } = sectionPicker()
  const { sections, chosen, choose, counts } = choice
  const without = chosen.size - choice.cards.length

  if (sections.length === 0) {
    return (
      <Text size="sm" tone="muted">
        {empty}
      </Text>
    )
  }
  return (
    <div className={classes.base()} data-testid={ids.base}>
      <Switch checked={choice.outOfStock} onCheckedChange={choice.setOutOfStock}>
        {texts.cards.outOfStock}
      </Switch>
      <div role="status" className={classes.totals()} data-testid={ids.totals}>
        <span>{chosen.size === 0 ? texts.noneChosen.title : totals}</span>
        {without > 0 && (
          <span className={classes.leftOut()} data-testid={ids.leftOut}>
            {leftOut(without)}
          </span>
        )}
      </div>
      <div className={classes.choices()} data-testid={ids.choices}>
        <Button variant="ghost" size="sm" onClick={() => choose(null)}>
          {texts.all}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => choose(new Set())}>
          {texts.none}
        </Button>
      </div>
      <div role="group" aria-label={label} className={classes.sections()} data-testid={ids.sections}>
        {sections.map((section) => {
          const name = sectionName(section, locale)
          const count = counts.get(section.key) ?? 0
          const checked = chosen.has(section.key)
          return (
            <button
              key={section.key}
              type="button"
              role="checkbox"
              aria-checked={checked}
              aria-label={texts.chip(name, count)}
              className={classes.section()}
              data-testid={ids.section}
              onClick={() => choose(new Set(checked ? [...chosen].filter((key) => key !== section.key) : [...chosen, section.key]))}
            >
              <span aria-hidden="true" className={classes.box()} data-testid={ids.box}>
                {checked && <Icon icon={checkIcon} size={ICON_SIZES.label} />}
              </span>
              <SectionSwatch section={section} compact />
              <span className={classes.name()} data-testid={ids.name}>
                {name}
              </span>
              <span className={classes.count()} data-testid={ids.count}>
                {texts.count(count)}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
