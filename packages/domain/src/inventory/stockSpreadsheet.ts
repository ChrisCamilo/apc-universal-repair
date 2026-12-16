import { strToU8, zipSync } from "fflate";
import { catalog, type Locale } from "../platform/locale/locale.ts";
import { checkNames, rowChecks } from "./itemChecks.ts";
import { csvExportName } from "./itemCsv.ts";
import { sectionName, type SectionRow } from "./itemSections.ts";
import { rowValue, type SectionCard } from "./sectionCards.ts";

// The stock as an Excel spreadsheet (.xlsx), shared by web and mobile: the sections chosen, whole, with the rows and
// the order of the printed cards (see sectionCards). An .xlsx is a zip of XML files, written here and zipped with
// fflate, so it is made in the browser and on the phone alike, with no server. The "Estoque" sheet has a row per brand,
// its header frozen and filtered, four blank rows between sections to write new parts in, and under them the total of
// the pieces, which follows the filter; the "Resumo" sheet counts each section's items and pieces with formulas over
// the first, so a row written by hand counts in both. A section's cells have the light tint of its color, with the
// color itself as a bar beside them, as text this small doesn't read on the color. A row's tint for no stock is a
// conditional format, so it follows the quantity as it changes. The formulas carry their values, for the apps that show
// a file without working them out, and are worked out again as the file opens.

/** How many rows are left blank between two sections, to write in by hand. */
export const SPREADSHEET_GAP = 4;
/** The columns of the "Estoque" sheet, in order. */
export const SPREADSHEET_COLUMNS = ["section", "name", "position", "partBrand", "description", "code", "color", "quantity", "check"] as const;
/** The fill of a row with no stock: the day mode's danger over white, as strong as the Inventory tints a row. */
export const SPREADSHEET_OUT_OF_STOCK = "FFF0DEDF";

/** The sheets' names, their headers and their totals. */
export const SPREADSHEET_TEXTS = catalog(
  {
    columns: {
      section: "Seção",
      name: "Nome",
      position: "Posição",
      partBrand: "Marca",
      description: "Descrição",
      code: "Código",
      color: "Cor",
      quantity: "Qtd",
      check: "Conferir",
    },
    items: "Itens",
    pieces: "Peças",
    stock: "Estoque",
    summary: "Resumo",
    total: "Total",
  },
  {
    columns: {
      section: "Section",
      name: "Name",
      position: "Position",
      partBrand: "Brand",
      description: "Description",
      code: "Code",
      color: "Color",
      quantity: "Qty",
      check: "Check",
    },
    items: "Items",
    pieces: "Pieces",
    stock: "Inventory",
    summary: "Summary",
    total: "Total",
  },
);

/** A column of the "Estoque" sheet. */
export type SpreadsheetColumn = (typeof SPREADSHEET_COLUMNS)[number];
/** A cell: a text, a number, or a formula with its value. */
type CellValue = string | number | { formula: string; value: number };

/** The XML every file of an .xlsx starts with. */
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
/** The namespace of the spreadsheet's XML, and of the ids that tie its files together. */
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
/** The widest column Excel takes, in characters. */
const MAX_WIDTH = 255;
/** How wide a letter is next to the digit Excel measures a column by, capitals included, and the filter button's room. */
const LETTER_WIDTH = 1.2;
const BUTTON_WIDTH = 4;
/** The styles of the cells that have no section, by their place in the styles' file; a section's two come after them. */
const STYLES = { plain: 0, header: 1, total: 2, text: 3 };

/**
 * Writes a cell.
 * @param column Its column, from 0.
 * @param row Its row, from 1.
 * @param value What it holds; an empty text still has its style.
 * @param style Its style's place in the styles' file.
 * @returns Its XML; a text is always a text, so one that starts with "=" is never a formula.
 */
