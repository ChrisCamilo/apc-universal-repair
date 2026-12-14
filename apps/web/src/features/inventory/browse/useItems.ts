import { useEffect, useState } from 'react'
import { apiFetch } from '@apc/domain/auth'
import { itemListResponseSchema, type Item } from '@apc/domain/items'

// Loads the inventory items from the API, every item or the page a list query asks for, and again on reload, e.g.
// after an item is saved; an item the API answered a change of, such as a step of − and +, replaces the one held. The
// list screen loads every item too, so the counter can say how many there are in all and how many are low or out of
// stock, and the filters and the form can offer what is in stock.

/** Where the items request stands: still loading, loaded with its items and how many match in all, or failed. */
export type ItemsState = { status: 'loading' } | { status: 'ready'; items: Item[]; total: number } | { status: 'error' }

/**
 * Fetches the items from GET /items and checks them against the shared schema.
 * @param query List query from itemListQuery; every item when empty.
 * @param enabled Whether to fetch at all; off, the state stays loading.
 * @returns The request's state, with the items once loaded, reload to fetch them again, and replace to swap in an item
 * as the API answered a change of it.
 */
export function useItems(query = '', enabled = true): ItemsState & { reload: () => void; replace: (item: Item) => void } {
  const [state, setState] = useState<ItemsState>({ status: 'loading' })
  // Bumped to fetch the items again; the list keeps showing while the new one comes.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!enabled) {
      return
    }
    const request = new AbortController()
    apiFetch(query ? `/api/items?${query}` : '/api/items', { signal: request.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((body) => setState({ status: 'ready', ...itemListResponseSchema.parse(body) }))
      .catch(() => {
        if (!request.signal.aborted) {
          setState({ status: 'error' })
        }
      })
    return () => request.abort()
  }, [query, enabled, version])

  return {
    ...state,
    reload: () => {
      // After a failure, loading again shows as loading; a loaded list keeps showing while the new one comes.
      setState((current) => (current.status === 'error' ? { status: 'loading' } : current))
      setVersion((count) => count + 1)
    },
    replace: (item) =>
      setState((current) =>
        current.status === 'ready' ? { ...current, items: current.items.map((held) => (held.id === item.id ? item : held)) } : current,
      ),
  }
}
