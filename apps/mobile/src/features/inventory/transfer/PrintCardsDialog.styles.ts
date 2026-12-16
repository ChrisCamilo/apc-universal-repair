import { scales } from '@apc/tokens/theme';
import { fontFamily, softHairline } from '../../../app/theme';
import { createStyles } from '../../../styles/createStyles';

// The look of the sheet that prints the sections as cards, the same as the web's on a phone: the switch and what will
// be printed, counted in mono, with a line in the warn color when a section is left with no card, on top so a long
// list leaves them in sight; then "Todas" and "Nenhuma" and the sections, each a framed 56px row with a check box, its
// swatch, its name and its count in mono, the frame and the box in the accent once chosen.

/** The check box's side, in px (size-5 on the web). */
const BOX_SIZE = scales.space.s1 * 5;

/** The sheet's body: the counts, and the sections to choose. */
export const useStyles = createStyles(
  'inventory.print-cards-dialog',
  {
    base: '',
    totals: 'totals',
    total: 'totals.total',
    leftOut: 'totals.left-out',
    choices: 'choices',
    sections: 'sections',
    section: 'sections.section',
    box: 'sections.section.box',
    name: 'sections.section.name',
    count: 'sections.section.count',
  },
  (theme) => {
    const mono = { fontFamily: fontFamily(scales.monoFont), fontSize: scales.fontSize.xs, fontVariant: ['tabular-nums' as const], color: theme.colors.textMuted };
    return {
      base: { gap: scales.space.s3, paddingHorizontal: scales.space.s4, paddingBottom: scales.space.s4 },
      box: {
        width: BOX_SIZE,
        height: BOX_SIZE,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: scales.hairline,
        borderColor: theme.colors.hairline,
        borderRadius: scales.space.s1,
      },
      boxOn: { borderColor: theme.colors.accent, backgroundColor: theme.colors.accent },
      choices: { flexDirection: 'row', gap: scales.space.s2 },
      count: { ...mono, flexShrink: 0 },
      leftOut: { ...mono, color: theme.colors.warn },
      name: { flex: 1, fontFamily: fontFamily(scales.bodyFont), fontSize: scales.fontSize.sm, color: theme.colors.text },
      section: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: scales.touch.row,
        gap: scales.space.s3,
        paddingHorizontal: scales.space.s3,
        paddingVertical: scales.space.s1,
        borderWidth: scales.hairline,
        borderColor: softHairline(theme),
        borderRadius: theme.radiusTile,
      },
      sectionOn: { borderColor: theme.colors.accent },
      sectionPressed: { backgroundColor: theme.colors.panelRaised },
      sections: { gap: scales.space.s2 },
      total: mono,
      totals: { gap: scales.space.s1 },
    };
  },
);
