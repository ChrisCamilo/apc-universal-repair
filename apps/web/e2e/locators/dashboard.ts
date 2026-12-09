import { test, type Page } from "@playwright/test";
import { DASHBOARD_TEXTS } from "@apc/domain/app-texts";
import { DEFAULT_LOCALE, type Locale } from "@apc/domain/locale";
import { TUTORIAL_TEXTS } from "@apc/domain/tutorials";
import { WEB_TEXTS } from "../../src/app/webTexts.ts";
import { dialog } from "./common.ts";

// The shell around the tabs: the header, the tab bar, the user menu with its Tutoriais and Sobre esta versão; on a
// phone, the open tab's title and the bottom bar.

/**
 * The Dashboard's header, tab bar and content; a tab and its panel are named by the tab's id, so the label is the
 * shared one.
 * @param page The test's page.
 * @param locale The language the page is in; Portuguese unless given.
 * @returns The Dashboard's elements.
 */
export function dashboard(page: Page, locale: Locale = DEFAULT_LOCALE) {
  const texts = DASHBOARD_TEXTS[locale];
  const label = (id: string) => (texts.tabs as Record<string, string>)[id];
  return {
    heading: page.getByRole("heading", { name: "APC Universal Repair" }),
    mark: page.getByRole("img", { name: "APC Universal Repair" }),
    header: page.locator("header"),
    main: page.getByRole("main"),
    tabs: page.getByRole("tablist", { name: texts.sections }),
    tab: (id: string) => page.getByRole("tab", { name: label(id) }),
    panel: (id: string) => page.getByRole("tabpanel", { name: label(id) }),
    title: (id: string) => page.getByRole("heading", { level: 1, name: label(id) }),
    bar: page.getByTestId("dashboard.bottom-bar"),
  };
}

/**
 * The user menu: its trigger, the menu, and its choices by name. On a phone the trigger is Conta in the bottom bar, and
 * the menu opens in a bottom sheet.
 * @param page The test's page.
 * @param locale The language the page is in; Portuguese unless given.
 * @returns The menu's elements.
 */
export function userMenu(page: Page, locale: Locale = DEFAULT_LOCALE) {
  const texts = DASHBOARD_TEXTS[locale];
  // On a desktop the trigger and the menu are named after the logged user, whoever it is.
  const named = texts.userMenuOf(".+");
  const trigger = page.getByRole("button", { name: new RegExp(`^(${named}|${texts.account})$`) });
  return {
    trigger,
    // The user's initials on the trigger: drawn from their data attribute on a desktop, written in Conta's pill on a phone.
    userInitials: (text: string) => trigger.locator(`[data-initials="${text}"]`).or(trigger.getByText(text, { exact: true })),
    menu: page.getByRole("menu", { name: new RegExp(`^(${named}|${texts.userMenu})$`) }),
    // The bottom sheet the menu opens in on a phone.
    sheet: page.getByRole("dialog", { name: texts.account }),
    item: (name: string) => page.getByRole("menuitem", { name }),
    checkbox: (name: string | RegExp) => page.getByRole("menuitemcheckbox", { name }),
    radio: (name: string) => page.getByRole("menuitemradio", { name }),
  };
}

/**
 * Sobre esta versão, from the user menu: the app's name and version, and a heading of that version's notes.
 * @param page The test's page.
 * @param locale The language the page is in; Portuguese unless given.
 * @returns The dialog and its parts.
 */
export function aboutDialog(page: Page, locale: Locale = DEFAULT_LOCALE) {
  const box = dialog(page, WEB_TEXTS[locale].about.title);
  return {
    ...box,
    version: (version: string) => box.root.getByText(`APC Universal Repair ${version}`),
    heading: (name: string) => box.root.getByRole("heading", { name, exact: true }),
  };
}

/**
 * Tutoriais, from the user menu: a feature's section, by its header, and a tutorial, by its title.
 * @param page The test's page.
 * @returns The dialog and its parts.
 */
export function tutorialsDialog(page: Page) {
  const box = dialog(page, TUTORIAL_TEXTS["pt-BR"].title);
  return {
    ...box,
    section: (name: string) => box.root.getByRole("button", { name: new RegExp(`^${name}`) }),
    tutorial: (title: string) => box.root.getByRole("button", { name: title, exact: true }),
  };
}

/**
 * Starts a tutorial from Tutoriais, in the user menu.
 * @param page The test's page.
 * @param title The tutorial's title, e.g. "Procurar e filtrar".
 */
export async function startTutorial(page: Page, title: string) {
  await test.step(
    `Start ${title}`,
    async () => {
      const menu = userMenu(page);
      await menu.trigger.click();
      await menu.item(DASHBOARD_TEXTS["pt-BR"].tutorials).click();
      await tutorialsDialog(page).tutorial(title).click();
    },
    { box: true },
  );
}

/**
 * Logs out with "Sair" in the user menu.
 * @param page The test's page, on the Dashboard.
 */
export async function logOut(page: Page) {
  await test.step(
    "Log out",
    async () => {
      const menu = userMenu(page);
      await menu.trigger.click();
      await menu.item("Sair").click();
    },
    { box: true },
  );
}
