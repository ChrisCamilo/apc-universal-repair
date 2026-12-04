import { by, element, waitFor } from 'detox';
import { AUTH_TEXTS } from '@apc/domain/auth-texts';
import { DEFAULT_LOCALE, type Locale } from '@apc/domain/locale';
import { PHONE_TEXTS } from '../../src/app/phoneTexts';
import { markTutorialSeen, pairingInvite, type PairingInvite } from '../support/computer';
import { launchFreshApp } from '../support/device';
import type { TestServer } from '../support/server';
import { button, field } from './common';
import { inventory } from './inventory';

// "Conectar ao servidor" (src/features/auth/ConnectScreen.tsx): where a phone with no server pairs and logs in.

/**
 * Finds the elements of "Conectar ao servidor".
 * @param locale The language the screen is in.
 * @returns Its title, "Digitar manualmente", the three fields and "Conectar".
 */
export function connectScreen(locale: Locale = DEFAULT_LOCALE) {
  const texts = PHONE_TEXTS[locale].connect;
  const labels = AUTH_TEXTS[locale].pairing;
  return {
    title: element(by.text(texts.title.toLocaleUpperCase(locale))),
    typeIn: button(texts.typeIn, locale),
    address: field(labels.address),
    code: field(labels.code),
    entry: field(labels.entry),
    connect: button(texts.connect, locale),
  };
}

/**
 * Types in what the computer shows, once the screen opens, and taps "Conectar".
 * @param invite The address, the fingerprint and the entry code.
 * @param locale The language the screen is in.
 */
export async function typeInvite(invite: PairingInvite, locale: Locale = DEFAULT_LOCALE): Promise<void> {
  const screen = connectScreen(locale);
  await waitFor(screen.typeIn).toBeVisible().withTimeout(30000);
  await screen.typeIn.tap();
  await screen.address.typeText(invite.address);
  await screen.code.typeText(invite.fingerprint);
  await screen.entry.typeText(invite.entry);
  await screen.connect.tap();
}

/**
 * Pairs by typing in what the computer shows, and waits until the screen has gone.
 * @param invite The address, the fingerprint and the entry code.
 * @param locale The language the screen is in.
 */
export async function pair(invite: PairingInvite, locale: Locale = DEFAULT_LOCALE): Promise<void> {
  await typeInvite(invite, locale);
  await waitFor(connectScreen(locale).connect).not.toExist().withTimeout(30000);
}

/**
 * Opens the app as a fresh install and pairs it with the server as a test user who has seen the Inventory's tutorial,
 * which a user's first login opens: the Dashboard on the Inventory with nothing over it, as most tests start.
 * @param server The API.
 */
export async function logIn(server: TestServer): Promise<void> {
  await launchFreshApp();
  await markTutorialSeen(server);
  await pair(await pairingInvite(server));
  await waitFor(element(inventory().page)).toBeVisible().withTimeout(30000);
}
