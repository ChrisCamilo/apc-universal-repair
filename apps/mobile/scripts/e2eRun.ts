// What scripts/test-e2e.ts decides in a run of the phone E2E: its options, the emulators the run booted, which are its
// to close, and whether the APK under test is older than the app's code.

/** An emulator adb lists: its serial, e.g. "emulator-5554", and the AVD it runs, or null while it can't say yet. */
export type Emulator = { serial: string; avd: string | null };
/** A file and when it last changed, in ms. */
export type ChangedFile = { file: string; changedAt: number };

/**
 * Takes the script's own option out of its arguments; the others are Detox's and Jest's.
 * @param args The arguments, e.g. ["--screenshots", "-t", "@smoke"].
 * @returns Whether each step is to save its screenshot, and Detox's arguments.
 */
export function runOptions(args: readonly string[]): { screenshots: boolean; detoxArgs: string[] } {
  return { screenshots: args.includes('--screenshots'), detoxArgs: args.filter((arg) => arg !== '--screenshots') };
}

/**
 * Reads the emulators out of what `adb devices` prints, the ones still booting included, which it lists as offline.
 * @param output What it printed.
 * @returns Their serials.
 */
export function emulatorSerials(output: string): string[] {
  return output.split(/\r?\n/).flatMap((line) => /^(emulator-\d+)\s/.exec(line)?.[1] ?? []);
}

/**
 * Picks the emulators the run booted: the ones of the tests' AVD that weren't open before it. Any other is the user's.
 * @param before The serials open before the run.
 * @param after The emulators open after it.
 * @param avd The tests' AVD.
 * @returns The serials to close.
 */
export function emulatorsToClose(before: readonly string[], after: readonly Emulator[], avd: string): string[] {
  return after.filter((emulator) => emulator.avd === avd && !before.includes(emulator.serial)).map(({ serial }) => serial);
}

/**
 * Tells the files the APK is built from: the app's code, its Android project and the shared packages it bundles, not
 * the tests.
 * @param file The file, from the root of the repository, with "/".
 * @returns Whether a change to it needs a new APK.
 */
export function isAppFile(file: string): boolean {
  return /^(apps\/mobile\/(src|android)\/|apps\/mobile\/(index|App|app|babel|metro)\b[^/]*$|packages\/[^/]+\/src\/)/.test(file) && !/\.test\.tsx?$/.test(file);
}

/**
 * Finds the file that makes the APK out of date.
 * @param builtAt When the APK was built, in ms.
 * @param files The files it is built from.
 * @returns The last file changed after it, or null while the APK is up to date.
 */
export function changedSince(builtAt: number, files: readonly ChangedFile[]): string | null {
  const last = files.reduce<ChangedFile | null>((latest, each) => (latest && latest.changedAt >= each.changedAt ? latest : each), null);
  return last && last.changedAt > builtAt ? last.file : null;
}
