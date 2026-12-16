import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import { ICON_SIZES, imageIcon, trashIcon } from '@apc/tokens/icons';
import { checkHolder, checkLabel, itemChecks } from '@apc/domain/item-checks';
import { formatPrice, ITEM_CHECK_FIELDS, NOT_APPLICABLE, QUANTITY_UNIT, type CheckField, type Item, type ItemBrand } from '@apc/domain/items';
import { brandPlaceText, ITEM_NOTE_LABELS, originalCodesText, positionSideText, vehiclesText } from '@apc/domain/item-form';
import { ITEM_PHOTO_LIMIT } from '@apc/domain/photos';
import { Button } from '../../../components/Button';
import { CheckMark } from '../../../components/CheckMark';
import { Icon } from '../../../components/Icon';
import { ImageUpload, type UploadPhoto } from '../../../components/ImageUpload';
import { useLocale, useMessages } from '../../../app/locale';
import { useTheme } from '../../../app/theme';
import { useStyles } from './ItemDetails.styles';
import { pickPhotos, takePhoto } from '../photos/photos';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';

// An item's details, the same as the web on a phone (the Detalhes mockup), inside the item dialog that fills the
// screen: the photos of every brand, or "Sem fotos"; the category as a chip over the item's name, and its short
// description under it when it has one, and its material among the details; the stock and the
// minimum in two tiles; the vehicles, the position and side, and the original codes; then "Marcas · n" and a card per
// brand, with its name, code, quantity, price and where it is. Opened on a brand, the owner scrolls to its card from
// the layouts it is told. A value still to check is in the danger color, and a row for each, with its name, "Conferir"
// and "Conferido", confirms it: the item's own under its description, a brand's at the foot of its card. RemoveItemButton is the red round Excluir at the right of the dialog's title row.

type ItemDetailsProps = {
  item: Item;
  /** The photos of each brand, in the item's order. */
  photos: UploadPhoto[][];
  /** The id of the brand whose card the details open scrolled to. */
  scrollToBrand?: string;
  /** Tells where the details, the brands' list and that brand's card lay out, each in its parent, to scroll to it. */
  onPlaceBrand?: (part: 'fields' | 'brands' | 'brand', y: number) => void;
  /** Confirms a field to check, held by one of the item's brands. */
  onConfirm: (brandId: string, field: CheckField) => void;
  /** Whether a field is being confirmed, which the others wait for. */
  confirming: boolean;
};
type ChecksProps = Pick<ItemDetailsProps, 'onConfirm' | 'confirming'> & {
  /** The fields to check, each with the brand that holds its mark. */
  checks: { brandId: string; field: CheckField }[];
};

/**
 * Tells whether a field of a brand is still to check.
 * @param brand The brand.
 * @param field The field.
 * @returns True when the brand holds its mark.
 */
function has(brand: ItemBrand, field: CheckField): boolean {
  return brand.check?.includes(field) ?? false;
}

