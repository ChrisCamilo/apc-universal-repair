import { useCallback, useMemo, useState } from 'react';
import type { Item } from '@apc/domain/items';

// Keeps the list's cards in their places while a − or + is tapped. The list is read from the phone's copy, which a tap
// changes at once, so sorted by quantity or narrowed to a stock status a card would move, or go, under the finger. From
// a tap until the order is let go, the items listed then stay in the order they had, each as the copy now holds it, one
// deleted going away and the ones listed since coming after them. A new query (a search, a filter or a sort) lets the
// order go by itself.

/** The items kept in their places, by id, and the query they were listed for. */
type Kept = { query: string; ids: string[] };

/**
 * Lists the items in the order kept, or as the query answers them while none is.
 * @param listed The items the query answers.
 * @param items Every item of the copy.
 * @param query The list's query.
 * @returns The items to show, whether an order is kept, keep to keep the one on screen, and release to let it go.
 */
export function useKeptOrder(listed: Item[], items: Item[], query: string): { shown: Item[]; kept: boolean; keep: () => void; release: () => void } {
  const [held, setHeld] = useState<Kept | null>(null);
  const ids = held?.query === query ? held.ids : null;
  const shown = useMemo(() => {
    if (!ids) {
      return listed;
    }
    const byId = new Map(items.map((item) => [item.id, item]));
    const placed = new Set(ids);
    return [...ids.flatMap((id) => byId.get(id) ?? []), ...listed.filter((item) => !placed.has(item.id))];
  }, [ids, listed, items]);
  const release = useCallback(() => setHeld(null), []);
  return { shown, kept: ids !== null, keep: () => setHeld({ query, ids: shown.map((item) => item.id) }), release };
}
