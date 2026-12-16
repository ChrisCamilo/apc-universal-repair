import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { changedSince, emulatorSerials, emulatorsToClose, isAppFile, runOptions, type Emulator } from './e2eRun.ts';

// Runs the phone E2E (`pnpm --filter @apc/mobile test:e2e`): Detox, with the arguments given, then closes the emulator
// it booted, whether the tests pass, fail or are interrupted, and leaves one that was already open. Detox's own
// `--cleanup` would close that one too. A run killed at once, by a time limit or a closed terminal, can't close
// anything itself: a guard, this same script in a process of its own, sees it end and closes the emulator for it.
// With --screenshots, each step of the tests saves one (e2e/support/step.ts) in artifacts/steps.

const MOBILE_DIR = path.resolve(import.meta.dirname, '..');
const ROOT_DIR = path.resolve(MOBILE_DIR, '../..');
/** Where the steps' screenshots go: only the last run's. */
const SCREENSHOTS_DIR = path.join(MOBILE_DIR, 'artifacts/steps');
/** How long an emulator cut while starting may take to show up in adb, and to close, in ms. */
const EMULATOR_TIMEOUT_MS = 30_000;
/** What the run tells its guard once it has closed the emulator itself. */
const DONE = 'done';

const require = createRequire(import.meta.url);
const detoxConfig = require('../.detoxrc.js') as {
  apps: { 'android.release': { binaryPath: string } };
  devices: { emulator: { device: { avdName: string } } };
};
const avd = detoxConfig.devices.emulator.device.avdName;

/**
 * Waits.
 * @param ms How long, in ms.
 */
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs adb.
 * @param args Its arguments.
 * @returns What it printed, or null when it failed or didn't answer.
 */
function adb(...args: string[]): string | null {
  const sdk = process.env.ANDROID_SDK_ROOT || process.env.ANDROID_HOME;
  const run = spawnSync(sdk ? path.join(sdk, 'platform-tools', 'adb') : 'adb', args, { encoding: 'utf8', timeout: 20_000, windowsHide: true });
  return run.status === 0 ? run.stdout : null;
}

/**
 * Lists the emulators open now, with the AVD each runs.
 * @returns The emulators.
 */
function openEmulators(): Emulator[] {
  return emulatorSerials(adb('devices') ?? '').map((serial) => ({
    serial,
    avd: adb('-s', serial, 'emu', 'avd', 'name')?.split(/\r?\n/)[0].trim() || null,
  }));
}

/**
 * Closes the emulator the run booted, if any, and waits until adb no longer lists it.
 * @param before The serials open before the run.
 * @param starting Whether the run was cut, maybe while its emulator was starting, so one may still show up.
 * @returns The serials it couldn't close.
 */
async function closeBooted(before: readonly string[], starting: boolean): Promise<string[]> {
  const endsAt = Date.now() + EMULATOR_TIMEOUT_MS;
  let booted = emulatorsToClose(before, openEmulators(), avd);
  while (starting && booted.length === 0 && Date.now() < endsAt) {
    await wait(1000);
    booted = emulatorsToClose(before, openEmulators(), avd);
  }
  booted.forEach((serial) => adb('-s', serial, 'emu', 'kill'));
  const closesBy = Date.now() + EMULATOR_TIMEOUT_MS;
  const left = () => emulatorSerials(adb('devices') ?? '').filter((serial) => booted.includes(serial));
  while (left().length > 0 && Date.now() < closesBy) {
    await wait(500);
  }
  return left();
}

/** Warns when the APK under test is older than the app's code, so the tests would check an app that has changed. */
function warnOfOldApk(): void {
  const apk = statSync(path.join(MOBILE_DIR, detoxConfig.apps['android.release'].binaryPath), { throwIfNoEntry: false });
  if (!apk) {
    return;
  }
  const listed = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', 'apps/mobile', 'packages'], { cwd: ROOT_DIR, encoding: 'utf8' });
  const files = (listed.stdout ?? '').split('\0').filter(isAppFile).flatMap((file) => {
    const changedAt = statSync(path.join(ROOT_DIR, file), { throwIfNoEntry: false })?.mtimeMs;
    return changedAt === undefined ? [] : { file, changedAt };
  });
  const changed = changedSince(apk.mtimeMs, files);
  if (changed) {
    console.warn(`\nThe APK is older than the app's code (${changed} changed after it). Build it again: pnpm --filter @apc/mobile build:e2e\n`);
  }
}

/**
 * Starts the guard, out of the run's process tree, so what kills the run leaves it alive.
 * @param before The serials open before the run.
 * @returns The guard, which the run tells through its input when it ends well.
 */
function startGuard(before: readonly string[]): ChildProcess {
  const guard = spawn(process.execPath, [...process.execArgv, import.meta.filename, '--guard', ...before], {
    detached: true,
    stdio: ['pipe', 'ignore', 'ignore'],
    windowsHide: true,
  });
  guard.unref();
  return guard;
}

/**
 * Waits for the run to end, as its side of the pipe closes, and closes the emulator when it ended without doing so.
 * @param before The serials open before the run.
 */
async function guardRun(before: readonly string[]): Promise<void> {
  let said = '';
  for await (const chunk of process.stdin) {
    said += chunk;
  }
  if (!said.includes(DONE)) {
    await closeBooted(before, true);
  }
}

/**
 * Runs Detox and closes the emulator it booted.
 * @param args The script's arguments.
 * @returns The exit code: Detox's, or 1 when it was interrupted.
 */
async function runTests(args: readonly string[]): Promise<number> {
  const { screenshots, detoxArgs } = runOptions(args);
  const devices = adb('devices');
  if (devices === null) {
    console.error("adb didn't answer: the phone E2E need the Android SDK, in ANDROID_HOME (docs/testing.md).");
    return 1;
  }
  const before = emulatorSerials(devices);
  warnOfOldApk();
  rmSync(SCREENSHOTS_DIR, { recursive: true, force: true });
  const guard = startGuard(before);

  const env: NodeJS.ProcessEnv = { ...process.env, ...(screenshots && { APC_E2E_SCREENSHOTS: SCREENSHOTS_DIR }) };
  if (process.platform === 'win32') {
    // Git Bash sets it, and Detox then escapes the spaces of an argument for bash, though it runs Jest through cmd.exe.
    delete env.SHELL;
  }

  let interrupted = false;
  const detox = spawn(process.execPath, [require.resolve('detox/local-cli/cli.js'), 'test', '-c', 'android.emu.release', ...detoxArgs], {
    cwd: MOBILE_DIR,
    stdio: 'inherit',
    env,
  });
  // Ctrl+C reaches Detox too, as it shares the terminal: the script only outlives it, to close the emulator.
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.on(signal, () => {
      interrupted = true;
      detox.kill(signal);
    });
  }
  const code = await new Promise<number>((resolve) => {
    detox.on('error', () => resolve(1));
    detox.on('exit', (exitCode) => resolve(exitCode ?? 1));
  });

  const left = await closeBooted(before, interrupted);
  guard.stdin?.end(DONE);
  if (left.length > 0) {
    console.warn(`The emulator is still open: ${left.join(', ')}. Close it with adb -s ${left[0]} emu kill.`);
  }
  if (screenshots) {
    console.log(`The steps' screenshots: ${SCREENSHOTS_DIR}`);
  }
  return interrupted ? 1 : code;
}

if (process.argv[2] === '--guard') {
  await guardRun(process.argv.slice(3));
} else {
  process.exit(await runTests(process.argv.slice(2)));
}
