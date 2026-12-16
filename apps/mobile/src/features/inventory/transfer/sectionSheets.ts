import { processColor } from 'react-native';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { SECTION_TEXT_COLOR, sectionName } from '@apc/domain/item-sections';
import { formatDate, type Locale } from '@apc/domain/locale';
import { BLANK_ROWS, CARD_COLUMNS, cardCell, cardSheets, cardsSpan, type CardColumn, type CardPart, type SectionCard } from '@apc/domain/section-cards';
import { scales } from '@apc/tokens/theme';
import { fontFamily } from '../../../app/theme';
import { measureTexts, type MeasuredText, type PdfMark, type PdfText, type TextSize } from './pdfFile';

// The sections' cards on A4 (docs/specs/inventory-by-section.md, "Cards, in detail"), the same sheets as the web's print
// page (SectionSheets.tsx and its styles there), in px at 96 dpi: each with its header ("Estoque por seção", the
// sections, the date and "Folha N de M") and its cards, laid out by cardSheets. A long name, description or color wraps
// and makes its row taller, so every text is measured on the phone first, in the fonts the PDF draws; then come the
// boxes and the texts of each sheet, for pdfFile to write. A card has its swatch, its name on the light tint of its
// color and its counts, then the table, with a rule under each row, and its blank rows or the line saying it goes on.

/** A cell's space at its sides, and over and under its text. */
const CELL = { x: 6, y: 4 };
/** The fonts: the text, what is bold, and the codes. */
const FONTS = { body: fontFamily(scales.bodyFont), bold: fontFamily(scales.bodyFont, 600), mono: fontFamily(scales.monoFont), swatch: fontFamily(scales.monoFont, 500) };
/** Every gap between the parts of a sheet, and between its cards. */
const GAP = 16;
/** The space around a card header's swatch, name and counts, and the one between them. */
const HEADER = { padding: 6, gap: 12, radius: 4 };
/** The width kept at the right of a sheet's header for its number and its date. */
const HEADER_END = 130;
/** The heights that don't depend on a text: a rule, a blank row, and the line saying a card goes on, with its space over it. */
const HEIGHTS = { rule: 1, blank: 32, continues: 22 };
/** Wider than any text, for one that never wraps. */
const NO_WRAP = 10_000;
/** The paper's colors, whatever the app's style and mode: near-black ink, and the rules under the rows. */
const PAPER = { ink: '#16181D', rule: '#8A8F98' };
/** The sheet: where its header and its cards start and end. */
const SHEET = { left: 40, top: 40, width: 713, bottom: 1080 };
/** A swatch's height, and its width until a long number widens it, with the space at its sides. */
const SWATCH = { size: 36, padding: 6, radius: 8 };
/** The sizes of the text: the titles and the sections' names, the swatches' numbers, and the rest. */
const TEXT = { title: { size: 16, lineHeight: 24 }, name: { size: 16, lineHeight: 20 }, swatch: { size: 20, lineHeight: 20 }, body: { size: 12, lineHeight: 16 } };
/** Each column's share of the table, the same on every card. */
const WIDTHS: Record<CardColumn, number> = { name: 0.26, position: 0.07, partBrand: 0.13, code: 0.16, color: 0.12, description: 0.18, quantity: 0.08 };
/** The columns, with where each one's text starts and the width it has. */
const COLUMNS = CARD_COLUMNS.map((column, index) => ({
  column,
  x: SHEET.left + SHEET.width * CARD_COLUMNS.slice(0, index).reduce((sum, each) => sum + WIDTHS[each], 0) + CELL.x,
  width: Math.floor(SHEET.width * WIDTHS[column] - CELL.x * 2),
  font: column === 'code' ? FONTS.mono : FONTS.body,
  align: column === 'quantity' ? ('right' as const) : ('left' as const),
}));

/** A card measured: its name's room and lines, as the first part and the next write it, and the heights of its parts. */
type MeasuredCard = {
  card: SectionCard;
  swatchWidth: number;
  countsWidth: number;
  nameWidth: number;
  name: { text: string; lines: number };
  continued: { text: string; lines: number };
  header: number;
  rows: number[];
};

/**
 * Draws a card's part: its header and the table's, its rows, and the blank rows or the line saying it goes on.
 * @param measured The card.
 * @param part The rows of it this sheet has.
 * @param top Where it starts.
 * @param locale The language.
 * @returns Its marks, and where it ends.
 */
