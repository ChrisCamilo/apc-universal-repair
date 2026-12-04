import type { TestTag } from '@apc/domain/test-tags';

/**
 * Titles a test with its tags after it, as Playwright reports them, so `pnpm test:e2e -t @smoke` runs a subset.
 * @param title The title, with its prefix, e.g. "Mobile: pairs with the server".
 * @param tags Its area tag and the kind tags that apply, from TEST_TAGS.
 * @returns E.g. "Mobile: pairs with the server @auth @smoke".
 */
export function tagged(title: string, ...tags: TestTag[]): string {
  return [title, ...tags].join(' ');
}
