import type { Ref } from 'react'
import { ICON_SIZES, imageIcon, trashIcon } from '@apc/tokens/icons'
import { checkHolder, checkLabel, itemChecks } from '@apc/domain/item-checks'
import { formatPrice, ITEM_CHECK_FIELDS, NOT_APPLICABLE, QUANTITY_UNIT, type CheckField, type Item, type ItemBrand } from '@apc/domain/items'
import { brandPlaceText, ITEM_NOTE_LABELS, originalCodesText, positionSideText, vehiclesText } from '@apc/domain/item-form'
import { ITEM_PHOTO_LIMIT } from '@apc/domain/photos'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { useLocale, useMessages } from '../../../app/useLocale.ts'
import { CheckMark, CheckValue } from '../../../components/CheckMark'
import { Icon } from '../../../components/Icon'
import { ImageUpload, type UploadPhoto } from '../../../components/ImageUpload'
import { Heading } from '../../../components/Typography'
import { ConfirmButton, type ConfirmButtonProps } from './ConfirmButton.tsx'
import { itemDetails } from './ItemDetails.styles.ts'

// An item's details on a phone, as in the Detalhes mockup, inside the item dialog that fills the screen: the photos of
// every brand, or "Sem fotos"; the category as a chip over the item's name, and its short description under it when it
// has one; the stock and the minimum in two tiles; the vehicles, the material when it has one, the position and side,
// and the original codes; then "Marcas · n" and a card per brand, with its name,
// code, quantity, price and where it is. Opened on a brand, as a brand's row in the desktop list does, its card is
// the one scrolled to. A value still to check shows in danger, and a row for each, with its name, "Conferir" and
// "Conferido", confirms it: the item's own under its description, a brand's at the foot of its card. RemoveItemButton is the red round Excluir at the right of the dialog's title row.

type ItemDetailsProps = Pick<ConfirmButtonProps, 'confirming' | 'onConfirm'> & {
  item: Item
  /** The photos of each brand, in the item's order. */
  photos: UploadPhoto[][]
  /** The id of the brand whose card the details open scrolled to. */
  scrollToBrand?: string
  /** The card of that brand, for the owner to scroll to. */
  brandRef?: Ref<HTMLDivElement>
}

/** Tells whether a field of a brand is still to check. */
function has(brand: ItemBrand, field: CheckField): boolean {
  return brand.check?.includes(field) ?? false
}

export function ItemDetails({ item, photos, scrollToBrand, brandRef, confirming, onConfirm }: ItemDetailsProps) {
  const { classes, ids } = itemDetails()
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale]
  const all = photos.flat()
  const own = itemChecks(item).filter((field) => ITEM_CHECK_FIELDS.includes(field))
  const confirm = { confirming, onConfirm }
  const noCodes = item.originalCodes.length === 0
  const noPlace = item.position === NOT_APPLICABLE && item.side === NOT_APPLICABLE
  return (
    <div className={classes.base()} data-testid={ids.base}>
      {all.length > 0 ? (
        <ImageUpload label={texts.form.photos} photos={all} onPhotosChange={() => {}} limit={ITEM_PHOTO_LIMIT * item.brands.length} readOnly />
      ) : (
        <div className={classes.noPhotos()} data-testid={ids.noPhotos}>
          <Icon icon={imageIcon} size={ICON_SIZES.frame} />
          {texts.details.noPhotos}
        </div>
      )}
      <div className={classes.head()} data-testid={ids.head}>
        <span className={classes.category()} data-testid={ids.category}>
          {item.category}
        </span>
        <Heading level={2} className={classes.name()}>
          <CheckValue check={own.includes('name')}>{item.name}</CheckValue>
        </Heading>
        {item.description && (
          <p className={classes.description()} data-testid={ids.description}>
            <CheckValue check={own.includes('description')}>{item.description}</CheckValue>
          </p>
        )}
        <Checks checks={own.map((field) => ({ field, brandId: checkHolder(item, field) }))} {...confirm} />
      </div>
      <div className={classes.tiles()} data-testid={ids.tiles}>
        <Tile label={texts.details.inStock} value={item.quantity} />
        <Tile label={texts.details.minimum} value={item.minQuantity} />
      </div>
      <dl className={classes.list()} data-testid={ids.list}>
        <Detail term={texts.details.vehicles} value={vehiclesText(item, locale)} />
        {item.material && <Detail term={ITEM_NOTE_LABELS[locale].material} value={item.material} />}
        <Detail term={texts.details.positionSide} value={positionSideText(item, locale)} none={noPlace} />
        <Detail term={texts.details.originalCodes} value={originalCodesText(item, locale)} none={noCodes} />
      </dl>
      <Heading level={3} className={classes.brands()}>
        {texts.details.brands(item.brands.length)}
      </Heading>
      {item.brands.map((brand) => (
        <div
          key={brand.id}
          ref={brand.id === scrollToBrand ? brandRef : undefined}
          role="group"
          aria-label={brand.partBrand}
          className={classes.brand()}
          data-testid={ids.brand}
        >
          <span className={classes.brandName()} data-testid={ids.brandName}>
            <CheckValue check={has(brand, 'partBrand')}>{brand.partBrand}</CheckValue>
          </span>
          <span className={classes.brandQuantity()} data-testid={ids.brandQuantity}>
            <CheckValue check={has(brand, 'quantity')}>{brand.quantity}</CheckValue>{' '}
            <span className={classes.unit()} data-testid={ids.unit}>
              {QUANTITY_UNIT[locale]}
            </span>
          </span>
          <span className={classes.code()} data-testid={ids.code}>
            <CheckValue check={has(brand, 'code')}>{brand.code}</CheckValue>
          </span>
          <span className={classes.price()} data-testid={ids.price}>
            {formatPrice(brand.unitPriceCents, locale)}
          </span>
          <span className={classes.place()} data-testid={ids.place}>
            <CheckValue check={has(brand, 'color') || has(brand, 'location')}>{brandPlaceText(brand, locale)}</CheckValue>
          </span>
          <Checks checks={(brand.check ?? []).filter((field) => !ITEM_CHECK_FIELDS.includes(field)).map((field) => ({ field, brandId: brand.id }))} {...confirm} />
        </div>
      ))}
    </div>
  )
}

