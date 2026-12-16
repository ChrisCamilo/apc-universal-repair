import { scales } from '@apc/tokens/theme';
import { createStyles } from '../../styles/createStyles';
import { displayLabel } from '../../styles/shared';

// The look of the mark of a value still to check, the same as the web: a small pill framed in the danger color, which
// the value beside it takes too, so it doesn't rely on the color alone.

/** The mark's text, in px (11px on the web). */
const MARK_SIZE = 11;

/** The "Conferir" mark. */
export const useStyles = createStyles('common.check-mark', { mark: '' }, (theme) => ({
  mark: {
    ...displayLabel(theme, 'xs'),
    flexShrink: 0,
    fontSize: MARK_SIZE,
    letterSpacing: theme.displayTracking * MARK_SIZE,
    color: theme.colors.danger,
    overflow: 'hidden',
    borderWidth: scales.hairline,
    borderColor: theme.colors.danger,
    borderRadius: scales.radiusPill,
    paddingHorizontal: scales.space.s2,
    paddingVertical: scales.hairline,
  },
}));
