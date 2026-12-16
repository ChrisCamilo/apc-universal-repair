import { changedSince, emulatorSerials, emulatorsToClose, isAppFile, runOptions } from './e2eRun';

// Closes the emulator the phone E2E booted and nothing else: not one that was already open, the tests' own included,
// nor one the user opened meanwhile on another AVD, and nothing when the run booted none.
test('Mobile: the phone E2E closes only the emulator it booted', () => {
  const tests = { serial: 'emulator-5554', avd: 'APC_E2E' };
  const other = { serial: 'emulator-5556', avd: 'Pixel_9' };
  expect(emulatorsToClose([], [tests], 'APC_E2E')).toEqual(['emulator-5554']);
  expect(emulatorsToClose(['emulator-5556'], [tests, other], 'APC_E2E')).toEqual(['emulator-5554']);
  expect(emulatorsToClose(['emulator-5554'], [tests], 'APC_E2E')).toEqual([]);
  expect(emulatorsToClose([], [other, { serial: 'emulator-5558', avd: null }], 'APC_E2E')).toEqual([]);
  expect(emulatorsToClose([], [], 'APC_E2E')).toEqual([]);
});

// Reads the emulators adb lists, one still booting included, as an interrupted run may leave it, and no real phone,
// which the script must never touch.
test("Mobile: the phone E2E reads the open emulators from adb, not the phones", () => {
  const output = 'List of devices attached\r\nemulator-5554\tdevice\r\nR58N30ABCDE\tdevice\r\nemulator-5556\toffline\r\n\r\n';
  expect(emulatorSerials(output)).toEqual(['emulator-5554', 'emulator-5556']);
  expect(emulatorSerials('List of devices attached\n\n')).toEqual([]);
});

// Counts the APK as out of date when a file it is built from changed after it, and names the last one; a test, or a
// file the APK doesn't hold, doesn't count.
test("Mobile: the phone E2E tells an APK older than the app's code", () => {
  const files = [
    { file: 'apps/mobile/src/app/App.tsx', changedAt: 100 },
    { file: 'packages/domain/src/items.ts', changedAt: 300 },
    { file: 'apps/mobile/index.js', changedAt: 200 },
  ];
  expect(changedSince(250, files)).toBe('packages/domain/src/items.ts');
  expect(changedSince(300, files)).toBeNull();
  expect(changedSince(0, [])).toBeNull();

  const built = ['apps/mobile/src/app/App.tsx', 'apps/mobile/index.js', 'apps/mobile/App.tsx', 'apps/mobile/android/app/build.gradle', 'packages/domain/src/items.ts'];
  const notBuilt = ['apps/mobile/src/app/App.test.tsx', 'apps/mobile/e2e/catalog.e2e.ts', 'apps/mobile/package.json', 'apps/web/src/App.tsx', 'packages/domain/package.json'];
  expect([...built, ...notBuilt].filter(isAppFile)).toEqual(built);
});

// Keeps its own option to itself and hands Detox every other one as it came, as CI passes its own.
test("Mobile: the phone E2E hands Detox every option but --screenshots", () => {
  expect(runOptions(['--headless', '--screenshots', '-t', '@smoke'])).toEqual({ screenshots: true, detoxArgs: ['--headless', '-t', '@smoke'] });
  expect(runOptions(['--headless', '--record-logs', 'failing'])).toEqual({ screenshots: false, detoxArgs: ['--headless', '--record-logs', 'failing'] });
});
