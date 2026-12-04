import { by, element } from 'detox';
import { COMPONENT_TEXTS } from '@apc/domain/app-texts';
import { DEFAULT_LOCALE, type Locale } from '@apc/domain/locale';

// The elements every screen shares, found as a user finds them: by the label Android reads out (by.label), as the web
// E2E's locators find them by role and name (apps/web/e2e/locators/). No assertions here.

/**
 * Finds a button, a tab or a chip by its label, which its style shows in capitals, and Android reads out the same way.
 * @param label The label, as the texts write it.
 * @param locale The language the screen is in.
 * @returns The element.
 */
export function button(label: string, locale: Locale = DEFAULT_LOCALE) {
  return element(by.label(label.toLocaleUpperCase(locale)));
}

/**
 * Finds a text field by its label.
 * @param label The label, as the texts write it.
 * @returns The field.
 */
export function field(label: string) {
  return element(by.label(label));
}

/**
 * Finds the guided tutorial's card.
 * @param locale The language the screen is in.
 * @returns Its "Pular tutorial" link.
 */
export function tour(locale: Locale = DEFAULT_LOCALE) {
  return { skip: element(by.label(COMPONENT_TEXTS[locale].tour.skip)) };
}

/**
 * Finds the toast showing a message, which its style shows in capitals.
 * @param message The message, as the texts write it.
 * @param locale The language the screen is in.
 * @returns The toast's message.
 */
export function toast(message: string, locale: Locale = DEFAULT_LOCALE) {
  return element(by.id('common.toast.message.text').and(by.text(message.toLocaleUpperCase(locale))));
}
