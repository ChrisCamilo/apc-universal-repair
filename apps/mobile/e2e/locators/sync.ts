import { by, element } from 'detox';
import { DEFAULT_LOCALE, type Locale } from '@apc/domain/locale';
import { CONFLICT_MESSAGES } from '@apc/domain/sync-conflicts';
import { PHONE_TEXTS } from '../../src/app/phoneTexts';

// The conflicts with the computer (src/features/sync/ConflictsDialog.tsx), which the Inventory's "Resolver conflitos"
// opens: a card for each, named after the item and the field. Android lays a card's texts and buttons out beside it,
// in the dialog's body, not inside it, so they are found in the dialog: a test shows one conflict at a time.

/**
 * Finds the conflicts' dialog and its cards.
 * @param locale The language the screen is in.
 * @returns A card by its title, a value the dialog shows, and its "Manter do celular".
 */
export function conflicts(locale: Locale = DEFAULT_LOCALE) {
  const dialog = by.id('common.dialog').and(by.label(PHONE_TEXTS[locale].conflicts.title));
  return {
    card: (title: string) => element(by.id('inventory.conflicts-dialog.list.card').and(by.label(title))),
    value: (value: string) => element(by.text(value).withAncestor(dialog)),
    keepMine: element(by.label(CONFLICT_MESSAGES[locale].keepMine.toLocaleUpperCase(locale)).withAncestor(dialog)),
  };
}
