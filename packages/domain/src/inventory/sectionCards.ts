import { compareNames, type Locale } from "../platform/locale/locale.ts";
import { EMPTY_ITEM_FILTERS } from "./itemFilters.ts";
import { rowChecks } from "./itemChecks.ts";
import { INVENTORY_SCREEN_TEXTS } from "./inventoryTexts.ts";
import { itemSections, SECTION_POSITIONS, sectionName, sectionTint, type ItemSection, type SectionRow } from "./itemSections.ts";
import { NOT_APPLICABLE, type CheckField, type Item } from "./items.ts";

// The sections printed as colored cards on A4 (docs/specs/inventory-by-section.md, "Cards, in detail"), as the web,
// the desktop and the phone share them. A card holds a whole section, whatever the screen's search and filters, its
// rows by name, part brand and code, so the same sections print the same way every time; the rows with no stock can be
// left out, and a section left with no row prints no card. The sheets are filled in order, one column of cards: a card
// that doesn't fit is split between rows, its next part on the next sheet, each part with at least one row, and the
// blank rows to write in stay with the card's last row. The heights are given: those measured on the print page, or the
// usual ones (USUAL_CARD_HEIGHTS), for the count of sheets the dialog shows before the cards exist.

/** How many rows are left blank at the end of each card, to write in by hand. */
export const BLANK_ROWS = 2;
/** The columns of a card's table, in order. */
export const CARD_COLUMNS = ["name", "position", "partBrand", "code", "color", "description", "quantity"] as const;
/** The usual heights on the print page, in px at 96 dpi, with no name long enough to wrap. */
export const USUAL_CARD_HEIGHTS = { sheet: 975, header: 48, tableHeader: 25, row: 25, blanks: 64, continues: 25, gap: 16 };

/** A column of a card's table. */
export type CardColumn = (typeof CARD_COLUMNS)[number];
/** One part of a card on a sheet. */
export type CardPart = {
  /** The card, by its place among the cards. */
  card: number;
  /** Its first row on this sheet. */
  from: number;
  /** The row after its last one on this sheet. */
  to: number;
  /** Whether it goes on from the sheet before. */
  continued: boolean;
  /** Whether it goes on to the next sheet; the part that doesn't has the blank rows. */
  continues: boolean;
};
/** A card's heights. */
export type CardHeights = { header: number; rows: readonly number[] };
/** A section as it is printed: its name, swatch and color, and the rows on its card. */
export type SectionCard = Pick<ItemSection, "key" | "name" | "label" | "color"> & {
  /** The light tint of its color, behind its name. */
  tint: string;
  rows: SectionRow[];
  pieces: number;
};
/** The heights every card shares: the room a sheet has for cards, and each part of a card but its header and rows. */
export type SheetHeights = { sheet: number; tableHeader: number; blanks: number; continues: number; gap: number };

/**
 * Writes what a row's cell holds on a card, as the screen does; a position or a color that doesn't apply leaves it
 * empty, and a field to check has a "?" after it, alone when it is empty, so it reads in black and white.
 * @param row The row.
 * @param column The column.
 * @returns The cell's text, e.g. "VKRP0168" or "VKRP0168 ?".
 */
export function cardCell(row: SectionRow, column: CardColumn): string {
  const value = rowValue(row, column);
  return rowChecks(row).includes(column as CheckField) ? `${value} ?`.trim() : value;
}

/**
 * Lays the cards out on sheets, in order, splitting between rows a card that doesn't fit.
 * @param cards Each card's heights; every card has at least one row.
 * @param heights The heights every card shares.
 * @returns The sheets, each with its parts of cards.
 */
