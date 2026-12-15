import { Text as RNText, View } from 'react-native';
import { QUANTITY_UNIT, STOCK_STATUS_SHORT, stockStatus } from '@apc/domain/items';
import { NumericReadout, Text } from '../../../components/Typography';
import { useStyles } from '../InventoryTab.styles';
import { useLocale } from '../../../app/locale';

// The parts of an item's card in a list, the Inventory's look: its title, with the item's name, a code and a line of
// details, and its quantity with its stock status under it in its tone, "un.", "Baixo" or "Esgotado". The Inventory's
// list and the Catalog's parts found by code show them.

type CardTitleProps = {
  /** The item's name. */
  name: string;
  /** The code line, e.g. "N-1210 · Cobreq". */
  code: string;
  /** Where it fits, where it is and its price. */
  details: string;
  /** Writes the name and the details whole, on as many lines as they take, where the card has to show every value. */
  wrap?: boolean;
};

/** A card's title: the item's name, its code and its details, each on one line unless they wrap. */
export function CardTitle({ name, code, details, wrap = false }: CardTitleProps) {
  const { styles, ids } = useStyles();
  return (
    <>
      <RNText numberOfLines={wrap ? undefined : 1} style={styles.name} testID={ids.name}>
        {name}
      </RNText>
      <NumericReadout tone="muted">{code}</NumericReadout>
      <Text size="sm" tone="muted" lines={wrap ? undefined : 1}>
        {details}
      </Text>
    </>
  );
}

type StockQuantityProps = {
  quantity: number;
  minQuantity: number;
  /** Whether it takes the stock status's tone; a brand's quantity doesn't, as the status is the item's. */
  tinted?: boolean;
};

/** A card's quantity, with its stock status under it in its tone, or only "un." when it isn't tinted. */
export function StockQuantity({ quantity, minQuantity, tinted = true }: StockQuantityProps) {
  const { locale } = useLocale();
  const { styles, ids } = useStyles();
  const status = tinted ? stockStatus(quantity, minQuantity) : null;
  const tone = status === 'out' ? styles.quantityOut : status === 'low' ? styles.quantityLow : undefined;
  return (
    <View style={styles.quantity} testID={ids.quantity}>
      <RNText style={[styles.quantityValue, tone]} testID={ids.quantityValue}>
        {quantity}
      </RNText>
      <RNText style={[styles.quantityTag, tone]} testID={ids.quantityTag}>
        {status ? STOCK_STATUS_SHORT[locale][status] : QUANTITY_UNIT[locale]}
      </RNText>
    </View>
  );
}