function cardMarks({ card, swatchWidth, countsWidth, nameWidth, name, continued, header, rows }: MeasuredCard, part: CardPart, top: number, locale: Locale) {
  const { cards: texts, columns, counts } = INVENTORY_SCREEN_TEXTS[locale].sections;
  const headers = { ...columns, ...texts.columns };
  const title = part.continued ? continued : name;
  const middle = top + header / 2;
  const left = SHEET.left + HEADER.padding;
  const marks: PdfMark[] = [
    { x: SHEET.left, y: top, width: SHEET.width, height: header, radius: HEADER.radius, color: ink(card.tint) },
    { x: left, y: middle - SWATCH.size / 2, width: swatchWidth, height: SWATCH.size, radius: SWATCH.radius, color: ink(card.color) },
    text(card.label, { x: left, y: middle - TEXT.swatch.lineHeight / 2, width: swatchWidth, font: FONTS.swatch, bold: true, align: 'center', color: ink(SECTION_TEXT_COLOR), ...TEXT.swatch }),
    text(title.text, { x: left + swatchWidth + HEADER.gap, y: middle - (title.lines * TEXT.name.lineHeight) / 2, width: nameWidth, font: FONTS.bold, ...TEXT.name }),
    text(counts(card.rows.length, card.pieces), {
      x: SHEET.left + SHEET.width - HEADER.padding - countsWidth,
      y: middle - TEXT.body.lineHeight / 2,
      width: countsWidth,
      align: 'right',
    }),
  ];
  let y = top + header;
  for (const { column, x, width, align } of COLUMNS) {
    marks.push(text(headers[column], { x, y: y + CELL.y, width, align, font: FONTS.bold }));
  }
  y += rowHeight(1);
  marks.push(rule(y, PAPER.ink));
  for (let index = part.from; index < part.to; index += 1) {
    for (const { column, x, width, align, font } of COLUMNS) {
      const value = written(cardCell(card.rows[index], column));
      if (value) {
        marks.push(text(value, { x, y: y + CELL.y, width, align, font }));
      }
    }
    y += rows[index];
    marks.push(rule(y, PAPER.rule));
  }
  if (part.continues) {
    marks.push(text(texts.continues, { x: SHEET.left, y: y + HEIGHTS.continues - TEXT.body.lineHeight, width: SHEET.width, align: 'right', font: FONTS.bold }));
    return { marks, bottom: y + HEIGHTS.continues };
  }
  for (let blank = 0; blank < BLANK_ROWS; blank += 1) {
    y += HEIGHTS.blank;
    marks.push(rule(y, PAPER.rule));
  }
  return { marks, bottom: y };
}

/**
 * Turns a CSS color into the number Android draws with.
 * @param color The color, e.g. "hsl(105.1 58% 38%)".
 * @returns The number.
 */
function ink(color: string): number {
  return processColor(color) as number;
}

/**
 * Measures the cards in the PDF's fonts: first the swatches, the counts and the cells, then the names, in the room
 * the other two leave them.
 * @param cards The cards.
 * @param locale The language.
 * @returns The cards, measured.
 */
async function measured(cards: readonly SectionCard[], locale: Locale): Promise<MeasuredCard[]> {
  const { cards: texts, counts } = INVENTORY_SCREEN_TEXTS[locale].sections;
  const cells = cards.flatMap((card) =>
    card.rows.flatMap((row) => COLUMNS.map(({ column, font, width }): MeasuredText => ({ text: written(cardCell(row, column)), font, width, size: TEXT.body.size }))),
  );
  const sizes = await measureTexts([
    ...cards.map((card): MeasuredText => ({ text: card.label, font: FONTS.swatch, bold: true, width: NO_WRAP, size: TEXT.swatch.size })),
    ...cards.map((card): MeasuredText => ({ text: counts(card.rows.length, card.pieces), font: FONTS.body, width: NO_WRAP, size: TEXT.body.size })),
    ...cells,
  ]);
  const rooms = cards.map((_, index) => {
    const swatchWidth = Math.max(SWATCH.size, Math.ceil(sizes[index].width) + SWATCH.padding * 2);
    const countsWidth = Math.ceil(sizes[cards.length + index].width) + 1;
    return { swatchWidth, countsWidth, nameWidth: SHEET.width - swatchWidth - countsWidth - HEADER.padding * 2 - HEADER.gap * 2 };
  });
  const names = cards.map((card) => written(sectionName(card, locale)));
  const nameText = (name: string, index: number): MeasuredText => ({ text: name, font: FONTS.bold, width: rooms[index].nameWidth, size: TEXT.name.size });
  const nameSizes = await measureTexts([...names.map(nameText), ...names.map((name, index) => nameText(texts.continued(name), index))]);
  let cell = cards.length * 2;
  return cards.map((card, index) => {
    const name = { text: names[index], lines: nameSizes[index].lines };
    const continued = { text: texts.continued(names[index]), lines: nameSizes[cards.length + index].lines };
    const rows = card.rows.map(() => {
      const lines = sizes.slice(cell, cell + COLUMNS.length).map((size: TextSize) => size.lines);
      cell += COLUMNS.length;
      return rowHeight(Math.max(...lines));
    });
    // As tall as its continuation's, whose name is the longer one, so every part of a card has the same header.
    return { card, ...rooms[index], name, continued, header: Math.max(SWATCH.size, continued.lines * TEXT.name.lineHeight) + HEADER.padding * 2, rows };
  });
}

