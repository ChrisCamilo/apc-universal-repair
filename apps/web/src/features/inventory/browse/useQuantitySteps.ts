import { useRef, useState } from 'react'
import { apiFetch } from '@apc/domain/auth'
import { itemSchema, type Item, type ItemBrand } from '@apc/domain/items'
import { API_BASE } from '../../../app/api.ts'

// The − and + of the list and of the view by section (docs/specs/inventory-by-section.md, "Quantity, in detail"). A tap
// shows at once: it counts among the brand's steps not yet saved, which steppedStock adds to the stock. Each brand
// sends its taps to POST /items/:id/brands/:brandId/quantity one at a time, in the order they were made, so none is
// lost however fast they come; different brands send theirs independently. A step saved hands the item the API answered
// to the owner and leaves the steps not yet saved. A step the API refuses, or can't be reached for, undoes it and the
// brand's taps queued after it, which are never sent, and tells the owner, who loads the stock again to show what the
// server holds.

/** A brand's queue: the taps being sent, one after another, and the round they belong to, which a failure ends. */
type Queue = { sending: Promise<void>; round: number }

/**
 * Sends the taps of − and + of each brand in order, showing them at once.
 * @param onSaved Takes the item as the API answered a step, to replace the one held.
 * @param onFailed Called when a step was refused or couldn't be sent, with the item and brand it was for.
 * @returns The steps not yet saved, by brand id, and step to tap − (-1) or + (1) on a brand.
 */
export function useQuantitySteps(
  onSaved: (item: Item) => void,
  onFailed: (item: Item, brand: ItemBrand) => void,
): { steps: ReadonlyMap<string, number>; step: (item: Item, brand: ItemBrand, delta: number) => void } {
  const [steps, setSteps] = useState<ReadonlyMap<string, number>>(new Map())
  const queues = useRef(new Map<string, Queue>())

  /** Adds pieces to a brand's steps not yet saved, or forgets them all with null. */
  const move = (brandId: string, delta: number | null) =>
    setSteps((current) => {
      const next = new Map(current)
      const moved = delta === null ? 0 : (current.get(brandId) ?? 0) + delta
      if (moved === 0) {
        next.delete(brandId)
      } else {
        next.set(brandId, moved)
      }
      return next
    })

  const step = (item: Item, brand: ItemBrand, delta: number) => {
    const queue = queues.current.get(brand.id) ?? { sending: Promise.resolve(), round: 0 }
    const { round } = queue
    move(brand.id, delta)
    const send = async () => {
      if (queue.round !== round) {
        return
      }
      const response = await apiFetch(`${API_BASE}/items/${item.id}/brands/${brand.id}/quantity`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ delta }),
      }).catch(() => null)
      if (response?.ok) {
        onSaved(itemSchema.parse(await response.json()))
        move(brand.id, -delta)
        return
      }
      queue.round += 1
      move(brand.id, null)
      onFailed(item, brand)
    }
    queue.sending = queue.sending.then(send)
    queues.current.set(brand.id, queue)
  }

  return { steps, step }
}
