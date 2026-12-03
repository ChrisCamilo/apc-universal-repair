import { screenshotInEveryTheme } from '../../test-screenshots.tsx'
import * as stories from './Button.stories.tsx'

// Renders the States story (each variant at rest, disabled and busy) in every style and mode and compares it with its
// reference image, so a border, a glow, a font or a spacing that changes shows up.
screenshotInEveryTheme('buttons', stories, 'States')
