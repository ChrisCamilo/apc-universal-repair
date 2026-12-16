import { NativeModules } from 'react-native';

// The native side that hands the spreadsheet to the phone's share sheet (SpreadsheetFileModule.kt). The bytes go to it
// in base64, as the bridge takes only texts. The file stays on the phone until the user sends it somewhere.

/** How many bytes are written as text at a time: a call takes only so many arguments. */
const CHUNK = 8192;

/** Writes bytes, one per character, in base64: Hermes has it, but not React Native's types. */
declare const btoa: (binary: string) => string;

/** The native side (SpreadsheetFileModule.kt). */
const { SpreadsheetFile } = NativeModules as { SpreadsheetFile: { share: (name: string, base64: string) => Promise<void> } };

/**
 * Writes a spreadsheet and opens the phone's share sheet with it, to open, save or send it.
 * @param name The file's name, e.g. "estoque-2026-12-16.xlsx".
 * @param bytes The file.
 * @returns Resolves once the share sheet opens; rejects when the file couldn't be written.
 */
export function shareSpreadsheet(name: string, bytes: Uint8Array): Promise<void> {
  let binary = '';
  for (let at = 0; at < bytes.length; at += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(at, at + CHUNK));
  }
  return SpreadsheetFile.share(name, btoa(binary));
}