function cell(column: number, row: number, value: CellValue, style: number): string {
  const at = `<c r="${columnLetter(column)}${row}" s="${style}"`;
  if (typeof value === "number") {
    return `${at}><v>${value}</v></c>`;
  }
  if (typeof value === "object") {
    return `${at}><f>${escapeXml(value.formula)}</f><v>${value.value}</v></c>`;
  }
  return value === "" ? `${at}/>` : `${at} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

/**
 * Names a column as a spreadsheet does.
 * @param column The column, from 0, one of the first 26.
 * @returns Its letter, e.g. "H" for 7.
 */
function columnLetter(column: number): string {
  return String.fromCharCode(65 + column);
}

/**
 * Writes the widths of a sheet's columns, each as wide as its longest text.
 * @param columns Each column's texts, its header included.
 * @param textColumns The columns whose cells are texts even while blank, so a section or a code typed in one keeps its zeros.
 * @returns The sheet's <cols>.
 */
function columnWidths(columns: string[][], textColumns: readonly number[] = []): string {
  const widths = columns.map((texts, index) => {
    const longest = texts.reduce((most, text) => Math.max(most, text.length), 0);
    const width = Math.min(MAX_WIDTH, Math.ceil(longest * LETTER_WIDTH) + BUTTON_WIDTH);
    return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"${textColumns.includes(index) ? ` style="${STYLES.text}"` : ""}/>`;
  });
  return `<cols>${widths.join("")}</cols>`;
}

/**
 * Writes a text inside XML, without the control characters XML can't hold.
 * @param text The text.
 * @returns The text escaped.
 */
