import { expect, Then } from "./fixtures.ts";

// The API guard's step (api-guard.feature): a call to a route no stand-in answers, and what the page gets back.

Then("a call to an API route no stand-in answers gets a 501", async ({ page }) => {
  const status = await page.evaluate(() => fetch("/api/no-stand-in").then((response) => response.status));
  expect(status).toBe(501);
});
