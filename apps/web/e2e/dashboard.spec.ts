import { expect, test } from "./support/fixtures.ts";
import { TEST_TAGS } from "@apc/domain/test-tags";
import { dashboard, userMenu } from "./locators/dashboard.ts";
import { DASHBOARD_TABS, TAB_ORDER_STORAGE_KEY } from "@apc/ui-spec/tabs";

// The first tab still being built, if any.
const WIP_TAB = DASHBOARD_TABS.find((tab) => tab.wip);

// Opens the app at "/" and checks it lands on the Inventory tab at /inventory: the tab is selected and its content
// shows, and nothing scrolls sideways. On the desktop the APC mark heads the page, in the header, and there is no
// bottom bar; on a phone the tab's name heads it and the tabs sit in the bottom bar.
test("Web: the Dashboard opens on the Inventory tab", { tag: [TEST_TAGS.dashboard] }, async ({ page, isMobile }) => {
  const shell = dashboard(page);
  await page.goto("/");
  await expect(page).toHaveURL(/\/inventory$/);
  await expect(shell.tabs).toBeVisible();
  await expect(shell.tab("inventory")).toHaveAttribute("aria-selected", "true");
  await expect(shell.panel("inventory")).toBeVisible();
  if (isMobile) {
    await expect(shell.title("inventory")).toBeVisible();
    await expect(shell.bar.getByRole("tablist")).toBeVisible();
  } else {
    await expect(shell.heading).toBeVisible();
    await expect(shell.bar).toHaveCount(0);
    const mark = (await shell.mark.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(mark.x).toBeGreaterThanOrEqual(0);
    expect(mark.x + mark.width).toBeLessThanOrEqual(viewport.width);
  }
  await expect(page).not.toScrollSideways();
});

// Opens a tab by its link and another by its tab, an unknown path and "/" with the last tab and with a stale saved
// tab, and checks each lands on a real tab, and that the open tab is remembered.
test("Web: tabs have their own routes and the last one is remembered", { tag: [TEST_TAGS.dashboard] }, async ({ page }) => {
  const shell = dashboard(page);
  await page.goto("/inventory");
  await expect(shell.tab("inventory")).toHaveAttribute("aria-selected", "true");
  expect(await page.evaluate(() => localStorage.getItem("apc-tab"))).toBe("inventory");

  await shell.tab("catalog").click();
  await expect(page).toHaveURL(/\/catalog$/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("apc-tab"))).toBe("catalog");
  await page.goto("/");
  await expect(page).toHaveURL(/\/catalog$/);

  await page.goto("/nao-existe");
  await expect(page).toHaveURL(/\/catalog$/);
  // the Dashboard saves the open tab once it is drawn, after the session is read; wait for it before replacing it
  await expect(shell.tab("catalog")).toHaveAttribute("aria-selected", "true");

  await page.evaluate(() => localStorage.setItem("apc-tab", "specs"));
  await page.goto("/");
  await expect(page).toHaveURL(/\/inventory$/);
});

// Makes the content far taller and wider than the window and scrolls over it, sideways and down, and checks the page
// itself never scrolls: the header stays at the top, in view, and the content scrolls inside its frame instead, never
// sideways. A phone's page scrolls as a whole instead (see the bottom bar's test).
test("Web: the page never scrolls and the header stays in view", { tag: [TEST_TAGS.dashboard, TEST_TAGS.layout, TEST_TAGS.desktopOnly] }, async ({ page }) => {
  const { header, main } = dashboard(page);
  await page.goto("/inventory");
  // the Dashboard is drawn once the saved session is read
  await expect(main).toBeVisible();
  await page.evaluate(() => {
    const filler = document.createElement("div");
    filler.style.height = "3000px";
    filler.style.minWidth = "3000px";
    filler.style.flexShrink = "0";
    document.querySelector("main")!.append(filler);
  });
  await page.mouse.move(100, 400);
  await page.mouse.wheel(600, 0);
  await page.mouse.wheel(0, 600);
  // the wheel's events scroll in order, so the content has had its sideways turn once it has scrolled down
  await expect.poll(() => main.evaluate((element) => element.scrollTop)).toBeGreaterThan(500);

  expect(await page.evaluate(() => [window.scrollY, document.scrollingElement!.scrollHeight - window.innerHeight])).toEqual([0, 0]);
  expect((await header.boundingBox())!.y).toBe(0);
  expect(await main.evaluate((element) => element.scrollLeft)).toBe(0);
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
});

