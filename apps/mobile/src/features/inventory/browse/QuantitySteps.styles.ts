import { scales } from '@apc/tokens/theme';
import { createStyles } from '../../../styles/createStyles';

// The look of a quantity between its 44px − and +, the same as the web's on a phone. With the item's stock status under
// it, the number's room fits every status, so the − stays under the finger as "un." becomes "Baixo". A total, which has
// no buttons, keeps their room at its sides, so its number lines up with the other cards'.

/** A quantity between its − and +, or a total. */
export const useStyles = createStyles('inventory.quantity-steps', { base: '', amount: 'amount' }, () => ({
  amount: { minWidth: scales.space.s6, alignItems: 'center' },
  amountTinted: { minWidth: scales.space.s1 * 16 },
  base: { flexDirection: 'row', alignItems: 'center', gap: scales.space.s1 },
  baseTotal: { paddingHorizontal: scales.touch.icon + scales.space.s1 },
}));
