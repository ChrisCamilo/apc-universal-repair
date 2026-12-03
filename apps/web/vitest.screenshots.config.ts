import { MIN_DESKTOP_HEIGHT, MIN_DESKTOP_WIDTH } from '@apc/ui-spec/screens'
import { defineConfig } from 'vitest/config'
import vitestConfig from './vitest.config.ts'

// The base components' screenshot tests (src/**/*.screenshot.test.tsx), apart from the component tests: their
// references are Linux images made in Playwright's image, so they run there, on CI (docs/testing.md), never in
// `pnpm test` on another system. The page is the minimum desktop size, which fits every story. The include and exclude
// replace the component tests' instead of adding to them, as mergeConfig would.

const { test } = vitestConfig

export default defineConfig({
  ...vitestConfig,
  test: {
    ...test,
    include: ['src/**/*.screenshot.test.tsx'],
    exclude: [],
    browser: { ...test?.browser, viewport: { width: MIN_DESKTOP_WIDTH, height: MIN_DESKTOP_HEIGHT } },
  },
})