export function cardSheets(cards: readonly CardHeights[], heights: SheetHeights): CardPart[][] {
  const sheets: CardPart[][] = [[]];
  let used = 0;
  cards.forEach(({ header, rows }, card) => {
    let from = 0;
    while (from < rows.length) {
      const sheet = sheets.at(-1)!;
      const top = (sheet.length > 0 ? used + heights.gap : 0) + header + heights.tableHeader;
      const rest = rows.slice(from);
      const whole = top + rest.reduce((sum, row) => sum + row, 0) + heights.blanks;
      // The last row left goes only with the blank rows; alone on a new sheet it stays, as no sheet has more room.
      if (whole <= heights.sheet || (rest.length === 1 && sheet.length === 0)) {
        sheet.push({ card, from, to: rows.length, continued: from > 0, continues: false });
        used = whole;
        return;
      }
      let fit = 0;
      let bottom = top;
      while (fit < rest.length - 1 && bottom + rest[fit] + heights.continues <= heights.sheet) {
        bottom += rest[fit];
        fit += 1;
      }
      if (sheet.length === 0) {
        // A row taller than a sheet still takes one, so the cards always go on.
        fit = Math.max(fit, 1);
      }
      if (fit > 0) {
        sheet.push({ card, from, to: from + fit, continued: from > 0, continues: true });
        from += fit;
      }
      sheets.push([]);
      used = 0;
    }
  });
  return sheets.filter((sheet) => sheet.length > 0);
}

/**
 * Names the cards' file after the day it is made.
 * @param day The day.
 * @returns E.g. "cartoes-estoque-2026-12-15.pdf".
 */
export function cardsFileName(day: Date): string {
  const pad = (part: number) => String(part).padStart(2, "0");
  return `cartoes-estoque-${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}.pdf`;
}

/**
 * Writes the sections a sheet's header names: how many are printed, the first and the last.
 * @param cards The cards printed, at least one.
 * @param locale The language.
 * @returns E.g. "25 seções, de Seção 01 a Seção 25", or "1 seção, Seção 06".
 */
export function cardsSpan(cards: readonly SectionCard[], locale: Locale): string {
  return INVENTORY_SCREEN_TEXTS[locale].sections.cards.span(cards.length, sectionName(cards[0], locale), sectionName(cards.at(-1)!, locale));
}

/**
 * Counts the sheets the cards should take, with the rows' usual height: a name that wraps can add one.
 * @param cards The cards.
 * @returns How many sheets, 0 with no card.
 */
export function estimatedSheets(cards: readonly SectionCard[]): number {
  const { header, row } = USUAL_CARD_HEIGHTS;
  return cardSheets(cards.map(({ rows }) => ({ header, rows: rows.map(() => row) })), USUAL_CARD_HEIGHTS).length;
}

/**
 * Writes the value of a row's cell, on a card or in the spreadsheet.
 * @param row The row.
 * @param column The column.
 * @returns The value; empty when it doesn't apply.
 */
export function rowValue({ item, brand }: SectionRow, column: CardColumn): string {
  switch (column) {
    case "name":
      return item.name;
    case "position":
      return item.position === NOT_APPLICABLE ? "" : SECTION_POSITIONS[item.position];
    case "partBrand":
      return brand.partBrand;
    case "code":
      return brand.code;
    case "color":
      return brand.color === NOT_APPLICABLE ? "" : brand.color;
    case "description":
      return item.description ?? "";
    case "quantity":
      return String(brand.quantity);
  }
}

/**
 * Makes the cards of the sections chosen, whole and in section order, with the rows in the order they are printed.
 * @param stock Every item in stock.
 * @param chosen The keys of the sections chosen.
 * @param outOfStock Whether the rows with no stock are printed too.
 * @returns The cards; a section left with no row has none.
 */
export function sectionCards(stock: readonly Item[], chosen: ReadonlySet<string>, outOfStock: boolean): SectionCard[] {
  return stockSections(stock)
    .filter((section) => chosen.has(section.key))
    .map(({ key, name, label, color, rows: all }) => {
      const rows = all
        .filter(({ brand }) => outOfStock || brand.quantity > 0)
        .sort(
          (a, b) =>
            compareNames(a.item.name, b.item.name) || compareNames(a.brand.partBrand, b.brand.partBrand) || compareNames(a.brand.code, b.brand.code),
        );
      return { key, name, label, color, tint: sectionTint(name), rows, pieces: rows.reduce((sum, { brand }) => sum + brand.quantity, 0) };
    })
    .filter(({ rows }) => rows.length > 0);
}

/**
 * Lists every section of the stock, whole, whatever the screen's search and filters.
 * @param stock Every item in stock.
 * @returns The sections, in order.
 */
export function stockSections(stock: readonly Item[]): ItemSection[] {
  return itemSections(stock, { filters: EMPTY_ITEM_FILTERS, status: null, search: "", sort: null });
}
