import { writeFile } from "node:fs/promises";
import path from "node:path";
import { app, BrowserWindow, dialog, type WebContents } from "electron";

// Saves the page as a PDF, for the Inventory's sections printed as cards: the page lays them out on A4 sheets that only
// printing shows, and asks with the file's name; the user picks where, and the PDF is written there with no print
// dialog. The sheet's size and margins are the page's own (@page), and the colors are printed.

/** The channel the page asks to be saved on (also written in preload.cts, which can't import this file). */
export const SAVE_PDF_CHANNEL = "apc:save-pdf";

/** How saving ended. */
export type SavedPdf = "canceled" | "failed" | "saved";

/**
 * Tells whether a name the page gave is one for a PDF, with no folder in it.
 * @param name What the page gave.
 * @returns True for a plain file name such as "cartoes-estoque-2026-12-15.pdf".
 */
export function isPdfName(name: unknown): name is string {
  return typeof name === "string" && /^[a-z0-9-]{1,80}\.pdf$/.test(name);
}

/**
 * Asks where to save the page's PDF, in Documents at first, and writes it there.
 * @param page The page to save.
 * @param name The file's name.
 * @returns How it ended; a failure is logged.
 */
export async function savePdf(page: WebContents, name: string): Promise<SavedPdf> {
  const options = { defaultPath: path.join(app.getPath("documents"), name), filters: [{ name: "PDF", extensions: ["pdf"] }] };
  const window = BrowserWindow.fromWebContents(page);
  const { canceled, filePath } = await (window ? dialog.showSaveDialog(window, options) : dialog.showSaveDialog(options));
  if (canceled || !filePath) {
    return "canceled";
  }
  try {
    await writeFile(filePath, await page.printToPDF({ preferCSSPageSize: true, printBackground: true }));
    return "saved";
  } catch (error) {
    console.error(`The PDF couldn't be saved at ${filePath}:`, error);
    return "failed";
  }
}
