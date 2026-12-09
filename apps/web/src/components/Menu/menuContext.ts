import { createContext, useContext } from 'react'

/**
 * The Menu around a control: its close function, and `popup: 'dialog'` when the popover is a dialog rather than a
 * menu, where an action is a plain button.
 */
type MenuState = { close: () => void; popup?: 'menu' | 'dialog' }

/** Set inside an open Menu, so Switch and Segmented render as menu items and actions can close the menu. */
export const MenuContext = createContext<MenuState | null>(null)

/**
 * Reads the Menu around the caller, if any.
 * @returns The menu's close function and popup, or null outside a menu.
 */
export function useMenu(): MenuState | null {
  return useContext(MenuContext)
}
