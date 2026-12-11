import { by, element } from 'detox';
import { DEFAULT_LOCALE, type Locale } from '@apc/domain/locale';
import { CONFLICT_MESSAGES } from '@apc/domain/sync-conflicts';

// The conflicts with the computer (src/features/sync/ConflictsDialog.tsx), which the Inventory's "Resolver conflitos"
// opens: a card for each, named after the item and the field.

/**
 * Finds the conflicts' cards.
 * @param locale The language the screen is in.
 * @returns A card by its title, a value it shows, and its "Manter do celular".
 */
export function conflicts(locale: Locale = DEFAULT_LOCALE) {
  // Its title is a heading, which Android has in capitals.
  const card = (title: string) => by.id('inventory.conflicts-dialog.list.card').withDescendant(by.text(title.toLocaleUpperCase(locale)));
  return {
    card: (title: string) => element(card(title)),
    value: (title: string, value: string) => element(by.text(value).withAncestor(card(title))),
    keepMine: (title: string) => element(by.label(CONFLICT_MESSAGES[locale].keepMine.toLocaleUpperCase(locale)).withAncestor(card(title))),
  };
}
