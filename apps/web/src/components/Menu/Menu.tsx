import { useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { chevronIcon, ICON_SIZES, type IconShape } from '@apc/tokens/icons'
import { CONTROLS } from '../Dialog/Dialog.tsx'
import { Icon } from '../Icon/Icon.tsx'
import { menu as menuRecipe, menuHeader, menuItem, menuLabel, userBadge } from './Menu.styles.ts'
import { MenuContext, useMenu } from './menuContext.ts'
import { usePresence } from '../usePresence.ts'

// A dropdown menu, such as the Dashboard's user menu: a trigger button and a popover anchored under it.
// Up/Down (and Home/End) move between the items; checkbox and radio items (Switch, Segmented) keep the menu
// open when chosen, and only plain action items (MenuItem) close it. A click outside, Escape or the trigger
// closes the menu and puts the focus back on the trigger. UserBadge is the user menu's trigger content: the
// initials on the accent, drawn by CSS as the user's picture rather than written as text, so the only label on the
// trigger is the username after them, which phones leave out to save room. The popover slides in from the
// trigger and back out, staying inert while it leaves (see usePresence).
// A popover that holds more than actions, such as the bell's list of notifications, opens as a non-modal dialog
// (`popup="dialog"`): the focus starts on its first control and Tab moves through it, its MenuItems are plain
// buttons, and a click outside, Escape or the trigger closes it the same way.

const ITEMS_SELECTOR = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'

type MenuItemProps = {
  /** Runs the action; the menu closes afterwards. */
  onSelect: () => void
  /** Short explanation under the label. */
  description?: string
  /** Icon at the end of the item. */
  icon?: IconShape[]
  children: ReactNode
}
type MenuProps = {
  /** Accessible name of the trigger and the menu, e.g. "Menu do usuário". */
  label: string
  /** Content of the trigger button, e.g. the avatar and the user name. */
  trigger: ReactNode
  /** Side the popover lines up with: the trigger's start or its end (default, for menus on the right). */
  align?: 'start' | 'end'
  /**
   * What the popover lines up with: the trigger (default) or the nearest positioned container, e.g. a header slot that
   * holds several menus, so a menu that isn't at the edge of a phone's screen still opens inside it.
   */
  anchor?: 'trigger' | 'container'
  /** The trigger's look: a pill (default), or a secondary button among the buttons of a toolbar. */
  variant?: 'pill' | 'secondary'
  /** Whether the menu is open, when its owner decides, e.g. to open it from elsewhere; otherwise the menu keeps it. */
  open?: boolean
  /** Called when the menu opens or closes, e.g. to mark what it lists as seen. */
  onOpenChange?: (open: boolean) => void
  /** What the popover is: a menu of actions (default), or a dialog for content besides actions, such as a list. */
  popup?: 'menu' | 'dialog'
  children: ReactNode
  /** Names the trigger for a tutorial to point at. */
  'data-tour'?: string
}

/**
 * Finds the item a navigation key moves to; Up and Down wrap around the ends.
 * @param key Pressed key.
 * @param index Index of the focused item, or -1.
 * @param count Number of items.
 * @returns Index of the item to focus, or null when the key doesn't move between items.
 */
function keyTarget(key: string, index: number, count: number): number | null {
  switch (key) {
    case 'ArrowDown':
      return (index + 1) % count
    case 'ArrowUp':
      return (index - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

export function Menu({
  label,
  trigger,
  align = 'end',
  anchor = 'trigger',
  variant = 'pill',
  open: owned,
  onOpenChange,
  popup = 'menu',
  children,
  'data-tour': tour,
}: MenuProps) {
  const menuId = useId()
  const [kept, setOpen] = useState(false)
  const open = owned ?? kept
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const popover = useRef<HTMLDivElement>(null)
  const { classes, ids } = menuRecipe({ align, anchor, variant, open })
  const { present, leaving } = usePresence(open, popover)

  /** Opens or closes the menu, and says so. */
  const toggle = (next: boolean) => {
    setOpen(next)
    onOpenChange?.(next)
  }

  // Closes the menu on a press outside it, with the latest props.
  const closeOutside = useEffectEvent(() => toggle(false))

  /** Closes the menu and puts the focus back on the trigger. */
  const close = () => {
    toggle(false)
    button.current?.focus()
  }

  /** Moves the focus between a menu's items with the keyboard; Escape closes the menu or the dialog. */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (popup === 'dialog') {
      return
    }
    const items = [...(popover.current?.querySelectorAll<HTMLElement>(ITEMS_SELECTOR) ?? [])]
    const target = keyTarget(event.key, items.indexOf(document.activeElement as HTMLElement), items.length)
    if (target !== null) {
      event.preventDefault()
      items[target].focus()
    }
  }

  // Move the focus to the first item when the menu opens, or to the dialog's first control.
  useEffect(() => {
    if (open) {
      popover.current?.querySelector<HTMLElement>(popup === 'dialog' ? CONTROLS : ITEMS_SELECTOR)?.focus()
    }
  }, [open, popup])

  // A press anywhere outside the menu closes it.
  useEffect(() => {
    if (!open) {
      return
    }
    const pressed = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) {
        closeOutside()
      }
    }
    document.addEventListener('mousedown', pressed)
    return () => document.removeEventListener('mousedown', pressed)
  }, [open])

  return (
    <div ref={root} className={classes.base()} data-testid={ids.base}>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup={popup}
        aria-expanded={open}
        aria-controls={menuId}
        className={classes.trigger()}
        data-testid={ids.trigger}
        data-tour={tour}
        onClick={() => toggle(!open)}
      >
        {trigger}
        <Icon icon={chevronIcon} size={ICON_SIZES.caret} className={classes.chevron()} />
      </button>
      {present && (
        <div
          ref={popover}
          inert={leaving}
          id={menuId}
          role={popup}
          aria-label={label}
          className={classes.popover()}
          data-testid={ids.popover}
          onKeyDown={onKeyDown}
        >
          <MenuContext.Provider value={{ close, popup }}>{children}</MenuContext.Provider>
        </div>
      )}
    </div>
  )
}

/** A menu's header: its title, a subtitle under it, and an action at its end, such as a settings button. */
export function MenuHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const { classes, ids } = menuHeader()
  return (
    <div className={classes.base()} data-testid={ids.base}>
      <div className={classes.text()} data-testid={ids.text}>
        <b className={classes.title()} data-testid={ids.title}>
          {title}
        </b>
        {subtitle && (
          <small className={classes.subtitle()} data-testid={ids.subtitle}>
            {subtitle}
          </small>
        )}
      </div>
      {action}
    </div>
  )
}

