import { screenshotInEveryTheme } from '../../test-screenshots.tsx'
import * as stories from './Select.stories.tsx'

// Renders the States story (nothing, one and several chosen, a single choice and disabled) in every style and mode
// and compares it with its reference image, so a border, a color, a font or a spacing that changes shows up.
screenshotInEveryTheme('selects', stories, 'States')
