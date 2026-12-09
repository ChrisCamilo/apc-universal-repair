// The violations axe finds that already have their bug issue: toBeAccessible (expect.ts) leaves them out, and adds an
// `issue` annotation naming the issue to each test that meets one, so the report shows what is still open. Each entry
// goes in the pull request that fixes its issue, and the @a11y checks then cover what it fixed. An entry whose issue
// found axe wrong stays, with the link to what says so, until the axe release that fixes it.

/** A violation with its bug issue: axe's rule, and the elements it is found on, by their opening tag. */
export type KnownViolation = {
  /** The bug issue's number. */
  issue: number;
  /** axe's rule, e.g. "color-contrast". */
  rule: string;
  /** Matches the opening tag axe reports for each element it finds the violation on. */
  element: RegExp;
};

/** The repository's issues, to which an `issue` annotation links. */
const ISSUES = "https://github.com/ChrisCamilo/apc-universal-repair/issues";

/** The known violations, by issue. */
export const KNOWN_VIOLATIONS: KnownViolation[] = [
  // The Catalog's tree items, whose text holds their branch: their group of child items and the button after it. The
  // ARIA tree pattern puts the group inside its item, and axe is wrong to count it as the item's visible label: its
  // maintainers fixed the rule to leave out text inside nested widgets (dequelabs/axe-core#5505, fixed by #5509, after
  // 4.14.1). This entry goes when @axe-core/playwright brings that release.
  { issue: 602, rule: "label-content-name-mismatch", element: /role="treeitem"/ },
];

/**
 * Finds the known violation an element breaking a rule is.
 * @param rule axe's rule.
 * @param html The opening tag axe reports for the element.
 * @returns The known violation, or undefined when it is a new one.
 */
export function knownViolation(rule: string, html: string): KnownViolation | undefined {
  return KNOWN_VIOLATIONS.find((known) => known.rule === rule && known.element.test(html));
}

/**
 * Links an issue, as an annotation's description.
 * @param issue The issue's number.
 * @returns Its address.
 */
export function issueUrl(issue: number): string {
  return `${ISSUES}/${issue}`;
}
