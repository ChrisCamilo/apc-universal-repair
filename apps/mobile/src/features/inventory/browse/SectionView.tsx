import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { rowChecks, titleCheck } from '@apc/domain/item-checks';
import { MAX_QUANTITY, NOT_APPLICABLE } from '@apc/domain/items';
import { SECTION_POSITIONS, sectionName, sectionRowTint, type ItemSection, type SectionRow } from '@apc/domain/item-sections';
import type { Locale } from '@apc/domain/locale';
import { minusIcon, plusIcon } from '@apc/tokens/icons';
import { useLocale } from '../../../app/locale';
import { BackButton } from '../../../components/BackButton';
import { DataTable, RowAction } from '../../../components/DataTable';
import { CardTitle, StockQuantity } from './ItemCard';
import { SectionSwatch } from './SectionSwatch';
import { useStyles } from './SectionView.styles';

// The Inventory by section (docs/specs/inventory-by-section.md), which the tab shows in place of its list, the same as
// the web's on a phone. The sections are a list of rows, in section order, each with its swatch, its name and its
// counts; a row opens the section as a screen of its own, which the ← and Android's back leave. There its parts are
// cards, one per brand: the name, the code and, whole however long, the description, the part brand, the color and the
// position, with its quantity between its − and +, which add or take one piece, can't pass 0 or MAX_QUANTITY and are
// named for the part; the quantity is read out as it changes. A card is tinted by its own quantity, and a tap on it
// opens the item's details on that brand, while one on or around the − and + doesn't. A search shows the parts found as
// cards, each with its section's swatch and name, in place of the sections. Only the first cards are drawn, up to a
// limit the tab raises as the list scrolls near its end, so a long section opens as fast as a short one; the counts are
// of every part. A card's value still to check is in the danger color, and a line under its details says which are.

type SectionViewProps = {
  /** The sections on screen, from itemSections, in section order. */
  sections: ItemSection[];
  /** The section open as a screen of its own, by key, or null for the list of sections. */
  openKey: string | null;
  /** Opens a section, or goes back to the list of sections with null. */
  onOpenKeyChange: (key: string | null) => void;
  /** How many cards are drawn at most. */
  limit: number;
  /** Opens an item's details on one of its brands. */
  onOpen: (row: SectionRow) => void;
  /** Takes a piece out of a row (-1) or puts one in (1). */
  onStep: (row: SectionRow, delta: number) => void;
  /** Whether a search is typed, which shows the parts found, not the sections. */
  searching: boolean;
  /** Shown when no section has a row: the stock is empty, or the search and the filters leave nothing. */
  empty: ReactNode;
};
type SectionCardsProps = Pick<SectionViewProps, 'limit' | 'onOpen' | 'onStep'> & {
  /** The list's accessible name. */
  label: string;
  rows: SectionRow[];
  /** The section of each row, where the cards come from more than one: their swatch and name come first. */
  sectionOf?: (row: SectionRow) => ItemSection;
};

/**
 * Builds a card's columns: its section's swatch, where the cards come from more than one, its title and its quantity.
 * @param locale The language.
 * @param onStep Takes a piece out of a row or puts one in.
 * @param sectionOf Finds a row's section, to show it.
 * @returns The columns.
 */
function cardColumns(
  locale: Locale,
  onStep: SectionViewProps['onStep'],
  sectionOf: SectionCardsProps['sectionOf'],
): ComponentProps<typeof DataTable<SectionRow>>['columns'] {
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections;
  const title = {
    key: 'name',
    header: texts.columns.name,
    card: 'main' as const,
    cell: (row: SectionRow) => <CardTitle wrap name={row.item.name} code={row.brand.code} details={cardDetails(row, locale, sectionOf?.(row))} check={titleCheck(rowChecks(row), 'name', locale)} />,
  };
  const quantity = {
    key: 'quantity',
    header: texts.columns.quantity,
    card: 'end' as const,
    cell: (row: SectionRow) => <Steps row={row} onStep={(delta) => onStep(row, delta)} />,
  };
  if (!sectionOf) {
    return [title, quantity];
  }
  return [{ key: 'section', header: texts.bar, card: 'thumb', cell: (row) => <SectionSwatch section={sectionOf(row)} /> }, title, quantity];
}

/**
 * Writes a card's details line: the section, where the cards come from more than one, then the description, the part
 * brand, the color and the position, each left out when it doesn't apply.
 * @param row The row.
 * @param locale The language.
 * @param section The row's section, to name it first.
 * @returns E.g. "Seção 10 · 2004/2010 · DTS · PRETO · D/T".
 */