/** A row for each field to check: its name, "Conferir" and "Conferido"; nothing for none. */
function Checks({ checks, ...confirm }: { checks: { brandId: string; field: CheckField }[] } & Pick<ConfirmButtonProps, 'confirming' | 'onConfirm'>) {
  const { classes, ids } = itemDetails()
  const { locale } = useLocale()
  if (checks.length === 0) {
    return null
  }
  return (
    <ul className={classes.checks()} data-testid={ids.checks}>
      {checks.map((check) => (
        <li key={check.field} className={classes.check()} data-testid={ids.check}>
          {checkLabel(check.field, locale)}
          <CheckMark>{INVENTORY_SCREEN_TEXTS[locale].checks.mark}</CheckMark>
          <span className={classes.checkAction()} data-testid={ids.checkAction}>
            <ConfirmButton {...check} {...confirm} />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** The red round Excluir at the right of the details' title row, which asks to confirm deleting the item. */
export function RemoveItemButton({ onClick }: { onClick: () => void }) {
  const { classes, ids } = itemDetails()
  const texts = useMessages(INVENTORY_SCREEN_TEXTS).details
  return (
    <button
      type="button"
      aria-label={texts.remove}
      className={classes.remove()}
      data-testid={ids.remove}
      data-tour="form-delete"
      onClick={onClick}
    >
      <Icon icon={trashIcon} size={ICON_SIZES.thumbnail} />
    </button>
  )
}

/** A tile of the stock: its label over its number and unit. */
function Tile({ label, value }: { label: string; value: number }) {
  const { classes, ids } = itemDetails()
  const { locale } = useLocale()
  return (
    <div className={classes.tile()} data-testid={ids.tile}>
      <span className={classes.tileLabel()} data-testid={ids.tileLabel}>
        {label}
      </span>
      <span className={classes.tileValue()} data-testid={ids.tileValue}>
        {value}{' '}
        <span className={classes.unit()} data-testid={ids.unit}>
          {QUANTITY_UNIT[locale]}
        </span>
      </span>
    </div>
  )
}

/** A line of the details' list: its term and its value, muted when the item has none. */
function Detail({ term, value, none = false }: { term: string; value: string; none?: boolean }) {
  const { classes, ids } = itemDetails({ none })
  return (
    <>
      <dt className={classes.term()} data-testid={ids.term}>
        {term}
      </dt>
      <dd className={classes.value()} data-testid={ids.value}>
        {value}
      </dd>
    </>
  )
}