// On a phone, with the Catalog saved first in the tab order, checks the tabs sit in the bar at the bottom of the screen
// in that order, then Alertas and Conta, and a tab chosen there opens its route and heads the page. With the content
// far taller than the screen, the page scrolls as a whole while the bar stays at the bottom, never sideways. Conta opens
// the user menu in a bottom sheet, which Escape closes.
test("Web: on a phone the tabs sit in a bar at the bottom of the screen", { tag: [TEST_TAGS.dashboard, TEST_TAGS.layout, TEST_TAGS.mobileOnly] }, async ({ page }) => {
  const shell = dashboard(page);
  await page.addInitScript((key) => localStorage.setItem(key, JSON.stringify(["catalog", "inventory"])), TAB_ORDER_STORAGE_KEY);
  await page.goto("/inventory");
  await expect(shell.title("inventory")).toBeVisible();
  const { height } = page.viewportSize()!;
  const barBottom = async () => {
    const box = (await shell.bar.boundingBox())!;
    return box.y + box.height;
  };
  expect(await barBottom()).toBe(height);
  await expect(shell.bar.getByRole("tab")).toHaveText(["Catálogo", "Estoque"]);
  // Each button's label comes first in the page, before what its pill shows (Conta's initials).
  await expect(shell.bar.getByRole("button")).toHaveText([/^Alertas/, /^Conta/]);

  await shell.tab("catalog").click();
  await expect(page).toHaveURL(/\/catalog$/);
  await expect(shell.title("catalog")).toBeVisible();
  await shell.tab("inventory").click();
  await expect(shell.title("inventory")).toBeVisible();

  await page.evaluate(() => {
    const filler = document.createElement("div");
    filler.style.height = "3000px";
    filler.style.flexShrink = "0";
    document.querySelector("main")!.append(filler);
  });
  await page.mouse.move(100, 400);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  expect(await barBottom()).toBe(height);
  await expect(page).not.toScrollSideways();

  const menu = userMenu(page);
  await menu.trigger.click();
  await expect(menu.sheet.getByRole("menu", { name: "Menu do usuário" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu.sheet).toBeHidden();
});

// Opens the tab still being built and checks it shows the cone and is read out as "em construção", and that its
// screen sits blurred and out of reach behind the notice naming it, with nothing scrolling sideways.
test("Web: a tab still being built opens behind the work-in-progress notice", { tag: [TEST_TAGS.dashboard] }, async ({ page }) => {
  test.skip(!WIP_TAB, "No tab is being built");
  await page.goto("/inventory");
  const tab = dashboard(page).tab(WIP_TAB!.id);
  await expect(tab).toHaveAccessibleName(`${WIP_TAB!.label}, em construção`);
  await expect(tab.getByTestId("common.tabs.tab.wip")).toBeVisible();
  await tab.click();
  await expect(page.getByRole("heading", { name: `A aba ${WIP_TAB!.label} ainda não está pronta` })).toBeVisible();
  await expect(page.getByTestId("common.work-in-progress.content")).toHaveJSProperty("inert", true);
  await expect(page).not.toScrollSideways();
});

// Opens the Dashboard, then its user menu (Conta on a phone), and checks axe finds no serious or critical violation on
// the shell either time.
test("Web: the Dashboard passes the accessibility check", { tag: [TEST_TAGS.dashboard, TEST_TAGS.a11y] }, async ({ page }) => {
  await page.goto("/inventory");
  await expect(dashboard(page).panel("inventory")).toBeVisible();
  await expect(page).toBeAccessible();

  const menu = userMenu(page);
  await menu.trigger.click();
  await expect(menu.menu.or(menu.sheet).first()).toBeVisible();
  await expect(page).toBeAccessible();
});
