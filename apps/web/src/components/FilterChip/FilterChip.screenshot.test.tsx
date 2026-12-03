import { screenshotInEveryTheme } from '../../test-screenshots.tsx'
import * as stories from './FilterChip.stories.tsx'

// Renders the States story (each chip on and off, in both sizes) in every style and mode and compares it with its
// reference image, so a border, a color, a font or a spacing that changes shows up.
screenshotInEveryTheme('filter chips', stories, 'States')
