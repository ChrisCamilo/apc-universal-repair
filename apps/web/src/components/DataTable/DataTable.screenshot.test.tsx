import { screenshotInEveryTheme } from '../../test-screenshots.tsx'
import * as stories from './DataTable.stories.tsx'

// Renders the Inventory story (a table of items, with photos and rows below their minimum and out of stock) in every
// style and mode and compares it with its reference image, so a border, a color, a font or a spacing that changes
// shows up.
screenshotInEveryTheme('table rows', stories, 'Inventory')
