import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { types } from 'node:util';
import { device } from 'detox';
import { adbPath } from './device';

// The steps of a test, as Playwright's test.step: each names what a part of the test checks, so a failure says which
// part broke. Run with --screenshots (scripts/test-e2e.ts), each saves the screen it ended on, under its test's name
// and its own, to look at: a test passes on what it checks, even when the rest of the screen is wrong. Detox's own
// screenshots can't be saved on Windows, as it names their folders with ✓ and ✗.

/** The test whose steps are running and how many it ran, to number its screenshots. */
let running = { test: '', steps: 0 };

/**
 * Writes a title as a file name Windows takes, short enough for the whole path to stay under its 260 characters.
 * @param title The title, e.g. a test's.
 * @returns The name, without what Windows refuses in one.
 */
const fileName = (title: string) => title.replace(/[<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim();

/**
 * Saves the screen under a step's name, when the run asks for it.
 * @param title The step's title.
 * @param failed Whether the step failed, which the name then says.
 */
function saveScreenshot(title: string, failed = false): void {
  const folder = process.env.APC_E2E_SCREENSHOTS;
  if (!folder) {
    return;
  }
  // Jest's own expect, which knows the test running: a spec's is Detox's, imported (.detoxrc.js, exposeGlobals).
  // The test's own title, which starts with its prefix, without its describe's before it or its tags after it.
  const name = expect.getState().currentTestName ?? '';
  const test = name.slice(Math.max(0, name.lastIndexOf('Mobile: '))).replace(/ @[\w-]+/g, '');
  running = { test, steps: test === running.test ? running.steps + 1 : 1 };
  const dir = path.join(folder, fileName(test));
  mkdirSync(dir, { recursive: true });
  const screen = execFileSync(adbPath(), ['-s', device.id, 'exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 });
  writeFileSync(path.join(dir, `${String(running.steps).padStart(2, '0')} ${fileName(title)}${failed ? ' (failed)' : ''}.png`), screen);
}

/**
 * Runs a part of a test under a title, which its failure carries.
 * @param title What it checks, in English, e.g. "the server gets the new quantity".
 * @param run The part.
 */
export async function step(title: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (error) {
    // Detox's errors and Node's assert's come from outside Jest's sandbox, whose Error they aren't an instance of.
    if (types.isNativeError(error)) {
      const { message } = error;
      const named = `Step "${title}" failed. ${message}`;
      error.message = named;
      error.stack = error.stack?.replace(message, () => named);
    }
    try {
      saveScreenshot(title, true);
    } catch {
      // The step's own failure is the one to report.
    }
    throw error;
  }
  saveScreenshot(title);
}
