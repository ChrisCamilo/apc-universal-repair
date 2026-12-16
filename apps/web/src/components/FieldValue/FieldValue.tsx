import { useId, type ReactNode } from 'react'
import { fieldValue } from './FieldValue.styles.ts'
import { CheckMark } from '../CheckMark/CheckMark.tsx'
import { Label } from '../Typography/Typography.tsx'

// A field's value shown for reading, such as the item details: the label on top and the value in a frame the size
// and shape of a TextField, so a details view keeps its form's layout. The frame has the soft hairline and no fill,
// so it reads as text and not as a disabled input. A value too long for the frame ends in an ellipsis and shows in
// full as a tooltip. The label names the value for screen readers. A value to check shows in the danger color, with its
// mark beside the label, and what confirms it beside the frame.

type FieldValueProps = {
  label: string
  value: string
  /** Marks the value as to check, e.g. "Conferir". */
  mark?: string
  /** What confirms a value to check, beside it. */
  action?: ReactNode
}

export function FieldValue({ label, value, mark, action }: FieldValueProps) {
  const labelId = useId()
  const markId = useId()
  const { classes, ids } = fieldValue({ check: Boolean(mark) })
  const frame = (
    <p title={value} className={classes.value()} data-testid={ids.value}>
      {value}
    </p>
  )
  if (mark) {
    return (
      <div role="group" aria-labelledby={labelId} aria-describedby={markId} className={classes.base()} data-testid={ids.base}>
        <div className={classes.head()} data-testid={ids.head}>
          <Label id={labelId}>{label}</Label>
          <span className={classes.mark()} data-testid={ids.mark}>
            <CheckMark id={markId}>{mark}</CheckMark>
          </span>
        </div>
        <div className={classes.row()} data-testid={ids.row}>
          {frame}
          {action}
        </div>
      </div>
    )
  }
  return (
    <div role="group" aria-labelledby={labelId} className={classes.base()} data-testid={ids.base}>
      <Label id={labelId}>{label}</Label>
      {frame}
    </div>
  )
}
