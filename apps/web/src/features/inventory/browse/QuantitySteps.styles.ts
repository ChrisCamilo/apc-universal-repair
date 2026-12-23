import { recipe, tv } from '../../../styles/tv.ts'

// The look of a quantity between its − and +: the buttons 32px on the desktop and 44px on a phone (see rowAction), the
// number centered between them. With its stock status under it, on a phone's card, the number's room fits every status,
// so the − stays under the finger as "un." becomes "Baixo". A total, which has no buttons, keeps their room at its
// sides, so its number lines up with the others in the column.

/** A quantity between its − and +, or a total. */
export const quantitySteps = recipe(
  'inventory.quantity-steps',
  tv({
    slots: {
      base: 'inline-flex items-center justify-end gap-1',
      amount: 'min-w-8 text-center',
    },
    variants: {
      tinted: { true: { amount: 'max-card:min-w-16 max-card:*:justify-items-center' } },
      total: { true: { base: 'px-9 max-card:px-12' } },
    },
  }),
  { base: '', amount: 'amount' },
)