/**
 * Works out a row's height: its text, the space over and under it, and its rule.
 * @param lines The lines of its tallest cell.
 * @returns The height.
 */
function rowHeight(lines: number): number {
  return lines * TEXT.body.lineHeight + CELL.y * 2 + HEIGHTS.rule;
}

/**
 * Draws the rule that ends a row.
 * @param bottom Where the row ends.
 * @param color Its color.
 * @returns The rule.
 */
function rule(bottom: number, color: string): PdfMark {
  return { x: SHEET.left, y: bottom - HEIGHTS.rule, width: SHEET.width, height: HEIGHTS.rule, radius: 0, color: ink(color) };
}

/**
 * Lays out the cards' sheets, every text measured on the phone.
 * @param cards The cards, at least one.
 * @param day The day written on each sheet.
 * @param locale The language.
 * @returns What each sheet draws.
 */
export async function sectionSheets(cards: readonly SectionCard[], day: Date, locale: Locale): Promise<PdfMark[][]> {
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections.cards;
  const span = { text: written(cardsSpan(cards, locale)), font: FONTS.body, size: TEXT.body.size, width: SHEET.width - HEADER_END };
  const [{ lines }] = await measureTexts([span]);
  const spanTop = SHEET.top + TEXT.title.lineHeight;
  const headerBottom = spanTop + lines * TEXT.body.lineHeight + GAP / 2 + HEIGHTS.rule;
  const cardsTop = headerBottom + GAP;
  const drawn = await measured(cards, locale);
  const sheets = cardSheets(drawn, {
    sheet: SHEET.bottom - cardsTop,
    tableHeader: rowHeight(1),
    blanks: BLANK_ROWS * HEIGHTS.blank,
    continues: HEIGHTS.continues,
    gap: GAP,
  });
  const end = { x: SHEET.left + SHEET.width - HEADER_END, width: HEADER_END, align: 'right' as const };
  return sheets.map((parts, index) => {
    const marks: PdfMark[] = [
      text(texts.title, { x: SHEET.left, y: SHEET.top, width: SHEET.width - HEADER_END, font: FONTS.bold, ...TEXT.title }),
      text(texts.sheet(index + 1, sheets.length), { ...end, y: SHEET.top, font: FONTS.bold }),
      text(span.text, { x: SHEET.left, y: spanTop, width: span.width }),
      text(formatDate(day, locale), { ...end, y: spanTop }),
      rule(headerBottom, PAPER.rule),
    ];
    let top = cardsTop;
    for (const part of parts) {
      const card = cardMarks(drawn[part.card], part, top, locale);
      marks.push(...card.marks);
      top = card.bottom + GAP;
    }
    return marks;
  });
}

/**
 * Writes a text on a sheet, 12px in near-black ink at the left unless told otherwise.
 * @param value The text.
 * @param place Where it goes, and how it differs.
 * @returns The text's mark.
 */
function text(value: string, place: Pick<PdfText, 'x' | 'y' | 'width'> & Partial<PdfText>): PdfText {
  return { text: value, font: FONTS.body, align: 'left', color: ink(PAPER.ink), ...TEXT.body, ...place };
}

/**
 * Writes a stored text on one line before it wraps, as a web page does with line breaks and repeated spaces.
 * @param value The text.
 * @returns The text with single spaces.
 */
function written(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}
