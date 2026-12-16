import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import type { Item } from "./items.ts";
import { NO_LOCATION_COLOR, sectionColor, sectionTint } from "./itemSections.ts";
import { sectionCards, stockSections } from "./sectionCards.ts";
import { SPREADSHEET_GAP, SPREADSHEET_OUT_OF_STOCK, spreadsheetColor, spreadsheetName, stockSpreadsheet } from "./stockSpreadsheet.ts";
import { testItem, type FlatItem } from "./testItems.ts";

/** A sheet read back: its XML, and each cell's text, number or formula by its place, e.g. "B2". */
type Sheet = { xml: string; cells: Record<string, string> };

/** Three sections: Seção 01 with two rows, one out of stock and one to check; Seção 02 with one; one with no location. */
const STOCK: Item[] = [
  part("Pastilha", "00168", "Seção 01", 4, { position: "D", color: "PRETO", description: "Com sensor" }),
  part("Filtro", "W 712/95", "Seção 01", 0, { check: ["code", "color"] }),
  part("Amortecedor traseiro", "AM-501", "Seção 02", 3, { position: "Ambos" }),
  part("Vela", "BPR6ES", null, 12),
];

/**
 * Makes an item of one brand.
 * @param name Its name.
 * @param code Its code.
 * @param location Its location.
 * @param quantity Its quantity.
 * @param more Its other fields.
 * @returns The item.
 */
function part(name: string, code: string, location: string | null, quantity: number, more: FlatItem = {}): Item {
  return testItem({ name, code, location, quantity, ...more });
}

/**
 * Makes the spreadsheet of some sections and reads its files back.
 * @param stock The stock.
 * @param given The names of the sections chosen, every one by default, the language, and whether the rows with no
 *   stock go.
 * @returns The files by their paths, and the two sheets.
 */
function made(stock: readonly Item[], given: { sections?: (string | null)[]; locale?: "pt-BR" | "en-US"; outOfStock?: boolean } = {}) {
  const keys = stockSections(stock)
    .filter(({ name }) => !given.sections || given.sections.includes(name))
    .map(({ key }) => key);
  const bytes = stockSpreadsheet(sectionCards(stock, new Set(keys), given.outOfStock ?? true), given.locale ?? "pt-BR");
  const files = Object.fromEntries(Object.entries(unzipSync(bytes)).map(([path, file]) => [path, strFromU8(file)]));
  return { files, stock: sheet(files["xl/worksheets/sheet1.xml"]), summary: sheet(files["xl/worksheets/sheet2.xml"]) };
}

/**
 * Reads a sheet's cells.
 * @param xml The sheet's file.
 * @returns The sheet; a formula reads as "=SUM(B2:B3) → 5", with the value it carries.
 */
function sheet(xml: string): Sheet {
  const plain = (text: string) => text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
  const cells = [...xml.matchAll(/<c r="([A-Z]+\d+)" s="\d+"(?: t="inlineStr")?>(.*?)<\/c>/g)].map(([, at, inside]) => {
    const text = /<t [^>]*>(.*)<\/t>/.exec(inside)?.[1];
    const formula = /<f>(.*)<\/f>/.exec(inside)?.[1];
    const value = /<v>(.*)<\/v>/.exec(inside)?.[1];
    return [at, plain(text ?? (formula ? `=${formula} → ${value}` : value!))];
  });
  return { xml, cells: Object.fromEntries(cells) };
}

/**
 * Finds a cell's look in the styles' file.
 * @param files The .xlsx's files.
 * @param xml The sheet.
 * @param at The cell, e.g. "A2".
 * @returns Its fill's color, the color of the bar at its left, and its number format.
 */
function look(files: Record<string, string>, xml: string, at: string) {
  const styles = files["xl/styles.xml"];
  const each = (list: string, entry: string) => [...new RegExp(`<${list} .*?</${list}>`).exec(styles)![0].matchAll(new RegExp(`<${entry}[ >].*?</${entry}>`, "g"))].map(([one]) => one);
  const xf = each("cellXfs", "xf")[Number(new RegExp(`<c r="${at}" s="(\\d+)"`).exec(xml)![1])];
  const place = (name: string) => Number(new RegExp(`${name}="(\\d+)"`).exec(xf)![1]);
  return {
    fill: /fgColor rgb="(\w+)"/.exec(each("fills", "fill")[place("fillId")])?.[1],
    bar: /<left style="thick"><color rgb="(\w+)"/.exec(each("borders", "border")[place("borderId")])?.[1],
    format: place("numFmtId"),
  };
}

