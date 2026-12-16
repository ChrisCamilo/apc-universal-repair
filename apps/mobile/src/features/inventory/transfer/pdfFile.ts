import { NativeModules } from 'react-native';

// The native side that writes a PDF and hands it to the phone's share sheet (PdfFileModule.kt), with Android's own
// PdfDocument: it measures texts in the app's fonts and draws the boxes and the texts of each A4 page, whose sizes are
// in px at 96 dpi, as the web's print page. The file stays on the phone until the user sends it somewhere.

/** How a text is written: its font's file name, e.g. "Barlow-SemiBold", its size, and the width it wraps at. */
export type TextStyle = { font: string; size: number; width: number; bold?: boolean };
/** A text to measure. */
export type MeasuredText = TextStyle & { text: string };
/** A filled box on a page; `color` as processColor gives it. */
export type PdfBox = { x: number; y: number; width: number; height: number; radius: number; color: number };
/** A text on a page, `y` the top of its first line. */
export type PdfText = MeasuredText & { x: number; y: number; lineHeight: number; align: 'left' | 'right' | 'center'; color: number };
/** What a page draws, in order. */
export type PdfMark = PdfBox | PdfText;
/** How many lines a text takes, and the width of the longest. */
export type TextSize = { lines: number; width: number };

/** The native side (PdfFileModule.kt). */
const { PdfFile } = NativeModules as {
  PdfFile: { measure: (texts: MeasuredText[]) => Promise<TextSize[]>; share: (name: string, pages: PdfMark[][]) => Promise<void> };
};

/**
 * Measures texts as the PDF draws them.
 * @param texts The texts.
 * @returns The size of each, in the same order.
 */
export function measureTexts(texts: MeasuredText[]): Promise<TextSize[]> {
  return PdfFile.measure(texts);
}

/**
 * Writes a PDF and opens the phone's share sheet with it, to print, save or send it.
 * @param name The file's name, e.g. "cartoes-estoque-2026-12-15.pdf".
 * @param pages What each page draws.
 * @returns Resolves once the share sheet opens; rejects when the file couldn't be written.
 */
export function sharePdf(name: string, pages: PdfMark[][]): Promise<void> {
  return PdfFile.share(name, pages);
}
