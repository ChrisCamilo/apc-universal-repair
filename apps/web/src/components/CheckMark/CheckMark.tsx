import type { ReactNode } from 'react'
import { checkMark } from './CheckMark.styles.ts'

// What shows that a value is still to check, such as a part's code no one has read on the shelf yet: CheckValue paints
// it in the danger color, and CheckMark says it in words beside it. A value with nothing to check is left as it is.

type CheckMarkProps = {
  /** What it says, e.g. "Conferir". */
  children: string
  /** Ties it to the field it is about, through aria-describedby. */
  id?: string
}
type CheckValueProps = {
  /** Whether the value is to check. */
  check: boolean
  children: ReactNode
}

export function CheckMark({ children, id }: CheckMarkProps) {
  const { classes, ids } = checkMark()
  return (
    <span id={id} className={classes.base()} data-testid={ids.base}>
      {children}
    </span>
  )
}

export function CheckValue({ check, children }: CheckValueProps) {
  const { classes, ids } = checkMark()
  return check ? (
    <span className={classes.value()} data-testid={ids.value}>
      {children}
    </span>
  ) : (
    children
  )
}
