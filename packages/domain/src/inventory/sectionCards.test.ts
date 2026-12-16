import assert from "node:assert/strict";
import { test } from "node:test";
import { INVENTORY_SCREEN_TEXTS } from "./inventoryTexts.ts";
import type { ItemBrand } from "./items.ts";
import { sectionTint } from "./itemSections.ts";
import { CARD_COLUMNS, cardCell, cardsFileName, cardSheets, cardsSpan, estimatedSheets, sectionCards, stockSections, type CardHeights } from "./sectionCards.ts";
import { testItem } from "./testItems.ts";

/** Round heights: a sheet of 100 takes a header of 10, a table header of 5, rows of 10 and blank rows of 20. */
const HEIGHTS = { sheet: 100, tableHeader: 5, blanks: 20, continues: 5, gap: 5 };

/**
 * Builds a brand for a test item.
 * @param code Its code, which also names it.
 * @param location Its location.
 * @param quantity Its quantity.
 * @param partBrand Its part brand.
 * @returns The brand.
 */
function brand(code: string, location: string | null, quantity = 1, partBrand = "Bosch"): ItemBrand {
  return { id: `00000000-0000-4000-b000-${code.padStart(12, "0")}`, code, location, quantity, partBrand, color: "N/A", unitPriceCents: 1000, photos: [] };
}

/**
 * Gives a card's heights, with rows of 10 under a header of 10.
 * @param rows How many rows it has.
 * @returns Its heights.
 */
function card(rows: number): CardHeights {
  return { header: 10, rows: Array.from({ length: rows }, () => 10) };
}

/**
 * Writes each sheet's parts: the card, its rows, "…" before a continuation, and "→" where it goes on or "+" where it
 * ends with its blank rows.
 * @param cards The cards' heights.
 * @returns E.g. ["0:0-2+ 1:0-1→", "…1:1-4+"].
 */
function sheets(cards: CardHeights[]): string[] {
  return cardSheets(cards, HEIGHTS).map((parts) =>
    parts.map((part) => `${part.continued ? "…" : ""}${part.card}:${part.from}-${part.to}${part.continues ? "→" : "+"}`).join(" "),
  );
}

// Cards of one row take 45 each, and the gap between them 5, so two fit a sheet of 100 to the last pixel and the third
// opens the next one.
test("Shared: as many cards fit on a sheet as its height allows, in order", () => {
  assert.deepEqual(sheets([card(1), card(1), card(1)]), ["0:0-1+ 1:0-1+", "2:0-1+"]);
  assert.deepEqual(sheets([]), []);
});

// A card that doesn't fit under another is split between rows: the first part ends with the continuation line, and the
// next sheet starts with the card going on, its blank rows only at its end, and the next card under it.
test("Shared: a card that doesn't fit is split between rows and goes on to the next sheet", () => {
  assert.deepEqual(sheets([card(2), card(5), card(1)]), ["0:0-2+ 1:0-2→", "…1:2-5+", "2:0-1+"]);
});

// A card longer than a sheet takes as many as it needs, with the blank rows only on the last one.
test("Shared: a card longer than a sheet takes as many as it needs", () => {
  assert.deepEqual(sheets([card(20)]), ["0:0-8→", "…0:8-16→", "…0:16-20+"]);
});

// The blank rows stay with the card's last row: 7 rows fit a sheet without them, so the last row moves with them.
test("Shared: the blank rows move to the next sheet with the card's last row", () => {
  assert.deepEqual(sheets([card(7)]), ["0:0-6→", "…0:6-7+"]);
});

// A part always has a row: with room for a card's headers only, the card starts on the next sheet. A row taller than a
// sheet still takes one, so the cards always go on.
test("Shared: a part of a card always holds a row", () => {
  assert.deepEqual(sheets([card(4), card(3)]), ["0:0-4+", "1:0-3+"]);
  assert.deepEqual(sheets([{ header: 10, rows: [300, 10, 300] }]), ["0:0-1→", "…0:1-2→", "…0:2-3+"]);
});

// Every section chosen is printed whole and in section order, its rows by name, part brand and code whatever the
// stock's order, with its pieces and its tint; the sections not chosen aren't printed.
test("Shared: the cards hold the chosen sections, whole, their rows by name, brand and code", () => {
  const stock = [
    testItem({ name: "Vela", brands: [brand("9", "Seção 02", 3, "NGK"), brand("8", "Seção 02", 2, "Bosch"), brand("7", "Seção 02", 1, "Bosch")] }),
    testItem({ name: "Amortecedor", brands: [brand("5", "Seção 02", 0), brand("4", "Seção 01"), brand("3", null)] }),
  ];
  const chosen = new Set(stockSections(stock).filter(({ name }) => name !== "Seção 01").map(({ key }) => key));
  const cards = sectionCards(stock, chosen, true);
  assert.deepEqual(cards.map(({ name, pieces, rows }) => [name, pieces, rows.map((row) => row.brand.code)]), [
    ["Seção 02", 6, ["5", "7", "8", "9"]],
    [null, 1, ["3"]],
  ]);
  assert.equal(cards[0].tint, sectionTint("Seção 02"));
  assert.equal(cardsSpan(cards, "pt-BR"), "2 seções, de Seção 02 a Sem local");
  assert.equal(cardsSpan(cards.slice(0, 1), "en-US"), "1 section, Seção 02");
});

