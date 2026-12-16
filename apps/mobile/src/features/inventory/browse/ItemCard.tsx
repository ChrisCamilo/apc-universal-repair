import { Text as RNText, View } from 'react-native';
import type { titleCheck } from '@apc/domain/item-checks';
import { QUANTITY_UNIT, STOCK_STATUS_SHORT, stockStatus } from '@apc/domain/items';
import { NumericReadout, Text } from '../../../components/Typography';
import { useStyles } from '../InventoryTab.styles';
import { useLocale } from '../../../app/locale';

// The parts of an item's card in a list, the Inventory's look: its title, with the item's name, a code and a line of
// details, and its quantity with its stock status under it in its tone, "un.", "Baixo" or "Esgotado". The Inventory's
// list and the Catalog's parts found by code show them. In the Inventory, a value still to check is in the danger
// color, and a line under the details says which are.

type CardTitleProps = {
  /** The item's name. */
  name: string;
  /** The code line, e.g. "N-1210 · Cobreq". */
  code: string;
  /** Where it fits, where it is and its price. */
  details: string;
  /** Writes the name and the details whole, on as many lines as they take, where the card has to show every value. */
  wrap?: boolean;
  /** What of the card is still to check (see titleCheck); none when left out. */
  check?: ReturnType<typeof titleCheck>;
};

/** A card's title: the item's name, its code and its details, each on one line unless they wrap, and what to check. */
export function CardTitle({ name, code, details, wrap = false, check }: CardTitleProps) {
  const { styles, ids } = useStyles();
  return (
    <>
      <RNText numberOfLines={wrap ? undefined : 1} style={[styles.name, check?.title && styles.nameCheck]} testID={ids.name}>
        {name}
      </RNText>
      <NumericReadout tone={check?.code ? 'danger' : 'muted'}>{code}</NumericReadout>
      <Text size="sm" tone="muted" lines={wrap ? undefined : 1}>
        {details}
      </Text>
      {check && (
        <RNText style={styles.check} testID={ids.check}>
          {check.note}
        </RNText>
      )}
    </>
  );
}

type StockQuantityProps = {
  quantity: number;
  minQuantity: number;
  /** Whether it takes the stock status's tone; a brand's quantity doesn't, as the status is the item's. */
  tinted?: boolean;
  /** Whether the quantity is still to check, which takes the danger color. */
  check?: boolean;
};

/** A card's quantity, with its stock status under it in its tone, or only "un." when it isn't tinted. */
export function StockQuantity({ quantity, minQuantity, tinted = true, check = false }: StockQuantityProps) {
  const { locale } = useLocale();
  const { styles, ids } = useStyles();
  const status = tinted ? stockStatus(quantity, minQuantity) : null;
  const tone = status === 'out' ? styles.quantityOut : status === 'low' ? styles.quantityLow : undefined;
  return (
    <View style={styles.quantity} testID={ids.quantity}>
      <RNText style={[styles.quantityValue, tone, check && styles.quantityCheck]} testID={ids.quantityValue}>
        {quantity}
      </RNText>
      <RNText style={[styles.quantityTag, tone]} testID={ids.quantityTag}>
        {status ? STOCK_STATUS_SHORT[locale][status] : QUANTITY_UNIT[locale]}
      </RNText>
    </View>
  );
}
