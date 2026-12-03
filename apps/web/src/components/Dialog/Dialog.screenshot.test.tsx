import { userEvent } from 'vitest/browser'
import { screenshotInEveryTheme } from '../../test-screenshots.tsx'
import * as stories from './Dialog.stories.tsx'

// Renders the Confirm story, opens its dialog from Excluir item, as the story's play does, and compares the dialog
// with its reference image in every style and mode, so its panel, its title, its text or its actions changing shows up.
screenshotInEveryTheme('confirm dialogs', stories, 'Confirm', {
  open: (screen) => userEvent.click(screen.getByRole('button', { name: 'Excluir item' })),
  element: (screen) => screen.getByRole('dialog'),
})
