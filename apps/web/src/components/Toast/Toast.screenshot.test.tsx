import { screenshotInEveryTheme } from '../../test-screenshots.tsx'
import * as stories from './Toast.stories.tsx'

// Renders the Kinds story (a success, an error, a warning and an info toast) in every style and mode and compares it
// with its reference image, so a border, a color, a font or a spacing that changes shows up.
screenshotInEveryTheme('toasts', stories, 'Kinds')
