import { useId, useState, type ReactNode } from 'react'
import { MAX_QUANTITY, NOT_APPLICABLE } from '@apc/domain/items'
import { SECTION_POSITIONS, sectionRowTint, type ItemSection, type SectionRow } from '@apc/domain/item-sections'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import type { Sort } from '@apc/domain/list-query'
import type { Locale } from '@apc/domain/locale'
import { minusIcon, plusIcon } from '@apc/tokens/icons'
import { useLocale } from '../../../app/useLocale.ts'
import { BackButton } from '../../../components/BackButton'
import { Button } from '../../../components/Button'
import { DataTable, RowAction, TableTitle } from '../../../components/DataTable'
import { EmptyState } from '../../../components/EmptyState'
import { FilterChip } from '../../../components/FilterChip'
import { usePhone } from '../../../components/usePhone.ts'
import { StockQuantity } from './StockQuantity.tsx'
import { sectionBox, sectionView, swatchBox } from './SectionView.styles.ts'

// The Inventory by section (docs/specs/inventory-by-section.md), which the tab shows in place of its list. On the
// desktop, the section bar has a chip for each section on screen, pressed while it shows, with its swatch, its name
// when the swatch has no number or another section shares it, and its count; then "Todas", "Nenhuma" and what shows,
// counted. Under it, a block per section shown, in section order, with its color, name and counts ("2 de 5 itens" when
// the search or the filters leave some out) and a table of its parts, one row per brand: the name with the description
// under it, the part brand, the code, the color, the position and the quantity between − and +, which take one piece
// out or put one in (see useQuantitySteps): − stops at 0 and + at MAX_QUANTITY, a button held down doesn't repeat,
// and the quantity is read out as it changes. A row is tinted by its own quantity, and opens the item's details on
// that brand; the headers sort every block, as the list's do. On a phone (below
// `card:`) the sections are a list of rows, each opening the section as a screen of its own, with the back arrow; a
// search shows the parts found as cards, each with its section's swatch and name.

type SectionViewProps = {
  /** The sections on screen, from itemSections, in section order. */
  sections: ItemSection[]
  /** The keys of the sections the bar turned off. */
  off: ReadonlySet<string>
  onOffChange: (off: ReadonlySet<string>) => void
  sort: Sort | null
  onSortChange: (sort: Sort | null) => void
  /** Opens a row's item, on its brand. */
  onOpen: (row: SectionRow) => void
  /** Takes a piece out of a row (-1) or puts one in (1). */
  onStep: (row: SectionRow, delta: number) => void
  /** Whether a search is typed, which a phone shows as the parts found, not the sections. */
  searching: boolean
  /** Shown when no section has a row: the stock is empty, or the search and the filters leave nothing. */
  empty: ReactNode
}
type SectionTableProps = {
  label: string
  rows: SectionRow[]
  sort: Sort | null
  onSortChange: (sort: Sort | null) => void
  onOpen: (row: SectionRow) => void
  onStep: (row: SectionRow, delta: number) => void
  /** The section of each row, for its swatch on a phone's card; left out inside a section. */
  sectionOf?: (row: SectionRow) => ItemSection
}

/**
 * Writes a section's name: the location as first spelled, or "Sem local".
 * @param section The section.
 * @param locale The language.
 * @returns E.g. "Seção 06".
 */
function sectionName(section: ItemSection, locale: Locale): string {
  return section.name ?? INVENTORY_SCREEN_TEXTS[locale].sections.noLocation
}

/**
 * Writes what a section's header counts: its rows and pieces, and how many rows it has in all when some are left out.
 * @param section The section.
 * @param locale The language.
 * @returns E.g. "5 itens · 12 peças", or "2 de 5 itens · 3 peças".
 */
function sectionCounts(section: ItemSection, locale: Locale): string {
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections
  return section.rows.length < section.total
    ? texts.partial(section.rows.length, section.total, section.pieces)
    : texts.counts(section.rows.length, section.pieces)
}

