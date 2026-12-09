import { createBdd } from "playwright-bdd";
import { LOGIN_MESSAGES, SESSION_STORAGE_KEY } from "@apc/domain/auth";
import { TEST_USERS } from "@apc/domain/test-users";
import { loginForm } from "../../e2e/locators/auth.ts";
import { dashboard } from "../../e2e/locators/dashboard.ts";
import { expect, test } from "./fixtures.ts";

// The login's steps (login.feature), which start with nobody logged in.

const USER = TEST_USERS[0];
const messages = LOGIN_MESSAGES["pt-BR"];
/** The features' test with nobody logged in; bddgen finds the test a step uses among the step files' exports. */
export const signedOutTest = test.extend({ signedIn: false });
const { Given, When, Then } = createBdd(signedOutTest);

Given("the login screen is open", async ({ page }) => {
  await page.goto("/login");
});

When("they send the login empty", async ({ page }) => {
  await loginForm(page).submit.click();
});

Then("each field says it is needed, and the focus is on the username", async ({ page }) => {
  await expect(page.getByText(messages.username)).toBeVisible();
  await expect(page.getByText(messages.password)).toBeVisible();
  await expect(loginForm(page).username).toBeFocused();
});

When("they type the test user's username", async ({ page }) => {
  await loginForm(page).username.fill(USER.username);
});

Then("the username's message goes away", async ({ page }) => {
  await expect(page.getByText(messages.username)).toBeHidden();
});

When("they send a wrong password", async ({ page }) => {
  const { password } = loginForm(page);
  await password.fill("errada");
  await password.press("Enter");
});

Then("the login says it was refused, and the password is emptied", async ({ page }) => {
  const form = loginForm(page);
  await expect(form.error).toHaveText(messages.failed);
  await expect(form.password).toHaveValue("");
  await expect(form.password).toBeFocused();
  await expect(page).toHaveURL(/\/login$/);
});

When("they send the test user's password", async ({ page }) => {
  const { password } = loginForm(page);
  await password.fill(USER.password);
  await password.press("Enter");
});

Then("the Inventory opens", async ({ page }) => {
  await expect(page).toHaveURL(/\/inventory$/);
  await expect(dashboard(page).tab("inventory")).toHaveAttribute("aria-selected", "true");
});

Then("the test user's session is saved, and a reload keeps it", async ({ page }) => {
  const session = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), SESSION_STORAGE_KEY);
  expect(await session()).toMatchObject({ username: USER.username, displayName: USER.displayName, initials: "TU", token: `token-${USER.id}` });
  await page.reload();
  expect(await session()).toMatchObject({ username: USER.username });
});
