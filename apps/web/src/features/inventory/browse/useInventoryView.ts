import { useState } from 'react'
import { INVENTORY_VIEW_KEY, inventoryView, type InventoryView } from '@apc/domain/item-sections'
import { readStored, writeStored } from '../../../app/storage.ts'

// The Inventory's view this device shows, the list or the stock by section, remembered on it as the hidden columns
// are: the list until "Por seção" is chosen.

/**
 * Holds the Inventory's view, and remembers it on the device.
 * @returns The view and the setter that also saves it.
 */
export function useInventoryView(): [InventoryView, (view: InventoryView) => void] {
  const [view, setView] = useState(() => inventoryView(readStored(INVENTORY_VIEW_KEY)))
  const choose = (next: InventoryView) => {
    setView(next)
    writeStored(INVENTORY_VIEW_KEY, next)
  }
  return [view, choose]
}
