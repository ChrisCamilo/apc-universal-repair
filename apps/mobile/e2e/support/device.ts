import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { device } from 'detox';

// The emulator as the tests need it, set before each file opens the app: reduced motion, as every test of the repo runs
// with (AGENTS.md, "Writing tests"), which Android turns on when its animation scales are 0 and React Native reads as
// AccessibilityInfo's reduce motion; and no "isn't responding" dialogs, which a newly booted emulator shows for its own
// apps over the app under test, taking the focus Detox needs.

/** The emulator's settings: the animation scales at 0, and Android's error dialogs hidden. */
const SETTINGS: [namespace: string, name: string, value: string][] = [
  ['global', 'window_animation_scale', '0'],
  ['global', 'transition_animation_scale', '0'],
  ['global', 'animator_duration_scale', '0'],
  ['global', 'hide_error_dialogs', '1'],
];

/**
 * Finds the Android SDK's adb.
 * @returns Its path.
 */
export function adbPath(): string {
  return path.join(process.env.ANDROID_SDK_ROOT || process.env.ANDROID_HOME || '', 'platform-tools', 'adb');
}

/**
 * Sets the emulator up and opens the app as a fresh install: no server paired, nothing kept from an earlier file.
 */
export async function launchFreshApp(): Promise<void> {
  for (const [namespace, name, value] of SETTINGS) {
    execFileSync(adbPath(), ['-s', device.id, 'shell', 'settings', 'put', namespace, name, value]);
  }
  await device.launchApp({ newInstance: true, delete: true });
}

/**
 * Runs steps without Detox's wait for the app to settle, which waits out the app's timers: a toast keeps one for as
 * long as it shows, so a step after the action that shows it would only look once it has gone.
 * @param steps The action and what it shows for a while.
 */
export async function unsynced(steps: () => Promise<void>): Promise<void> {
  await device.disableSynchronization();
  try {
    await steps();
  } finally {
    await device.enableSynchronization();
  }
}
