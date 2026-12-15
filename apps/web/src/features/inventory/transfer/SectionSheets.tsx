import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { NOT_APPLICABLE } from '@apc/domain/items'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { SECTION_POSITIONS, sectionName, type SectionRow } from '@apc/domain/item-sections'
import { formatDate } from '@apc/domain/locale'
import { BLANK_ROWS, cardSheets, cardsSpan, type CardPart, type SectionCard } from '@apc/domain/section-cards'
import { useLocale } from '../../../app/useLocale.ts'
import { SectionSwatch } from '../browse/SectionSwatch.tsx'
import { paperBox, PRINT_CSS, sectionSheets, tintBox } from './SectionSheets.styles.ts'

// The print page of the sections' cards (docs/specs/inventory-by-section.md, "Cards, in detail"): A4 sheets, each with
// its header ("Estoque por seção", the sections, the date and "Folha N de M") and its cards, laid out by cardSheets. It
// is rendered beside the app, on the document's body, out of sight on screen and the only thing on paper. First it
// draws every card whole on one sheet, with every part a card can have, and measures them, since a long name wraps and
// makes its row taller; then it draws the sheets and says they are ready to print.

/** The columns, in order. */
const COLUMNS = ['name', 'position', 'partBrand', 'code', 'color', 'description', 'quantity'] as const

type CardProps = {
  card: SectionCard
  /** The rows of it this sheet has, and whether it comes from another sheet or goes on to one. */
  part: CardPart
  /** Draws the blank rows though the card goes on, to measure every part it can have. */
  whole?: boolean
}
type SectionSheetsProps = {
  /** The cards to print, at least one. */
  cards: SectionCard[]
  /** The day written on each sheet. */
  day: Date
  /** Called once the sheets are laid out, ready to print. */
  onReady: () => void
}
type SheetProps = { cards: SectionCard[]; day: Date; number: number; total: number; children: ReactNode }

/**
 * Writes what a row's cell holds, as the screen does; a position or a color that doesn't apply leaves it empty.
 * @param row The row.
 * @param column The column.
 * @returns The cell's text.
 */
function cellText({ item, brand }: SectionRow, column: (typeof COLUMNS)[number]): string {
  switch (column) {
    case 'name':
      return item.name
    case 'position':
      return item.position === NOT_APPLICABLE ? '' : SECTION_POSITIONS[item.position]
    case 'partBrand':
      return brand.partBrand
    case 'code':
      return brand.code
    case 'color':
      return brand.color === NOT_APPLICABLE ? '' : brand.color
    case 'description':
      return item.description ?? ''
    case 'quantity':
      return String(brand.quantity)
  }
}

/**
 * Measures an element, fractions of a pixel included.
 * @param element The element.
 * @returns Its height in px.
 */
function heightOf(element: Element): number {
  return element.getBoundingClientRect().height
}

/**
 * Lays the cards out on sheets by the heights they took on the sheet that draws them whole.
 * @param sheet That sheet's room for cards, as tall as every other's.
 * @returns The sheets.
 */
function layOut(sheet: HTMLElement): CardPart[][] {
  const drawn = [...sheet.children].map((card) => {
    const [header, table, continues] = card.children as unknown as [HTMLElement, HTMLTableElement, HTMLElement]
    const rows = [...table.tBodies[0].rows].map(heightOf)
    return { header: heightOf(header), tableHeader: heightOf(table.tHead!), rows: rows.slice(0, -BLANK_ROWS), blanks: rows.slice(-BLANK_ROWS), continues: heightOf(continues) }
  })
  return cardSheets(drawn, {
    sheet: heightOf(sheet),
    tableHeader: drawn[0].tableHeader,
    blanks: drawn[0].blanks.reduce((sum, row) => sum + row, 0),
    continues: drawn[0].continues,
    gap: Number.parseFloat(getComputedStyle(sheet).rowGap),
  })
}

