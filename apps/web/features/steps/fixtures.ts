import { mergeTests } from "@playwright/test";
import { createBdd, test as bddTest } from "playwright-bdd";
import { test as e2eTest } from "../../e2e/support/fixtures.ts";

// The features' test: the E2E's own (e2e/support/fixtures.ts), with its logged-in test user, its stock, its stand-ins
// and its API guard, merged with playwright-bdd's, which runs the steps. The step files take Given, When and Then from
// here; a feature that starts elsewhere, such as the login with nobody logged in, extends this test with its options
// and makes its own steps from it, and bddgen runs its scenarios with that test.

export const test = mergeTests(e2eTest, bddTest);
export const { Given, When, Then } = createBdd(test);
export { expect } from "../../e2e/support/fixtures.ts";
