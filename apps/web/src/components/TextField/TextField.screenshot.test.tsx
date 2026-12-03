import { screenshotInEveryTheme } from '../../test-screenshots.tsx'
import * as stories from './TextField.stories.tsx'

// Renders the States story (empty, filled, with help, with an error, disabled, a number, several lines and a search)
// in every style and mode and compares it with its reference image, so a border, a color, a font or a spacing that
// changes shows up.
screenshotInEveryTheme('text fields', stories, 'States')
