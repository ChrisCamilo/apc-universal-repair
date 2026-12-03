import AxeBuilder from "@axe-core/playwright";
import { expect as base, test, type Page } from "@playwright/test";
import { issueUrl, knownViolation } from "./accessibility.ts";

// Playwright's expect with the web E2E's own matchers, which fixtures.ts hands to every spec.

/** The impacts of an axe violation that fail toBeAccessible; moderate and minor ones don't. */
const FAILING_IMPACTS = ["serious", "critical"];

export const expect = base.extend({
  /**
   * Whether axe finds no serious or critical violation on the page as it is, dialogs and menus open included. The
   * known ones (KNOWN_VIOLATIONS) are left out, each adding an `issue` annotation with its bug issue to the test.
   * @param page The test's page.
   * @returns The match, listing each violation with its impact, its rule and the elements that break it when it fails.
   */
  async toBeAccessible(page: Page) {
    const { violations } = await new AxeBuilder({ page }).analyze();
    const known = new Set<number>();
    const failing = violations
      .filter(({ impact }) => FAILING_IMPACTS.includes(impact ?? ""))
      .map((violation) => ({
        ...violation,
        nodes: violation.nodes.filter(({ html }) => {
          const issue = knownViolation(violation.id, html)?.issue;
          if (issue) known.add(issue);
          return !issue;
        }),
      }))
      .filter(({ nodes }) => nodes.length > 0);
    const { annotations } = test.info();
    for (const issue of known) {
      if (!annotations.some(({ type, description }) => type === "issue" && description === issueUrl(issue))) {
        annotations.push({ type: "issue", description: issueUrl(issue) });
      }
    }
    return {
      pass: failing.length === 0,
      name: "toBeAccessible",
      message: () =>
        `${this.utils.matcherHint("toBeAccessible", "page", "", { isNot: this.isNot })}\n\n` +
        (failing.length === 0
          ? "axe found no serious or critical violation."
          : failing
              .map(({ id, impact, help, nodes }) => `${impact} ${id}: ${help}\n${nodes.map(({ target }) => `  - ${target.join(" ")}`).join("\n")}`)
              .join("\n\n")),
    };
  },
  /**
   * Whether the page is wider than its window, so it scrolls sideways; a spec checks it doesn't, with `.not`.
   * @param page The test's page.
   * @returns The match, with the page's and the window's widths when it fails.
   */
  async toScrollSideways(page: Page) {
    const [scrollWidth, innerWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    const pass = scrollWidth > innerWidth;
    return {
      pass,
      name: "toScrollSideways",
      expected: innerWidth,
      actual: scrollWidth,
      message: () =>
        `${this.utils.matcherHint("toScrollSideways", "page", "", { isNot: this.isNot })}\n\n` +
        `The page is ${scrollWidth}px wide in a ${innerWidth}px window.`,
    };
  },
});

/**
 * Converts a hex color to the `rgb(r, g, b)` form the browser reports for computed styles.
 * @param hex Color as `#RRGGBB`.
 * @returns The same color as `rgb(r, g, b)`.
 */
export function rgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}
