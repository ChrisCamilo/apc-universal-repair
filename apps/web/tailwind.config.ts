import { MIN_DESKTOP_WIDTH } from '@apc/ui-spec/screens'
import { TABLE_CARD_BREAKPOINT } from '@apc/ui-spec/table'

// The breakpoints the layout switches at, from the constants @apc/ui-spec keeps, so the web and its tests use the same
// width: `max-card:` below the width where a table turns its rows into cards, `card:` from it up, and `desktop:` from
// the smallest desktop supported up, where the Inventory's sections stand in two columns. index.css loads this file
// with @config; the colors, fonts and sizes stay in index.css, from the theme tokens.

export default {
  theme: {
    extend: {
      screens: { card: `${TABLE_CARD_BREAKPOINT}px`, desktop: `${MIN_DESKTOP_WIDTH}px` },
    },
  },
}
