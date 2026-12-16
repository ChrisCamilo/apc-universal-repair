import { checkLabel } from '@apc/domain/item-checks'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import type { CheckField } from '@apc/domain/items'
import { useLocale } from '../../../app/useLocale.ts'
import { Button } from '../../../components/Button'

// "Conferido", beside a field still to check in an item's details: it confirms the field, whose name it carries for
// screen readers. While one is being confirmed, the others wait.

/** A field of an item's brand being confirmed. */
export type Confirming = { brandId: string; field: CheckField }
export type ConfirmButtonProps = {
  /** The brand that holds the mark. */
  brandId: string
  field: CheckField
  /** The field being confirmed, if any. */
  confirming: Confirming | null
  onConfirm: (brandId: string, field: CheckField) => void
}

export function ConfirmButton({ brandId, field, confirming, onConfirm }: ConfirmButtonProps) {
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale].checks
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label={texts.confirmField(checkLabel(field, locale))}
      loading={confirming?.brandId === brandId && confirming.field === field}
      disabled={confirming !== null}
      onClick={() => onConfirm(brandId, field)}
    >
      {texts.confirm}
    </Button>
  )
}