// The "Estoque" sheet has the columns in order and a row per brand, the sections in section order and their rows as the
// cards print them, with four blank rows between two sections. A code keeps its zeros, a value that doesn't apply is
// left out, and the fields to check are named.
test("Shared: the spreadsheet lists the sections' rows with four blank rows between them", () => {
  const { cells } = made(STOCK).stock;
  const row = (number: number) => [..."ABCDEFGHI"].map((column) => cells[`${column}${number}`] ?? "");
  assert.deepEqual(row(1), ["Seção", "Nome", "Posição", "Marca", "Descrição", "Código", "Cor", "Qtd", "Conferir"]);
  assert.deepEqual(row(2), ["Seção 01", "Filtro", "", "Bosch", "", "W 712/95", "", "0", "código, cor"]);
  assert.deepEqual(row(3), ["Seção 01", "Pastilha", "D", "Bosch", "Com sensor", "00168", "PRETO", "4", ""]);
  assert.deepEqual([4, 5, 6, 7].map((blank) => row(blank).join("")), Array.from({ length: SPREADSHEET_GAP }, () => ""));
  assert.deepEqual(row(8), ["Seção 02", "Amortecedor traseiro", "D/T", "Bosch", "", "AM-501", "", "3", ""]);
  assert.equal(cells.A13, "Sem local");
});

// Only the sections chosen go in, on both sheets, and the rows with no stock stay out when asked, with a section left
// with none.
test("Shared: the spreadsheet holds only the sections chosen", () => {
  const chosen = made(STOCK, { sections: ["Seção 02", null] });
  assert.deepEqual([chosen.stock.cells.A2, chosen.stock.cells.A7, chosen.stock.cells.A8], ["Seção 02", "Sem local", "Total"]);
  assert.deepEqual([chosen.summary.cells.A2, chosen.summary.cells.A3, chosen.summary.cells.A4], ["Seção 02", "Sem local", "Total"]);
  const inStock = made([...STOCK, part("Mola", "M-1", "Seção 03", 0)], { outOfStock: false });
  assert.equal(inStock.stock.cells.B2, "Pastilha");
  assert.equal(Object.values(inStock.stock.cells).includes("Filtro"), false);
  assert.equal(Object.values(inStock.summary.cells).includes("Seção 03"), false);
});

// The header is frozen and filtered down to the last row, and the total, under it, adds only the rows the filter shows,
// the blank rows between sections included, for the parts written there by hand.
test("Shared: the stock sheet is filtered, and its total follows the filter", () => {
  const { files, stock } = made(STOCK);
  assert.match(stock.xml, /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/);
  assert.match(stock.xml, /<autoFilter ref="A1:I13"\/>/);
  assert.match(files["xl/workbook.xml"], /hidden="1">Estoque!\$A\$1:\$I\$13</);
  assert.equal(stock.cells.A14, "Total");
  assert.equal(stock.cells.H14, "=SUBTOTAL(9,H2:H13) → 19");
});

// The "Resumo" sheet counts each section's items and pieces from the stock sheet, and adds them up.
test("Shared: the summary counts each section's items and pieces with formulas", () => {
  const { cells } = made(STOCK).summary;
  assert.deepEqual([cells.A1, cells.B1, cells.C1], ["Seção", "Itens", "Peças"]);
  assert.equal(cells.B2, '=COUNTIF(Estoque!$A$2:$A$13,"=Seção 01") → 2');
  assert.equal(cells.C2, '=SUMIF(Estoque!$A$2:$A$13,"=Seção 01",Estoque!$H$2:$H$13) → 4');
  assert.deepEqual([cells.A5, cells.B5, cells.C5], ["Total", "=SUM(B2:B4) → 4", "=SUM(C2:C4) → 19"]);
});

// A section named with wildcards or quotes is matched as it is written, and one of digits alone as a text: Excel would
// otherwise count "06" and "6" together.
test("Shared: the summary tells apart sections with awkward names", () => {
  const { cells } = made([part("A", "1", "06", 1), part("B", "2", "6", 10), part("C", "3", 'Box "7"*', 2)]).summary;
  const names = "Estoque!$A$2:$A$12";
  assert.equal(cells.B2, `=COUNTIF(${names},"=06*")-COUNTIF(${names},"=06?*") → 1`);
  assert.equal(cells.C3, `=SUMIF(${names},"=6*",Estoque!$H$2:$H$12)-SUMIF(${names},"=6?*",Estoque!$H$2:$H$12) → 10`);
  assert.equal(cells.B4, `=COUNTIF(${names},"=Box ""7""~*") → 1`);
});