function escapeXml(text: string): string {
  return text
    .replace(/[^\P{Cc}\t\n\r]/gu, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Writes a formula that counts or adds up the rows of a section, whose name is matched whole, its wildcards taken as
 * they are. Excel reads a name of digits alone as a number, so "06" would also take the rows of "6"; a wildcard makes it
 * a text: the names that start with it, less those that go on.
 * @param formula COUNTIF or SUMIF.
 * @param names The range of the sections' names.
 * @param name The section's name.
 * @param added The range SUMIF adds up.
 * @returns E.g. 'COUNTIF(Estoque!$A$2:$A$9,"=Seção 06")'.
 */
function sectionFormula(formula: "COUNTIF" | "SUMIF", names: string, name: string, added?: string): string {
  const text = name.replace(/[~*?]/g, "~$&").replaceAll('"', '""');
  /** The formula for the names a pattern matches. */
  const matching = (pattern: string) => `${formula}(${names},"=${pattern}"${added ? `,${added}` : ""})`;
  return /\p{L}/u.test(name) ? matching(text) : `${matching(`${text}*`)}-${matching(`${text}?*`)}`;
}

/**
 * Writes a section's color as a spreadsheet does.
 * @param color A CSS color from sectionColor or sectionTint: "#6B7280" or "hsl(105.1 58% 38%)".
 * @returns The color in ARGB, e.g. "FF49992A".
 */
export function spreadsheetColor(color: string): string {
  if (color.startsWith("#")) {
    return `FF${color.slice(1).toUpperCase()}`;
  }
  const [hue, saturation, lightness] = color.match(/[\d.]+/g)!.map(Number);
  const light = lightness / 100;
  const strength = (saturation / 100) * Math.min(light, 1 - light);
  /** One of the color's channels, from its place on the color wheel. */
  const channel = (offset: number) => {
    const place = (offset + hue / 30) % 12;
    const value = light - strength * Math.max(-1, Math.min(place - 3, 9 - place, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `FF${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

/**
 * Names the spreadsheet after the day it is made, as the CSV export is.
 * @param day The day.
 * @returns E.g. "estoque-2026-12-16.xlsx", in local time.
 */
export function spreadsheetName(day: Date): string {
  return csvExportName(day).replace(/csv$/, "xlsx");
}

/**
 * Writes what a row holds in a column.
 * @param row The row.
 * @param column The column.
 * @param section The row's section's name.
 * @param locale The language.
 * @returns The text, or the quantity as a number, to add up.
 */
function spreadsheetValue(row: SectionRow, column: SpreadsheetColumn, section: string, locale: Locale): string | number {
  switch (column) {
    case "section":
      return section;
    case "quantity":
      return row.brand.quantity;
    case "check":
      return checkNames(rowChecks(row), locale);
    default:
      return rowValue(row, column);
  }
}

/**
 * Makes the spreadsheet of the sections chosen.
 * @param cards The sections and their rows, as sectionCards gives them, at least one.
 * @param locale The language of the sheets' names and headers.
 * @returns The .xlsx file's bytes.
 */
export function stockSpreadsheet(cards: readonly SectionCard[], locale: Locale): Uint8Array<ArrayBuffer> {
  const texts = SPREADSHEET_TEXTS[locale];
  const quantity = SPREADSHEET_COLUMNS.indexOf("quantity");
  const code = SPREADSHEET_COLUMNS.indexOf("code");
  const sections = cards.map((card, index) => ({ ...card, title: sectionName(card, locale), nameStyle: 4 + index * 2, quantityStyle: 5 + index * 2 }));
  const pieces = cards.reduce((sum, card) => sum + card.pieces, 0);
  const headers = SPREADSHEET_COLUMNS.map((column) => texts.columns[column]);

  const rows: string[] = [sheetRow(1, headers, () => STYLES.header)];
  const written: string[][] = headers.map((header) => [header]);
  let last = 1;
  sections.forEach(({ title, rows: held, nameStyle, quantityStyle }, index) => {
    last += index > 0 ? SPREADSHEET_GAP : 0;
    for (const row of held) {
      last += 1;
      const values = SPREADSHEET_COLUMNS.map((column) => spreadsheetValue(row, column, title, locale));
      values.forEach((value, column) => written[column].push(String(value)));
      rows.push(sheetRow(last, values, (column) => (column === 0 ? nameStyle : column === quantity ? quantityStyle : column === code ? STYLES.text : STYLES.plain)));
    }
  });
  const pieceColumn = columnLetter(quantity);
  const quantities = `${pieceColumn}2:${pieceColumn}${last}`;
  const totals = SPREADSHEET_COLUMNS.map((_, column) =>
    column === 0 ? texts.total : column === quantity ? { formula: `SUBTOTAL(9,${quantities})`, value: pieces } : "",
  );
  rows.push(sheetRow(last + 1, totals, () => STYLES.total));

  const end = columnLetter(SPREADSHEET_COLUMNS.length - 1);
  // Every column but the section's and the quantity's, which keep the section's color.
  const tinted = `B2:${columnLetter(quantity - 1)}${last} ${columnLetter(quantity + 1)}2:${end}${last}`;
  const stock = sheet(
    columnWidths(written, [0, code]),
    rows,
    `<autoFilter ref="A1:${end}${last}"/>` +
      `<conditionalFormatting sqref="${tinted}"><cfRule type="expression" dxfId="0" priority="1"><formula>AND(ISNUMBER($${pieceColumn}2),$${pieceColumn}2=0)</formula></cfRule></conditionalFormatting>` +
      `<ignoredErrors><ignoredError sqref="A2:${end}${last}" numberStoredAsText="1"/></ignoredErrors>`,
  );

  const names = `${texts.stock}!$A$2:$A$${last}`;
  const counted = `${texts.stock}!$${pieceColumn}$2:$${pieceColumn}$${last}`;
  const items = cards.reduce((sum, card) => sum + card.rows.length, 0);
  const summary = sheet(
    columnWidths([
      [texts.columns.section, ...sections.map(({ title }) => title)],
      [texts.items, String(items)],
      [texts.pieces, String(pieces)],
    ]),
    [
      sheetRow(1, [texts.columns.section, texts.items, texts.pieces], () => STYLES.header),
      ...sections.map(({ title, rows: held, pieces: sum, nameStyle }, index) =>
        sheetRow(
          index + 2,
          [
            title,
            { formula: sectionFormula("COUNTIF", names, title), value: held.length },
            { formula: sectionFormula("SUMIF", names, title, counted), value: sum },
          ],
          (column) => (column === 0 ? nameStyle : STYLES.plain),
        ),
      ),
      sheetRow(
        sections.length + 2,
        [
          texts.total,
          { formula: `SUM(B2:B${sections.length + 1})`, value: items },
          { formula: `SUM(C2:C${sections.length + 1})`, value: pieces },
        ],
        () => STYLES.total,
      ),
    ],
    "",
  );

  return zipSync({
    "[Content_Types].xml": strToU8(contentTypes()),
    "_rels/.rels": strToU8(relations([["officeDocument", "xl/workbook.xml"]])),
    "xl/workbook.xml": strToU8(workbook([texts.stock, texts.summary], `${texts.stock}!$A$1:$${end}$${last}`)),
    "xl/_rels/workbook.xml.rels": strToU8(
      relations([
        ["worksheet", "worksheets/sheet1.xml"],
        ["worksheet", "worksheets/sheet2.xml"],
        ["styles", "styles.xml"],
      ]),
    ),
    "xl/styles.xml": strToU8(styles(cards)),
    "xl/worksheets/sheet1.xml": strToU8(stock),
    "xl/worksheets/sheet2.xml": strToU8(summary),
  });
}

/**
 * Writes the kinds of the files the .xlsx holds.
 * @returns [Content_Types].xml.
 */
function contentTypes(): string {
  const kind = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const parts = [
    ["workbook", "sheet.main"],
    ["worksheets/sheet1", "worksheet"],
    ["worksheets/sheet2", "worksheet"],
    ["styles", "styles"],
  ];
  return (
    `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    `${parts.map(([path, type]) => `<Override PartName="/xl/${path}.xml" ContentType="${kind}.${type}+xml"/>`).join("")}</Types>`
  );
}

/**
 * Writes which files one of the .xlsx's files points to, with the ids rId1, rId2… in order.
 * @param targets Each file's kind and path.
 * @returns The .rels file.
 */
function relations(targets: [string, string][]): string {
  const entries = targets.map(([kind, path], index) => `<Relationship Id="rId${index + 1}" Type="${RELATIONS}/${kind}" Target="${path}"/>`);
  return `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${entries.join("")}</Relationships>`;
}

/**
 * Writes a sheet with its header row frozen.
 * @param widths Its <cols>.
 * @param rows Its rows.
 * @param after What comes after the rows, in the order the format asks: filter, conditional formats, ignored errors.
 * @returns The sheet's file.
 */
function sheet(widths: string, rows: string[], after: string): string {
  return (
    `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>` +
    `<selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>${widths}<sheetData>${rows.join("")}</sheetData>${after}</worksheet>`
  );
}

/**
 * Writes a row of a sheet.
 * @param row Its number, from 1.
 * @param values Its cells, from the first column on.
 * @param style Gives each column's style.
 * @returns The row's XML.
 */
function sheetRow(row: number, values: readonly CellValue[], style: (column: number) => number): string {
  return `<row r="${row}">${values.map((value, column) => cell(column, row, value, style(column))).join("")}</row>`;
}

/**
 * Writes the cells' styles: plain, the header, the totals, a text, then each section's name and quantity, on its tint
 * with its color as a bar at the left; and the fill of a row with no stock.
 * @param cards The sections.
 * @returns The styles' file.
 */
function styles(cards: readonly SectionCard[]): string {
  /** A cell's look, by the places of its font, fill and border, its number format, and what sets its text in. */
  const look = (font: number, fill: number, border: number, format = 0, inside = "") =>
    `<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${inside}</xf>`;
  /** A solid fill. */
  const fill = (color: string) => `<fill><patternFill patternType="solid"><fgColor rgb="${color}"/><bgColor indexed="64"/></patternFill></fill>`;
  /** A border with one side drawn; the format asks for every side, in order. */
  const border = (side: string, line: string, color: string) =>
    `<border>${["left", "right", "top", "bottom", "diagonal"]
      .map((each) => (each === side ? `<${each} style="${line}"><color rgb="${color}"/></${each}>` : `<${each}/>`))
      .join("")}</border>`;
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', fill("FFE5E7EB"), ...cards.map(({ tint }) => fill(spreadsheetColor(tint)))];
  const borders = [border("", "", ""), border("bottom", "thin", "FF374151"), border("top", "thin", "FF374151"), ...cards.map(({ color }) => border("left", "thick", spreadsheetColor(color)))];
  const looks = [look(0, 0, 0), look(1, 2, 1), look(1, 0, 2), look(0, 0, 0, 49), ...cards.flatMap((_, index) => [look(1, 3 + index, 3 + index, 49, '<alignment horizontal="left" indent="1"/>'), look(0, 3 + index, 3 + index)])];
  return (
    `${XML}<styleSheet xmlns="${MAIN}">` +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts>' +
    `<fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders>` +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    `<cellXfs count="${looks.length}">${looks.join("")}</cellXfs>` +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    `<dxfs count="1"><dxf><fill><patternFill patternType="solid"><fgColor rgb="${SPREADSHEET_OUT_OF_STOCK}"/><bgColor rgb="${SPREADSHEET_OUT_OF_STOCK}"/></patternFill></fill></dxf></dxfs></styleSheet>`
  );
}

/**
 * Writes the workbook: its sheets, the range the first one's filter covers, and the formulas worked out as it opens.
 * @param names The sheets' names, in order.
 * @param filtered The range the filter covers, with its sheet.
 * @returns The workbook's file.
 */
function workbook(names: string[], filtered: string): string {
  const sheets = names.map((name, index) => `<sheet name="${name}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`);
  return (
    `${XML}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><sheets>${sheets.join("")}</sheets>` +
    `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${filtered}</definedName></definedNames><calcPr fullCalcOnLoad="1"/></workbook>`
  );
}
