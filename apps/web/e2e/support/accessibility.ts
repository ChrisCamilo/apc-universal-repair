// The violations axe finds that already have their bug issue: toBeAccessible (expect.ts) leaves them out, and adds an
// `issue` annotation naming the issue to each test that meets one, so the report shows what is still open. Each entry
// goes in the pull request that fixes its issue, and the @a11y checks then cover what it fixed.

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
  // The user menu's trigger, named "Menu do usuário" but showing the username.
  { issue: 598, rule: "label-content-name-mismatch", element: /data-tour="user-menu"/ },
  // A phone's Alertas, whose badge comes before its label in the page.
  { issue: 599, rule: "label-content-name-mismatch", element: /data-tour="bell"/ },
  // The bell's popover, a menu holding a list and the settings' button.
  { issue: 600, rule: "aria-required-children", element: /role="menu" aria-label="Notificações"/ },
  // Muted text and the stock labels on the warn and danger rows' tints.
  {
    issue: 601,
    rule: "color-contrast",
    element: /data-testid="(common\.table-title\.(code|details)|inventory\.inventory-tab\.quantity\.tag)"/,
  },
  // The Catalog's tree items, whose text holds their branch.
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