export function ItemDetails({ item, photos, scrollToBrand, onPlaceBrand, onConfirm, confirming }: ItemDetailsProps) {
  const texts = useMessages(INVENTORY_SCREEN_TEXTS);
  const { colors } = useTheme();
  const { locale } = useLocale();
  const { styles, ids } = useStyles();
  const all = photos.flat();
  const own = itemChecks(item).filter((field) => ITEM_CHECK_FIELDS.includes(field));
  const confirm = { onConfirm, confirming };
  /** Tells the owner where a part laid out, when the details open on a brand. */
  const place = (part: 'fields' | 'brands' | 'brand') =>
    scrollToBrand && onPlaceBrand ? (event: LayoutChangeEvent) => onPlaceBrand(part, event.nativeEvent.layout.y) : undefined;
  return (
    <View style={styles.content} testID={ids.content} onLayout={place('fields')}>
      {all.length > 0 ? (
        <ImageUpload
          label={texts.form.photos}
          photos={all}
          onPhotosChange={() => {}}
          limit={ITEM_PHOTO_LIMIT * item.brands.length}
          onPick={pickPhotos}
          onTake={takePhoto}
          readOnly
        />
      ) : (
        <View style={styles.noPhotos} testID={ids.noPhotos}>
          <Icon icon={imageIcon} size={ICON_SIZES.frame} color={colors.textMuted} />
          <Text style={styles.noPhotosLabel} testID={ids.noPhotosLabel}>
            {texts.details.noPhotos}
          </Text>
        </View>
      )}
      <View style={styles.head} testID={ids.head}>
        <Text style={styles.category} testID={ids.category}>
          {item.category}
        </Text>
        <Text accessibilityRole="header" style={[styles.name, own.includes('name') && styles.checkValue]} testID={ids.name}>
          {item.name}
        </Text>
        {item.description && (
          <Text style={[styles.description, own.includes('description') && styles.checkValue]} testID={ids.description}>
            {item.description}
          </Text>
        )}
        <Checks checks={own.map((field) => ({ field, brandId: checkHolder(item, field) }))} {...confirm} />
      </View>
      <View style={styles.tiles} testID={ids.tiles}>
        <Tile label={texts.details.inStock} value={item.quantity} />
        <Tile label={texts.details.minimum} value={item.minQuantity} />
      </View>
      <View style={styles.list} testID={ids.list}>
        <Detail term={texts.details.vehicles} value={vehiclesText(item, locale)} />
        {item.material && <Detail term={ITEM_NOTE_LABELS[locale].material} value={item.material} />}
        <Detail
          term={texts.details.positionSide}
          value={positionSideText(item, locale)}
          none={item.position === NOT_APPLICABLE && item.side === NOT_APPLICABLE}
        />
        <Detail term={texts.details.originalCodes} value={originalCodesText(item, locale)} none={item.originalCodes.length === 0} />
      </View>
      <Text accessibilityRole="header" style={styles.brandsTitle} testID={ids.brandsTitle}>
        {texts.details.brands(item.brands.length)}
      </Text>
      <View style={styles.brands} testID={ids.brands} onLayout={place('brands')}>
        {item.brands.map((brand) => (
          <View
            key={brand.id}
            role="group"
            accessibilityLabel={brand.partBrand}
            onLayout={brand.id === scrollToBrand ? place('brand') : undefined}
            style={styles.brand}
            testID={ids.brand}
          >
            <View style={styles.brandRow} testID={ids.brandRow}>
              <Text style={[styles.brandName, has(brand, 'partBrand') && styles.checkValue]} testID={ids.brandName}>
                {brand.partBrand}
              </Text>
              <Text style={[styles.brandQuantity, has(brand, 'quantity') && styles.checkValue]} testID={ids.brandQuantity}>
                {brand.quantity}{' '}
                <Text style={styles.unit} testID={ids.unit}>
                  {QUANTITY_UNIT[locale]}
                </Text>
              </Text>
            </View>
            <View style={styles.brandRow} testID={ids.brandRow}>
              <Text style={[styles.code, has(brand, 'code') && styles.checkValue]} testID={ids.code}>
                {brand.code}
              </Text>
              <Text style={styles.price} testID={ids.price}>
                {formatPrice(brand.unitPriceCents, locale)}
              </Text>
            </View>
            <Text style={[styles.place, (has(brand, 'color') || has(brand, 'location')) && styles.checkValue]} testID={ids.place}>
              {brandPlaceText(brand, locale)}
            </Text>
            <Checks checks={(brand.check ?? []).filter((field) => !ITEM_CHECK_FIELDS.includes(field)).map((field) => ({ field, brandId: brand.id }))} {...confirm} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** The red round Excluir at the right of the details' title row, which asks to confirm deleting the item. */
export function RemoveItemButton({ onPress }: { onPress: () => void }) {
  const { colors } = useTheme();
  const texts = useMessages(INVENTORY_SCREEN_TEXTS).details;
  const { styles, ids } = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texts.remove}
      onPress={onPress}
      style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
      testID={ids.remove}
    >
      <Icon icon={trashIcon} size={ICON_SIZES.thumbnail} color={colors.onDanger} />
    </Pressable>
  );
}

/** A row for each field to check: its name, "Conferir" and "Conferido"; nothing for none. */
function Checks({ checks, onConfirm, confirming }: ChecksProps) {
  const { styles, ids } = useStyles();
  const { locale } = useLocale();
  const texts = INVENTORY_SCREEN_TEXTS[locale].checks;
  return checks.length === 0 ? null : (
    <View style={styles.checks} testID={ids.checks}>
      {checks.map(({ brandId, field }) => (
        <View key={field} style={styles.check} testID={ids.check}>
          <Text style={styles.checkName} testID={ids.checkName}>
            {checkLabel(field, locale)}
          </Text>
          <CheckMark>{texts.mark}</CheckMark>
          <View style={styles.checkAction} testID={ids.checkAction}>
            <Button variant="secondary" size="sm" label={texts.confirmField(checkLabel(field, locale))} disabled={confirming} onPress={() => onConfirm(brandId, field)}>
              {texts.confirm}
            </Button>
          </View>
        </View>
      ))}
    </View>
  );
}

/** A tile of the stock: its label over its number and unit. */
function Tile({ label, value }: { label: string; value: number }) {
  const { styles, ids } = useStyles();
  const { locale } = useLocale();
  return (
    <View style={styles.tile} testID={ids.tile}>
      <Text style={styles.tileLabel} testID={ids.tileLabel}>
        {label}
      </Text>
      <Text style={styles.tileValue} testID={ids.tileValue}>
        {value}{' '}
        <Text style={styles.unit} testID={ids.unit}>
          {QUANTITY_UNIT[locale]}
        </Text>
      </Text>
    </View>
  );
}

/** A line of the details' list: its term and its value, muted when the item has none. */
function Detail({ term, value, none = false }: { term: string; value: string; none?: boolean }) {
  const { styles, ids } = useStyles();
  return (
    <View style={styles.line} testID={ids.line}>
      <Text style={styles.term} testID={ids.term}>
        {term}
      </Text>
      <Text style={[styles.value, none && styles.valueNone]} testID={ids.value}>
        {value}
      </Text>
    </View>
  );
}