// A section's name and quantities have the light tint of its color and the color as a bar, the quantity on every row,
// and a row with no stock is tinted by its quantity, the section's cells left in their color.
test("Shared: the sections have their colors and the rows out of stock a tint", () => {
  const { files, stock, summary } = made(STOCK);
  for (const [at, name] of [["2", "Seção 01"], ["3", "Seção 01"], ["8", "Seção 02"], ["13", null]] as const) {
    const colors = { fill: spreadsheetColor(sectionTint(name)), bar: spreadsheetColor(sectionColor(name)) };
    assert.deepEqual(look(files, stock.xml, `A${at}`), { ...colors, format: 49 });
    assert.deepEqual(look(files, stock.xml, `H${at}`), { ...colors, format: 0 });
  }
  assert.equal(look(files, summary.xml, "A3").fill, spreadsheetColor(sectionTint("Seção 02")));
  assert.match(stock.xml, /<conditionalFormatting sqref="B2:G13 I2:I13"><cfRule [^>]*><formula>AND\(ISNUMBER\(\$H2\),\$H2=0\)<\/formula>/);
  assert.match(files["xl/styles.xml"], new RegExp(`<dxf>.*<bgColor rgb="${SPREADSHEET_OUT_OF_STOCK}"/>`));
});

// The screen's colors are written in hex: the section's hue, worked out by hand, and the gray of no location.
test("Shared: a section's color is written as a spreadsheet takes it", () => {
  assert.equal(spreadsheetColor("hsl(0 100% 50%)"), "FFFF0000");
  assert.equal(spreadsheetColor("hsl(120 58% 38%)"), "FF299929");
  assert.equal(spreadsheetColor("hsl(0 0% 93%)"), "FFEDEDED");
  assert.equal(spreadsheetColor(NO_LOCATION_COLOR), "FF6B7280");
});

// The name's column is wider than the longest name, however long, up to what Excel takes; the code's and the section's
// take texts in the blank rows too, so what is typed there keeps its zeros.
test("Shared: the name column is as wide as the longest name", () => {
  const widths = (stock: Item[]) => [...made(stock).stock.xml.matchAll(/<col [^>]*width="(\d+)"[^>]*>/g)].map(([col, width]) => ({ width: Number(width), text: col.includes('style="3"') }));
  const long = "AMORTECEDOR TRASEIRO LADO ESQUERDO COM KIT COMPLETO DE BATENTE E COIFA";
  assert.ok(widths([part(long, "1", "A", 1)])[1].width > long.length);
  assert.equal(widths([part("X".repeat(400), "1", "A", 1)])[1].width, 255);
  assert.deepEqual(widths(STOCK).map(({ text }) => text), [true, false, false, false, false, true, false, false, false]);
});

// A text that looks like a formula or like XML stays a text, and one with a control character still opens.
test("Shared: the spreadsheet keeps any text as it is", () => {
  const { stock } = made([part("<b> & \u0007cia", "=1+1", "Seção 01", 1)]);
  assert.equal(stock.cells.B2, "<b> & cia");
  assert.equal(stock.cells.F2, "=1+1");
  assert.match(stock.xml, /<c r="F2" s="3" t="inlineStr">/);
});

// In English, the sheets, the headers and the section with no location read in English; the file's name doesn't change.
test("Shared: the spreadsheet follows the language, and is named after the day", () => {
  const { files, stock, summary } = made(STOCK, { locale: "en-US" });
  assert.match(files["xl/workbook.xml"], /<sheet name="Inventory" .*<sheet name="Summary" /);
  assert.deepEqual([stock.cells.A1, stock.cells.H1, stock.cells.I2, stock.cells.A13], ["Section", "Qty", "code, color", "No location"]);
  assert.equal(summary.cells.B4, '=COUNTIF(Inventory!$A$2:$A$13,"=No location") → 1');
  assert.equal(spreadsheetName(new Date(2026, 11, 6)), "estoque-2026-12-06.xlsx");
});
