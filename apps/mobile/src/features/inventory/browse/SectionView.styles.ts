import { scales } from '@apc/tokens/theme';
import { fontFamily, softHairline } from '../../../app/theme';
import { createStyles } from '../../../styles/createStyles';
import { displayLabel } from '../../../styles/shared';

// The look of the Inventory by section, the same as the web's on a phone: the sections as 64px rows on the panel, each
// with its swatch, its name in the display face and its counts in mono; an open section has the back arrow, its swatch
// and its name over its counts and its parts, each quantity between its 44px − and +.

/** A section's row, in px (min-h-16 on the web). */
export const SECTION_ROW_HEIGHT = scales.space.s1 * 16;

/** The Inventory by section: the rows of the sections, an open section's header, and a quantity between its − and +. */
export const useStyles = createStyles(
  'inventory.section-view',
  {
    base: '',
    top: 'top',
    heading: 'top.heading',
    counts: 'counts',
    list: 'list',
    row: 'list.row',
    rowText: 'list.row.text',
    rowName: 'list.row.text.name',
    steps: 'steps',
    amount: 'steps.amount',
  },
  (theme) => ({
    amount: { minWidth: scales.space.s6, alignItems: 'center' },
    base: { gap: scales.space.s3 },
    counts: {
      fontFamily: fontFamily(scales.monoFont),
      fontSize: scales.fontSize.xs,
      fontVariant: ['tabular-nums'],
      color: theme.colors.textMuted,
    },
    heading: { flex: 1, fontFamily: fontFamily(scales.bodyFont, 600), fontSize: scales.fontSize.base, color: theme.colors.text },
    list: { gap: scales.space.s2 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: SECTION_ROW_HEIGHT,
      gap: scales.space.s3,
      paddingHorizontal: scales.space.s3,
      paddingVertical: scales.space.s2,
      borderWidth: scales.hairline,
      borderColor: softHairline(theme),
      borderRadius: theme.radiusTile,
      backgroundColor: theme.colors.panel,
    },
    rowName: displayLabel(theme, 'sm'),
    rowPressed: { borderColor: theme.colors.hairline, backgroundColor: theme.colors.panelRaised },
    rowText: { flex: 1, minWidth: 0, gap: scales.space.s1 / 2 },
    steps: { flexDirection: 'row', alignItems: 'center', gap: scales.space.s1 },
    top: { flexDirection: 'row', alignItems: 'center', gap: scales.space.s3 },
  }),
);