export function SectionView({ sections, off, onOffChange, sort, onSortChange, onOpen, onStep, searching, empty }: SectionViewProps) {
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections
  const phone = usePhone()
  const id = useId()
  const { classes, ids } = sectionView()
  // A phone's section open as a screen of its own, by key.
  const [openKey, setOpenKey] = useState<string | null>(null)
  if (sections.length === 0) {
    return empty
  }
  const table = { sort, onSortChange, onOpen, onStep }

  if (phone) {
    const open = sections.find((section) => section.key === openKey)
    if (searching) {
      const bySection = new Map(sections.flatMap((section) => section.rows.map((row) => [row.brand.id, section] as const)))
      return (
        <div className={classes.base()} data-testid={ids.base}>
          <SectionTable label={texts.sections} rows={sections.flatMap((section) => section.rows)} sectionOf={(row) => bySection.get(row.brand.id)!} {...table} />
        </div>
      )
    }
    if (open) {
      return (
        <section aria-labelledby={`${id}-open`} className={classes.base()} data-testid={ids.base}>
          <div className={classes.top()} data-testid={ids.top}>
            <BackButton label={texts.back} onClick={() => setOpenKey(null)} />
            <Swatch section={open} />
            <h2 id={`${id}-open`} className={classes.heading()} data-testid={ids.heading}>
              {sectionName(open, locale)}
            </h2>
          </div>
          <p className={classes.counts()} data-testid={ids.counts}>
            {sectionCounts(open, locale)}
          </p>
          <SectionTable label={texts.table(sectionName(open, locale))} rows={open.rows} {...table} />
        </section>
      )
    }
    return (
      <ul aria-label={texts.bar} className={classes.list()} data-testid={ids.list}>
        {sections.map((section) => (
          <li key={section.key}>
            <button type="button" className={classes.row()} data-testid={ids.row} onClick={() => setOpenKey(section.key)}>
              <Swatch section={section} />
              <span className={classes.rowText()} data-testid={ids.rowText}>
                <span className={classes.rowName()} data-testid={ids.rowName}>
                  {sectionName(section, locale)}
                </span>
                <span className={classes.counts()} data-testid={ids.counts}>
                  {sectionCounts(section, locale)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    )
  }

  const shown = sections.filter((section) => !off.has(section.key))
  // How many sections on screen share each number: a chip whose number another one shares writes its name too.
  const numbers = new Map<number | null, number>()
  for (const section of sections) {
    numbers.set(section.number, (numbers.get(section.number) ?? 0) + 1)
  }
  return (
    <div className={classes.base()} data-testid={ids.base}>
      <div role="group" aria-label={texts.bar} className={classes.bar()} data-testid={ids.bar}>
        {sections.map((section) => (
          <FilterChip
            key={section.key}
            pressed={!off.has(section.key)}
            aria-label={texts.chip(sectionName(section, locale), section.rows.length)}
            className={classes.chip()}
            onPressedChange={(pressed) => {
              const next = new Set(off)
              if (pressed) {
                next.delete(section.key)
              } else {
                next.add(section.key)
              }
              onOffChange(next)
            }}
          >
            <Swatch section={section} compact />
            {(section.number === null || numbers.get(section.number)! > 1) && (
              <span className={classes.chipName()} data-testid={ids.chipName}>
                {sectionName(section, locale)}
              </span>
            )}
            <span className={classes.chipCount()} data-testid={ids.chipCount}>
              {texts.count(section.rows.length)}
            </span>
          </FilterChip>
        ))}
        <Button variant="ghost" size="sm" onClick={() => onOffChange(new Set())}>
          {texts.all}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onOffChange(new Set(sections.map((section) => section.key)))}>
          {texts.none}
        </Button>
        <p className={classes.summary()} data-testid={ids.summary}>
          {texts.summary(
            shown.length,
            shown.reduce((sum, section) => sum + section.rows.length, 0),
            shown.reduce((sum, section) => sum + section.pieces, 0),
          )}
        </p>
      </div>
      <div className={classes.blocks()} data-testid={ids.blocks}>
        {shown.length === 0 && <EmptyState title={texts.noneChosen.title} message={texts.noneChosen.message} />}
        {shown.map((section, index) => (
          <section
            key={section.key}
            aria-labelledby={`${id}-${index}`}
            className={classes.block()}
            data-testid={ids.block}
            style={sectionBox(section.color)}
          >
            <div className={classes.header()} data-testid={ids.header}>
              <Swatch section={section} />
              <h3 id={`${id}-${index}`} className={classes.heading()} data-testid={ids.heading}>
                {sectionName(section, locale)}
              </h3>
              <p className={classes.counts()} data-testid={ids.counts}>
                {sectionCounts(section, locale)}
              </p>
            </div>
            <SectionTable label={texts.table(sectionName(section, locale))} rows={section.rows} {...table} />
          </section>
        ))}
      </div>
    </div>
  )
}

/** A section's swatch: its number as written, its first letter, or a dash, in white on its color; smaller on a chip. */
function Swatch({ section, compact = false }: { section: ItemSection; compact?: boolean }) {
  const { classes, ids } = sectionView({ compact })
  return (
    <span aria-hidden="true" className={classes.swatch()} data-testid={ids.swatch} style={swatchBox(section.color)}>
      {section.label}
    </span>
  )
}

/** A section's parts as a table, one row per brand; on a phone, as cards. */
function SectionTable({ label, rows, sort, onSortChange, onOpen, onStep, sectionOf }: SectionTableProps) {
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections
  const phone = usePhone()
  const { classes, ids } = sectionView()
  return (
    <DataTable
      label={label}
      columns={[
        ...(sectionOf ? [{ key: 'section', header: texts.bar, headerHidden: true, card: 'thumb' as const, cell: (row: SectionRow) => <Swatch section={sectionOf(row)} /> }] : []),
        {
          key: 'name',
          header: texts.columns.name,
          sortable: true,
          card: 'main',
          cell: ({ item, brand }) =>
            phone ? (
              <TableTitle
                title={item.name}
                code={brand.code}
                details={[sectionOf && sectionName(sectionOf({ item, brand }), locale), item.description, brand.partBrand, brand.color === NOT_APPLICABLE ? null : brand.color, SECTION_POSITIONS[item.position]]
                  .filter((part) => part && part !== '—')
                  .join(' · ')}
              />
            ) : (
              <span className={classes.name()} data-testid={ids.name}>
                <span>{item.name}</span>
                {item.description && (
                  <span className={classes.description()} data-testid={ids.description}>
                    {item.description}
                  </span>
                )}
              </span>
            ),
        },
        { key: 'partBrand', header: texts.columns.partBrand, sortable: true, cell: ({ brand }) => brand.partBrand },
        {
          key: 'code',
          header: texts.columns.code,
          cell: ({ brand }) => (
            <span className={classes.code()} data-testid={ids.code}>
              {brand.code}
            </span>
          ),
        },
        {
          key: 'color',
          header: texts.columns.color,
          sortable: true,
          cell: ({ brand }) => (brand.color === NOT_APPLICABLE ? <Muted /> : brand.color),
        },
        {
          key: 'position',
          header: texts.columns.position,
          sortable: true,
          cell: ({ item }) => (item.position === NOT_APPLICABLE ? <Muted /> : SECTION_POSITIONS[item.position]),
        },
        {
          key: 'quantity',
          header: texts.columns.quantity,
          sortable: true,
          numeric: true,
          card: 'end',
          cell: (row) => <Steps row={row} onStep={(delta) => onStep(row, delta)} />,
        },
      ]}
      rows={rows}
      rowKey={({ item, brand }) => `${item.id}:${brand.id}`}
      rowStatus={(row) => sectionRowTint(row, locale)}
      onRowOpen={onOpen}
      sort={sort}
      onSortChange={onSortChange}
      unsortedLabel=""
      sortSelect={false}
      empty={null}
    />
  )
}

/** A row's quantity between its − and +, read out as it changes; a key held down on either presses it once. */
function Steps({ row, onStep }: { row: SectionRow; onStep: (delta: number) => void }) {
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections
  const { classes, ids } = sectionView()
  const { item, brand } = row
  const part = `${item.name} ${brand.code}`
  return (
    <span className={classes.steps()} data-testid={ids.steps} onKeyDown={(event) => event.repeat && event.preventDefault()}>
      <RowAction icon={minusIcon} label={texts.decrease(part)} disabled={brand.quantity <= 0} onClick={() => onStep(-1)} />
      <span aria-live="polite" className={classes.amount()} data-testid={ids.amount}>
        <StockQuantity quantity={brand.quantity} minQuantity={item.minQuantity} tinted={false} />
      </span>
      <RowAction icon={plusIcon} label={texts.increase(part)} disabled={brand.quantity >= MAX_QUANTITY} onClick={() => onStep(1)} />
    </span>
  )
}

/** A value that doesn't apply, as a muted dash. */
function Muted() {
  const { classes, ids } = sectionView()
  return (
    <span className={classes.muted()} data-testid={ids.muted}>
      —
    </span>
  )
}