function cardDetails({ item, brand }: SectionRow, locale: Locale, section?: ItemSection): string {
  return [
    section && sectionName(section, locale),
    item.description,
    brand.partBrand,
    brand.color === NOT_APPLICABLE ? null : brand.color,
    item.position === NOT_APPLICABLE ? null : SECTION_POSITIONS[item.position],
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Writes what a section's row and header count: its rows and pieces, and how many rows it has in all when some are left
 * out.
 * @param section The section.
 * @param locale The language.
 * @returns E.g. "5 itens · 6 peças", or "2 de 5 itens · 3 peças".
 */
function sectionCounts(section: ItemSection, locale: Locale): string {
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections;
  return section.rows.length < section.total
    ? texts.partial(section.rows.length, section.total, section.pieces)
    : texts.counts(section.rows.length, section.pieces);
}

/** The stock by section: the sections, one of them open, or the parts a search finds. */
export function SectionView({ sections, openKey, onOpenKeyChange, limit, onOpen, onStep, searching, empty }: SectionViewProps) {
  const { locale } = useLocale();
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections;
  const { styles, ids } = useStyles();
  const open = searching ? undefined : sections.find((section) => section.key === openKey);
  const opened = open !== undefined;

  // Android's back leaves the section open, as the ← does.
  useEffect(() => {
    if (!opened) {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onOpenKeyChange(null);
      return true;
    });
    return () => subscription.remove();
  }, [opened, onOpenKeyChange]);

  if (sections.length === 0) {
    return empty;
  }
  const cards = { limit, onOpen, onStep };
  if (searching) {
    const bySection = new Map(sections.flatMap((section) => section.rows.map((row) => [row.brand.id, section] as const)));
    return (
      <View style={styles.base} testID={ids.base}>
        <SectionCards label={texts.sections} rows={sections.flatMap((section) => section.rows)} sectionOf={(row) => bySection.get(row.brand.id)!} {...cards} />
      </View>
    );
  }
  if (open) {
    const name = sectionName(open, locale);
    return (
      <View style={styles.base} testID={ids.base}>
        <View style={styles.top} testID={ids.top}>
          <BackButton label={texts.back} onPress={() => onOpenKeyChange(null)} />
          <SectionSwatch section={open} />
          <Text accessibilityRole="header" style={styles.heading} testID={ids.heading}>
            {name}
          </Text>
        </View>
        <Text style={styles.counts} testID={ids.counts}>
          {sectionCounts(open, locale)}
        </Text>
        <SectionCards label={texts.table(name)} rows={open.rows} {...cards} />
      </View>
    );
  }
  return (
    <View role="list" accessibilityLabel={texts.bar} style={styles.list} testID={ids.list}>
      {sections.map((section) => (
        <Pressable
          key={section.key}
          accessibilityRole="button"
          onPress={() => onOpenKeyChange(section.key)}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          testID={ids.row}
        >
          <SectionSwatch section={section} />
          <View style={styles.rowText} testID={ids.rowText}>
            <Text style={styles.rowName} testID={ids.rowName}>
              {sectionName(section, locale)}
            </Text>
            <Text style={styles.counts} testID={ids.counts}>
              {sectionCounts(section, locale)}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Parts as cards, one per brand, up to the limit. */
function SectionCards({ label, rows, limit, onOpen, onStep, sectionOf }: SectionCardsProps) {
  const { locale } = useLocale();
  return (
    <DataTable
      label={label}
      columns={cardColumns(locale, onStep, sectionOf)}
      rows={rows.slice(0, limit)}
      rowKey={({ item, brand }) => `${item.id}:${brand.id}`}
      rowStatus={(row) => sectionRowTint(row, locale)}
      onRowOpen={onOpen}
      sort={null}
      onSortChange={() => {}}
      unsortedLabel=""
      sortSelect={false}
      empty={null}
    />
  );
}

/** A row's quantity between its − and +, read out as it changes; a tap around them doesn't open the card. */
function Steps({ row, onStep }: { row: SectionRow; onStep: (delta: number) => void }) {
  const { locale } = useLocale();
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections;
  const { styles, ids } = useStyles();
  const { item, brand } = row;
  const part = `${item.name} ${brand.code}`;
  return (
    <View onStartShouldSetResponder={() => true} style={styles.steps} testID={ids.steps}>
      <RowAction icon={minusIcon} label={texts.decrease(part)} disabled={brand.quantity <= 0} onPress={() => onStep(-1)} />
      <View accessibilityLiveRegion="polite" style={styles.amount} testID={ids.amount}>
        <StockQuantity quantity={brand.quantity} minQuantity={item.minQuantity} tinted={false} check={brand.check?.includes('quantity')} />
      </View>
      <RowAction icon={plusIcon} label={texts.increase(part)} disabled={brand.quantity >= MAX_QUANTITY} onPress={() => onStep(1)} />
    </View>
  );
}
