import { expect, Then } from "./fixtures.ts";

// The steps every feature may use.

Then("the page doesn't scroll sideways", async ({ page }) => {
  await expect(page).not.toScrollSideways();
});