export function MenuItem({ onSelect, description, icon, children }: MenuItemProps) {
  const menu = useMenu()
  const { classes, ids } = menuItem()
  // In a dialog, a plain button that Tab reaches; in a menu, an item the arrow keys move to.
  const inMenu = menu?.popup !== 'dialog'
  return (
    <button
      type="button"
      role={inMenu ? 'menuitem' : undefined}
      tabIndex={inMenu ? -1 : undefined}
      className={classes.base()}
      data-testid={ids.base}
      onClick={() => {
        onSelect()
        menu?.close()
      }}
    >
      <span className={classes.text()} data-testid={ids.text}>
        {children}
        {description && (
          <small className={classes.description()} data-testid={ids.description}>
            {description}
          </small>
        )}
      </span>
      {icon && <Icon icon={icon} size={ICON_SIZES.prominent} className={classes.icon()} />}
    </button>
  )
}

export function MenuLabel({ children }: { children: ReactNode }) {
  const { classes, ids } = menuLabel()
  return (
    <p className={classes.base()} data-testid={ids.base}>
      {children}
    </p>
  )
}

export function UserBadge({ initials, name }: { initials: string; name: string }) {
  const { classes, ids } = userBadge()
  return (
    <>
      <span aria-hidden="true" className={classes.initials()} data-testid={ids.initials} data-initials={initials} />
      <span className={classes.name()} data-testid={ids.name}>
        {name}
      </span>
    </>
  )
}
