/**
 * @format
 */

import { processColor } from 'react-native';
import { sectionColor, sectionTint } from '@apc/domain/item-sections';
import type { Locale } from '@apc/domain/locale';
import { sectionCards, stockSections } from '@apc/domain/section-cards';
import { testItem } from '@apc/domain/test-items';
import type { PdfBox, PdfMark, PdfText } from './pdfFile';
import { sectionSheets } from './sectionSheets';

/** What a test sets of an item. */
type Fields = Parameters<typeof testItem>[0];

/** A4's size in px at 96 dpi, and the margins the cards keep. */
const PAPER = { width: 793, height: 1122, margin: 40 };
/** The day the sheets are made. */
const DAY = new Date(2026, 11, 15);
/** A name that takes three lines of its column. */
const LONG_NAME = 'Pastilha de freio dianeira cerâmica com sensor de desgaste';

/**
 * Makes an item of one brand, with nothing but what the test sets.
 * @param id A number for its id and its name.
 * @param location Its section.
 * @param fields What else matters for the test.
 * @returns The item.
 */
function part(id: number, location: string | null, fields: Fields = {}) {
  return testItem({ id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`, name: `Peça ${String(id).padStart(3, '0')}`, location, quantity: 1, ...fields });
}

/**
 * Lays every section of a stock out on sheets.
 * @param stock The items.
 * @param locale The language.
 * @returns What each sheet draws.
 */
function sheetsOf(stock: ReturnType<typeof part>[], locale: Locale = 'pt-BR'): Promise<PdfMark[][]> {
  return sectionSheets(sectionCards(stock, new Set(stockSections(stock).map(({ key }) => key)), true), DAY, locale);
}

/**
 * Picks a sheet's texts.
 * @param sheet What it draws.
 * @returns The texts, in order.
 */
function texts(sheet: PdfMark[]): PdfText[] {
  return sheet.filter((mark): mark is PdfText => 'text' in mark);
}

/**
 * Picks a sheet's boxes.
 * @param sheet What it draws.
 * @returns The boxes, in order.
 */
function boxes(sheet: PdfMark[]): PdfBox[] {
  return sheet.filter((mark): mark is PdfBox => !('text' in mark));
}

// A sheet has the title, its number, the sections and the date, and each section's card its swatch, its name, its
// counts, the table's header and its rows with the values of the screen; a position and a color that don't apply are
// left empty. The swatch and the name's band have the section's colors, and two blank rows end each card.
test("Mobile: a PDF sheet holds each section's card, its rows and two blank ones", async () => {
  const [sheet, ...others] = await sheetsOf([
    part(1, 'Seção 06', { name: 'Pára-choque', code: '0168', partBrand: 'DTS', color: 'PRETO', position: 'Ambos', description: '2004/2010', quantity: 2 }),
    part(2, null, { name: 'Vela', code: 'BPR6ES', partBrand: 'NGK', color: 'N/A', position: 'N/A', description: null, quantity: 0 }),
  ]);
  expect(others).toEqual([]);
  const columns = ['Nome', 'Pos.', 'Marca', 'Código', 'Cor', 'Descrição', 'Qtd'];
  expect(texts(sheet).map(({ text }) => text)).toEqual([
    ...['Estoque por seção', 'Folha 1 de 1', '2 seções, de Seção 06 a Sem local', '15 de dez. de 2026'],
    ...['06', 'Seção 06', '1 item · 2 peças', ...columns, 'Pára-choque', 'D/T', 'DTS', '0168', 'PRETO', '2004/2010', '2'],
    ...['—', 'Sem local', '1 item · 0 peças', ...columns, 'Vela', 'NGK', 'BPR6ES', '0'],
  ]);
  expect(boxes(sheet).filter(({ height }) => height > 1).map(({ color }) => color)).toEqual(
    ['Seção 06', null].flatMap((name) => [processColor(sectionTint(name)), processColor(sectionColor(name))]),
  );
  // Under the first card's only row: the table header's rule, the row's, and one for each blank row, taller than a row.
  const rules = boxes(sheet).filter(({ height }) => height === 1).slice(1, 5).map(({ y }) => y);
  expect(rules.slice(1).map((y, index) => y - rules[index])).toEqual([25, 32, 32]);
});

// A section longer than a sheet goes on to the next, between rows: the first part says it continues, the next is titled
// as its continuation, and every row is printed once.
test('Mobile: a long section goes on to the next PDF sheet as its continuation', async () => {
  const sheets = await sheetsOf(Array.from({ length: 50 }, (_, index) => part(index + 1, 'Seção 01')));
  expect(sheets).toHaveLength(2);
  const [first, second] = sheets.map((sheet) => texts(sheet).map(({ text }) => text));
  expect(first.at(-1)).toBe('Continua na próxima folha →');
  expect([first[5], second[5]]).toEqual(['Seção 01', 'Seção 01 · continuação']);
  expect([first[1], second[1]]).toEqual(['Folha 1 de 2', 'Folha 2 de 2']);
  expect(second).not.toContain('Continua na próxima folha →');
  expect([...first, ...second].filter((text) => text.startsWith('Peça '))).toEqual(Array.from({ length: 50 }, (_, index) => `Peça ${String(index + 1).padStart(3, '0')}`));
});

// Long names wrap, whole, and make their rows taller, so fewer fit: everything each sheet draws stays inside its
// margins, every text at 12px or more.
test('Mobile: names that wrap are measured, so nothing leaves a PDF sheet', async () => {
  const stock = Array.from({ length: 60 }, (_, index) =>
    part(index + 1, `Seção ${String((index % 3) + 1).padStart(2, '0')}`, index % 2 ? { name: LONG_NAME, code: 'X'.repeat(40) } : {}),
  );
  const sheets = await sheetsOf(stock);
  expect(sheets.length).toBeGreaterThan(2);
  for (const sheet of sheets) {
    for (const mark of sheet) {
      const bottom = 'text' in mark ? mark.y + mark.lineHeight * Math.ceil((mark.text.length * mark.size) / 2 / mark.width) : mark.y + mark.height;
      expect(mark.x).toBeGreaterThanOrEqual(PAPER.margin);
      expect(mark.x + mark.width).toBeLessThanOrEqual(PAPER.width - PAPER.margin);
      expect(bottom).toBeLessThanOrEqual(PAPER.height - PAPER.margin);
      expect('text' in mark ? mark.size : 12).toBeGreaterThanOrEqual(12);
    }
  }
});

// The sheets in English, with the section with no location by its name there, while what was typed stays as typed.
test('Mobile: the PDF is written in English', async () => {
  const [sheet] = await sheetsOf([part(1, null, { name: 'Vela de\nignição  ' })], 'en-US');
  const written = texts(sheet).map(({ text }) => text);
  expect(written.slice(0, 4)).toEqual(['Inventory by section', 'Sheet 1 of 1', '1 section, No location', 'Dec 15, 2026']);
  expect(written.slice(7, 15)).toEqual(['Name', 'Pos.', 'Brand', 'Code', 'Color', 'Description', 'Qty', 'Vela de ignição']);
});
