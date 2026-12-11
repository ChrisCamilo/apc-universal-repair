import { by, element } from 'detox';
import { COMMON_TEXTS, DASHBOARD_TEXTS } from '@apc/domain/app-texts';
import { DEFAULT_LOCALE, LOCALE_NAMES, type Locale } from '@apc/domain/locale';
import { NOTIFICATION_TEXTS } from '@apc/domain/notification-texts';
import { button } from './common';

// The Dashboard (src/features/dashboard/): its header, the bottom bar with the tabs, Alertas and Conta, and the screens
// these two open.

/**
 * Finds the Dashboard's header and bottom bar.
 * @param locale The language the screen is in.
 * @returns The header's title, as a tab names it, the sync's status under it, the tabs, Alertas and Conta.
 */
export function dashboard(locale: Locale = DEFAULT_LOCALE) {
  const texts = DASHBOARD_TEXTS[locale];
  const upper = (text: string) => text.toLocaleUpperCase(locale);
  return {
    title: (tab: string) => element(by.id('dashboard.dashboard.header.title').and(by.text(upper(tab)))),
    syncStatus: element(by.id('dashboard.dashboard.header.sync.text')),
    inventoryTab: button(texts.tabs.inventory, locale),
    catalogTab: button(texts.tabs.catalog, locale),
    // Its name carries the unread count, which changes: found by its label's text.
    alerts: element(by.id('dashboard.bottom-bar.item').withDescendant(by.text(upper(NOTIFICATION_TEXTS[locale].alerts)))),
    account: element(by.label(texts.account).and(by.id('dashboard.bottom-bar.item'))),
  };
}

/**
 * Finds the notifications' screen, which Alertas opens.
 * @param locale The language the screen is in.
 * @returns The screen and its ×.
 */
export function notifications(locale: Locale = DEFAULT_LOCALE) {
  return {
    screen: element(by.label(NOTIFICATION_TEXTS[locale].title).and(by.id('common.dialog'))),
    close: element(by.label(COMMON_TEXTS[locale].close)),
  };
}

/**
 * Finds the user menu's sheet, which Conta opens.
 * @param locale The language the screen is in.
 * @returns The sheet, the user's name and a language of Idioma.
 */
export function userMenu(locale: Locale = DEFAULT_LOCALE) {
  return {
    sheet: element(by.label(DASHBOARD_TEXTS[locale].account).and(by.id('common.bottom-sheet'))),
    user: (username: string) => element(by.text(username)),
    language: (to: Locale) => element(by.label(LOCALE_NAMES[to])),
  };
}
