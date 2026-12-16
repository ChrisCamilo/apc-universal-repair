import { scales } from '@apc/tokens/theme';
import { createStyles } from '../../../styles/createStyles';

// The look of the sheet that prints the sections as cards: the sections to choose (see SectionPicker), inside the
// bottom sheet's margins.

/** The sheet's body. */
export const useStyles = createStyles('inventory.print-cards-dialog', { base: '' }, () => ({
  base: { paddingHorizontal: scales.space.s4, paddingBottom: scales.space.s4 },
}));
