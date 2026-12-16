import { recipe, tv } from '../../../styles/tv.ts'

// The look of the dialog that prints the sections as cards: the sections to choose (see SectionPicker), inside the
// bottom sheet's own margins on a phone, where "Gerar PDF" fills its footer.

/** The dialog's body, and the phone's button. */
export const printCardsDialog = recipe('inventory.print-cards-dialog', tv({ slots: { base: 'max-card:px-4 max-card:pb-4', submit: 'w-full' } }), {
  base: '',
  submit: 'submit',
})
