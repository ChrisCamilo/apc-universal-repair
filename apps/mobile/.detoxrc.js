// The end-to-end tests of the phone app (e2e/), run by Detox on an Android emulator against the release, built with
// -Papc.e2e=true (see android/app/build.gradle) next to the instrumentation APK Detox drives it with. The emulator is
// the AVD that DETOX_AVD names, or APC_E2E: one of the tests' own, as Detox uninstalls the app from it, with its data,
// before each login (docs/testing.md).
/** @type {Detox.DetoxConfig} */
module.exports = {
  testRunner: {
    args: { $0: 'jest', config: 'e2e/jest.config.js' },
    jest: { setupTimeout: 240000 },
  },
  apps: {
    'android.release': {
      type: 'android.apk',
      binaryPath: 'android/app/build/outputs/apk/release/app-release.apk',
      testBinaryPath: 'android/app/build/outputs/apk/androidTest/release/app-release-androidTest.apk',
    },
  },
  devices: {
    emulator: {
      type: 'android.emulator',
      device: { avdName: process.env.DETOX_AVD || 'APC_E2E' },
    },
  },
  // The specs import Detox's functions; its globals would take the place of Jest's expect, which step() asks for the
  // test running (e2e/support/step.ts).
  behavior: { init: { exposeGlobals: false } },
  configurations: {
    'android.emu.release': { device: 'emulator', app: 'android.release' },
  },
};