// A row is written as the screen writes it, its code as typed; a position and a color that don't apply, and a
// description never written, leave their cells empty.
test("Shared: a card's row holds the values of the screen", () => {
  const cells = (item: ReturnType<typeof testItem>) => CARD_COLUMNS.map((column) => cardCell({ item, brand: item.brands[0] }, column));
  const full = testItem({ name: "Pára-choque", position: "Ambos", description: "2004/2010", brands: [{ ...brand("0168", "Seção 06", 2, "DTS"), color: "PRETO" }] });
  assert.deepEqual(cells(full), ["Pára-choque", "D/T", "DTS", "0168", "PRETO", "2004/2010", "2"]);
  assert.deepEqual(cells(testItem({ name: "Vela", position: "N/A", description: null, brands: [brand("BPR6ES", null, 0, "NGK")] })), ["Vela", "", "NGK", "BPR6ES", "", "", "0"]);
});

// With the switch off, the rows with no stock are left out, and a section left with none prints no card.
test("Shared: the rows with no stock can be left out, and a section left empty has no card", () => {
  const stock = [testItem({ brands: [brand("1", "Seção 01", 0), brand("2", "Seção 02", 0), brand("3", "Seção 02", 4)] })];
  const all = new Set(stockSections(stock).map(({ key }) => key));
  assert.deepEqual(sectionCards(stock, all, false).map(({ name, rows }) => [name, rows.length]), [["Seção 02", 1]]);
  assert.equal(sectionCards(stock, all, true).length, 2);
});

// The dialog's count of sheets, with the rows' usual height: a few rows take one sheet; a full one holds 35, so a
// hundred take three.
test("Shared: the sheets are estimated with the rows' usual height", () => {
  const stock = Array.from({ length: 100 }, (_, index) => testItem({ brands: [brand(String(index), "Seção 01")] }));
  const chosen = new Set(stockSections(stock).map(({ key }) => key));
  assert.equal(estimatedSheets([]), 0);
  assert.equal(estimatedSheets(sectionCards(stock.slice(0, 3), chosen, true)), 1);
  assert.equal(estimatedSheets(sectionCards(stock, chosen, true)), 3);
});

// The file is named after the day it is made, in the local time.
test("Shared: the cards' file is named after its day", () => {
  assert.equal(cardsFileName(new Date(2026, 0, 5, 23, 59)), "cartoes-estoque-2026-01-05.pdf");
});

// The dialog's counts and a section left with no card, in Portuguese, one and many.
test("Shared: the cards' dialog counts what is printed", () => {
  const { cards } = INVENTORY_SCREEN_TEXTS["pt-BR"].sections;
  assert.deepEqual([cards.totals(1, 1, 1, 1), cards.totals(2, 5, 12, 3)], ["1 cartão · 1 item · 1 peça · cerca de 1 folha", "2 cartões · 5 itens · 12 peças · cerca de 3 folhas"]);
  assert.deepEqual([1, 2].map(cards.leftOut), ["1 seção fica sem cartão: nenhuma peça dela tem estoque.", "2 seções ficam sem cartão: nenhuma peça delas tem estoque."]);
  assert.deepEqual([cards.sheet(2, 4), cards.continued("Seção 06")], ["Folha 2 de 4", "Seção 06 · continuação"]);
});

// A field to check has a "?" after it on the card, alone when the field is empty, and the item's name on each of its
// brands' rows; the other fields, and a row with nothing to check, are written as before.
test("Shared: a field to check has a question mark on the card", () => {
  const item = testItem({ name: "Vela", brands: [{ ...brand("0168", "Seção 06", 2, "NGK"), check: ["name", "code", "color", "quantity"] }, brand("0169", "Seção 06", 1, "Bosch")] });
  const cells = (index: number) => CARD_COLUMNS.map((column) => cardCell({ item, brand: item.brands[index] }, column));
  assert.deepEqual(cells(0), ["Vela ?", "", "NGK", "0168 ?", "?", "", "2 ?"]);
  assert.deepEqual(cells(1), ["Vela ?", "", "Bosch", "0169", "", "", "1"]);
});
