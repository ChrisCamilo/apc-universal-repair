import { composeStory, type Meta, type StoryObj } from '@storybook/react-vite'
import { MODES, STYLES } from '@apc/tokens/theme'
import { expect, test } from 'vitest'
import { type Locator } from 'vitest/browser'
import { render, type RenderResult } from 'vitest-browser-react'
import preview from '../.storybook/preview.tsx'

// The base components' screenshot tests (*.screenshot.test.tsx), which vitest.screenshots.config.ts runs: a story of
// the component, in each style and mode, compared with its reference image in __screenshots__ beside the test. The
// story renders as in Storybook, with its preview's theme, fonts and decorators, so the screenshots and the stories
// show the same thing. The references are Linux images, made in Playwright's image as CI runs it (docs/testing.md).

/** What a screenshot test opens before the screenshot, and the element it takes. */
type Shot = {
  /** Opens what the story doesn't show at first, such as a dialog behind its button. */
  open?: (screen: RenderResult) => Promise<void>
  /** The element to take; the story's whole render by default. */
  element?: (screen: RenderResult) => Locator
}

/**
 * Compares a story of a component with its reference image in every style and mode, one test each.
 * @param name What the story shows, in the plural, for the test's title, e.g. "buttons".
 * @param stories The component's stories module.
 * @param story The story's name in it, e.g. "States".
 * @param shot What to open first and which element to take.
 */
export function screenshotInEveryTheme<Stories extends { default: Meta }>(
  name: string,
  stories: Stories,
  story: Exclude<keyof Stories, 'default'> & string,
  shot: Shot = {},
): void {
  for (const style of STYLES) {
    for (const mode of MODES) {
      test(`Web: ${name} look as their reference in ${style}/${mode}`, async () => {
        const Story = composeStory(stories[story] as StoryObj, stories.default, { ...preview, initialGlobals: { style, mode } })
        const screen = await render(
          <div data-testid="screenshot" className="w-fit bg-canvas">
            <Story />
          </div>,
        )
        await shot.open?.(screen)
        await document.fonts.ready
        const element = shot.element?.(screen) ?? screen.getByTestId('screenshot')
        await expect.element(element).toMatchScreenshot(`${story}-${style}-${mode}`)
      })
    }
  }
}