export function SectionSheets({ cards, day, onReady }: SectionSheetsProps) {
  const { ids, classes } = sectionSheets()
  const measured = useRef<HTMLDivElement>(null)
  const ready = useRef(onReady)
  const [sheets, setSheets] = useState<CardPart[][] | null>(null)

  useEffect(() => {
    ready.current = onReady
  })

  // Measures the cards drawn whole, once the fonts they are written in are in: reading a height first asks for them.
  useEffect(() => {
    let gone = false
    heightOf(measured.current!)
    void document.fonts.ready.then(() => {
      if (!gone && measured.current) {
        setSheets(layOut(measured.current))
      }
    })
    return () => {
      gone = true
    }
  }, [])

  useEffect(() => {
    if (sheets) {
      ready.current()
    }
  }, [sheets])

  return createPortal(
    <div className={classes.base()} data-testid={ids.base} style={paperBox()}>
      <style>{PRINT_CSS}</style>
      {sheets ? (
        sheets.map((parts, index) => (
          <Sheet key={index} cards={cards} day={day} number={index + 1} total={sheets.length}>
            <div className={classes.cards()} data-testid={ids.cards}>
              {parts.map((part) => (
                <Card key={part.card} card={cards[part.card]} part={part} />
              ))}
            </div>
          </Sheet>
        ))
      ) : (
        <Sheet cards={cards} day={day} number={1} total={1}>
          <div ref={measured} className={classes.cards()} data-testid={ids.cards}>
            {cards.map((card, index) => (
              <Card key={card.key} whole card={card} part={{ card: index, from: 0, to: card.rows.length, continued: true, continues: true }} />
            ))}
          </div>
        </Sheet>
      )}
    </div>,
    document.body,
  )
}

/** A sheet: its header, with the sections, the date and its number, and its cards. */
function Sheet({ cards, day, number, total, children }: SheetProps) {
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections.cards
  const { classes, ids } = sectionSheets()
  return (
    <section className={classes.sheet()} data-testid={ids.sheet}>
      <header className={classes.header()} data-testid={ids.header}>
        <h1 className={classes.title()} data-testid={ids.title}>
          {texts.title}
        </h1>
        <p className={classes.number()} data-testid={ids.number}>
          {texts.sheet(number, total)}
        </p>
        <p className={classes.span()} data-testid={ids.span}>
          {cardsSpan(cards, locale)}
        </p>
        <p className={classes.date()} data-testid={ids.date}>
          {formatDate(day, locale)}
        </p>
      </header>
      {children}
    </section>
  )
}

/** A part of a card: its header and the table's, its rows, and the blank rows, or the line saying it goes on. */
function Card({ card, part, whole = false }: CardProps) {
  const { locale } = useLocale()
  const { cards: texts, columns, counts } = INVENTORY_SCREEN_TEXTS[locale].sections
  const { classes, ids } = sectionSheets()
  const name = sectionName(card, locale)
  const headers = { ...columns, ...texts.columns }
  return (
    <div className={classes.card()} data-testid={ids.card}>
      <div className={classes.cardHeader()} data-testid={ids.cardHeader} style={tintBox(card.tint)}>
        <SectionSwatch section={card} />
        <h2 className={classes.name()} data-testid={ids.name}>
          {part.continued ? texts.continued(name) : name}
        </h2>
        <p className={classes.counts()} data-testid={ids.counts}>
          {counts(card.rows.length, card.pieces)}
        </p>
      </div>
      <table className={classes.table()} data-testid={ids.table}>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className={sectionSheets({ width: column, numeric: column === 'quantity' }).classes.column()} data-testid={ids.column}>
                {headers[column]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {card.rows.slice(part.from, part.to).map((row) => (
            <tr key={row.brand.id}>
              {COLUMNS.map((column) => (
                <td key={column} className={sectionSheets({ numeric: column === 'quantity', code: column === 'code' }).classes.cell()} data-testid={ids.cell}>
                  {cellText(row, column)}
                </td>
              ))}
            </tr>
          ))}
          {(whole || !part.continues) &&
            Array.from({ length: BLANK_ROWS }, (_, index) => (
              <tr key={index}>
                {COLUMNS.map((column) => (
                  <td key={column} className={classes.blank()} data-testid={ids.blank} />
                ))}
              </tr>
            ))}
        </tbody>
      </table>
      {part.continues && (
        <p className={classes.continues()} data-testid={ids.continues}>
          {texts.continues}
        </p>
      )}
    </div>
  )
}
