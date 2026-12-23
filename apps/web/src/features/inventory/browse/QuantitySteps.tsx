import { itemChecks } from '@apc/domain/item-checks'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { MAX_QUANTITY, type Item, type ItemBrand } from '@apc/domain/items'
import { minusIcon, plusIcon } from '@apc/tokens/icons'
import { useLocale } from '../../../app/useLocale.ts'
import { RowAction } from '../../../components/DataTable'
import { quantitySteps } from './QuantitySteps.styles.ts'
import { StockQuantity } from './StockQuantity.tsx'

// A quantity in the Inventory's list and in its view by section, between a − and a + that take one piece out or put one
// in (see useQuantitySteps): − stops at 0 and + at MAX_QUANTITY, a button held down doesn't repeat, each is named for
// the part, and the quantity is read out as it changes. A step changes one brand, so an item of several brands shows
// its total with no buttons.

type QuantityStepsProps = {
  item: Item
  /** The brand whose quantity it is; without one, the item's total, with no − and +. */
  brand?: ItemBrand
  /** Whether a phone's card takes the item's stock status; a brand among others doesn't, as the status is the item's. */
  tinted?: boolean
  /** Takes a piece out of the brand (-1) or puts one in (1). */
  onStep: (brand: ItemBrand, delta: number) => void
}

export function QuantitySteps({ item, brand, tinted = false, onStep }: QuantityStepsProps) {
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections
  const { classes, ids } = quantitySteps({ tinted, total: !brand })
  if (!brand) {
    return (
      <span className={classes.base()} data-testid={ids.base}>
        <span className={classes.amount()} data-testid={ids.amount}>
          <StockQuantity quantity={item.quantity} minQuantity={item.minQuantity} tinted={tinted} check={itemChecks(item).includes('quantity')} />
        </span>
      </span>
    )
  }
  const part = `${item.name} ${brand.code}`
  return (
    <span className={classes.base()} data-testid={ids.base} onKeyDown={(event) => event.repeat && event.preventDefault()}>
      <RowAction icon={minusIcon} label={texts.decrease(part)} disabled={brand.quantity <= 0} onClick={() => onStep(brand, -1)} />
      <span aria-live="polite" className={classes.amount()} data-testid={ids.amount}>
        <StockQuantity quantity={brand.quantity} minQuantity={item.minQuantity} tinted={tinted} check={brand.check?.includes('quantity')} />
      </span>
      <RowAction icon={plusIcon} label={texts.increase(part)} disabled={brand.quantity >= MAX_QUANTITY} onClick={() => onStep(brand, 1)} />
    </span>
  )
}
