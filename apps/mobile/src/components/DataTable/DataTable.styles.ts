import { scales } from '@apc/tokens/theme';
import { createStyles } from '../../styles/createStyles';
import { softHairline, withAlpha } from '../../app/theme';

// The look of the list of rows on a phone, the same as the web table below the card breakpoint: each row is a card
// (lead | thumbnail | main | end and actions, with a foot at the right under the main cell) on a soft hairline, the
// raised fill while pressed; a row that needs attention (warn or danger) is tinted with a stripe at its start, a
// stronger tint while pressed; a nested row, such as a brand under its item, is indented, inside the box it fades in
// and out in (see DataTable.tsx). The "Ordenar" select takes the place of the header.

/** The width of a tinted row's stripe, in px (the web's spacing × 0.75). */
export const STRIPE_WIDTH = scales.space.s1 * 0.75;
/** A row's action dims to this opacity while disabled, as on the web (disabled:opacity-40). */
export const ACTION_DISABLED_OPACITY = 0.4;
/** A row thumbnail's width and height, in px (size-11 on the web). */
export const THUMB_SIZE = scales.space.s1 * 11;

/** The list: the block, the sort bar, the list, a nested row's fade, a row by tint and press, its status, cells and areas. */
export const useStyles = createStyles(
  'common.data-table',
  {
    base: '',
    sortBar: 'sort-bar',
    sortSelect: 'sort-bar.select',
    table: 'table',
    fade: 'table.fade',
    row: 'table.row',
    status: 'table.row.status',
    main: 'table.row.main',
    foot: 'table.row.main.foot',
    side: 'table.row.side',
    cell: 'table.row.cell',
  },
  (theme) => {
    const { colors } = theme;
    const tint = (tone: 'warn' | 'danger', pressed: boolean) => ({
      borderLeftWidth: STRIPE_WIDTH,
      borderLeftColor: colors[tone],
      backgroundColor: withAlpha(colors[tone], pressed ? scales.statusTint[`${tone}Hover`] : scales.statusTint[tone]),
    });
    return {
      base: { gap: scales.space.s3 },
      cell: {},
      fade: {},
      foot: { alignItems: 'flex-end' },
      main: { flex: 1, minWidth: 0 },
      row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: scales.space.s3,
        paddingVertical: scales.space.s2,
        paddingLeft: scales.space.s2,
        paddingRight: scales.space.s1,
        borderBottomWidth: scales.hairline,
        borderBottomColor: softHairline(theme),
        borderLeftWidth: 0,
        backgroundColor: 'transparent',
      },
      rowDanger: tint('danger', false),
      rowDangerPressed: tint('danger', true),
      rowNested: { paddingLeft: scales.space.s6 },
      rowPressed: { backgroundColor: colors.panelRaised },
      rowWarn: tint('warn', false),
      rowWarnPressed: tint('warn', true),
      side: { alignItems: 'flex-end', gap: scales.space.s1 },
      sortBar: { flexDirection: 'row', alignItems: 'center', gap: scales.space.s2 },
      sortSelect: { flex: 1, minWidth: 0 },
      // Read out, but not shown: the row's status, since its tint alone doesn't reach screen readers.
      status: { position: 'absolute', width: 1, height: 1, overflow: 'hidden' },
      table: {},
    };
  },
);

/**
 * A row's icon action, as big as a finger needs, its icon in the accent or the danger color: the panel fill while
 * pressed, dimmed while disabled.
 */
export const useRowActionStyles = createStyles('common.row-action', { action: '' }, (theme) => ({
  action: {
    width: scales.touch.icon,
    height: scales.touch.icon,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radiusTile,
    backgroundColor: 'transparent',
  },
  actionDisabled: { opacity: ACTION_DISABLED_OPACITY },
  actionPressed: { backgroundColor: theme.colors.panel },
}));

/** A row's thumbnail: a small tile with the photo, or a cube when there is none; the accent frame while pressed. */
export const useThumbnailStyles = createStyles('common.table-thumbnail', { thumbnail: '', image: 'image' }, (theme) => ({
  image: { width: THUMB_SIZE, height: THUMB_SIZE },
  thumbnail: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: scales.hairline,
    borderColor: softHairline(theme),
    borderRadius: theme.radiusTile,
    backgroundColor: theme.colors.panelRaised,
  },
  thumbnailPressed: { borderColor: theme.colors.accent },
}));
