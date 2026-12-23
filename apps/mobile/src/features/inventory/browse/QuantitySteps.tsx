import { View } from 'react-native';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { itemChecks } from '@apc/domain/item-checks';
import { MAX_QUANTITY, type Item, type ItemBrand } from '@apc/domain/items';
import { minusIcon, plusIcon } from '@apc/tokens/icons';
import { useLocale } from '../../../app/locale';
import { RowAction } from '../../../components/DataTable';
import { StockQuantity } from './ItemCard';
import { useStyles } from './QuantitySteps.styles';

// A quantity on a card of the Inventory's list or of its view by section, between a − and a + that take one piece out
// or put one in, the same as the web's: − stops at 0 and + at MAX_QUANTITY, each is named for the part, the quantity is
// read out as it changes, and a tap on or around them doesn't open the card. A step changes one brand, so an item of
// several brands shows its total with no buttons.

type QuantityStepsProps = {
  item: Item;
  /** The brand whose quantity it is; without one, the item's total, with no − and +. */
  brand?: ItemBrand;
  /** Whether it takes the item's stock status; a brand's own card doesn't, as the status is the item's. */
  tinted?: boolean;
  /** Takes a piece out of the brand (-1) or puts one in (1). */
  onStep: (brand: ItemBrand, delta: number) => void;
};

export function QuantitySteps({ item, brand, tinted = false, onStep }: QuantityStepsProps) {
  const { locale } = useLocale();
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections;
  const { styles, ids } = useStyles();
  const amount = [styles.amount, tinted && styles.amountTinted];
  if (!brand) {
    return (
      <View style={[styles.base, styles.baseTotal]} testID={ids.base}>
        <View style={amount} testID={ids.amount}>
          <StockQuantity quantity={item.quantity} minQuantity={item.minQuantity} tinted={tinted} check={itemChecks(item).includes('quantity')} />
        </View>
      </View>
    );
  }
  const part = `${item.name} ${brand.code}`;
  return (
    <View onStartShouldSetResponder={() => true} style={styles.base} testID={ids.base}>
      <RowAction icon={minusIcon} label={texts.decrease(part)} disabled={brand.quantity <= 0} onPress={() => onStep(brand, -1)} />
      <View accessibilityLiveRegion="polite" style={amount} testID={ids.amount}>
        <StockQuantity quantity={brand.quantity} minQuantity={item.minQuantity} tinted={tinted} check={brand.check?.includes('quantity')} />
      </View>
      <RowAction icon={plusIcon} label={texts.increase(part)} disabled={brand.quantity >= MAX_QUANTITY} onPress={() => onStep(brand, 1)} />
    </View>
  );
}
