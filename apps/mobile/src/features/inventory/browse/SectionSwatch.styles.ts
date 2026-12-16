import type { ViewStyle } from 'react-native';
import { SECTION_TEXT_COLOR } from '@apc/domain/item-sections';
import { scales } from '@apc/tokens/theme';
import { fontFamily } from '../../../app/theme';
import { createStyles } from '../../../styles/createStyles';

// The look of a section's swatch, the same as the web's: the number in white, 20px and bold, on a 36px square of the
// section's color, so it reads at 3:1 on every hue; a long number widens it. The color is a runtime value, which
// swatchColor paints. The number is in the style's display face, as the phone carries no bold of the mono one.

/** The swatch's height, and its width until a long number widens it, in px (size-9 on the web). */
export const SWATCH_SIZE = scales.space.s1 * 9;

/** A section's swatch: its square and its number. */
export const useStyles = createStyles('inventory.section-swatch', { base: '', label: 'label' }, (theme) => ({
  base: {
    height: SWATCH_SIZE,
    minWidth: SWATCH_SIZE,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scales.space.s1 * 1.5,
    borderRadius: theme.radiusTile,
  },
  label: { fontFamily: fontFamily(theme.displayFont, 700), fontSize: scales.fontSize.xl, color: SECTION_TEXT_COLOR },
}));

/**
 * Paints a section's swatch with its color, whatever the style and mode.
 * @param color The section's color, from sectionColor.
 * @returns The swatch's background.
 */
export function swatchColor(color: string): ViewStyle {
  return { backgroundColor: color };
}
