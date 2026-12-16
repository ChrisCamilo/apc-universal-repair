import { useState } from 'react';
import { Pressable, Text as RNText, View } from 'react-native';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { sectionName } from '@apc/domain/item-sections';
import type { Item } from '@apc/domain/items';
import { cardsFileName, estimatedSheets, sectionCards, stockSections } from '@apc/domain/section-cards';
import { checkIcon, ICON_SIZES } from '@apc/tokens/icons';
import { useLocale } from '../../../app/locale';
import { useTheme } from '../../../app/theme';
import { BottomSheet } from '../../../components/BottomSheet';
import { Button } from '../../../components/Button';
import { Icon } from '../../../components/Icon';
import { Switch } from '../../../components/Switch';
import { useToast } from '../../../components/Toast';
import { Text } from '../../../components/Typography';
import { SectionSwatch } from '../browse/SectionSwatch';
import { sharePdf } from './pdfFile';
import { useStyles } from './PrintCardsDialog.styles';
import { sectionSheets } from './sectionSheets';

// The "Imprimir cartões" sheet of the Inventory tab (docs/specs/inventory-by-section.md, "Cards, in detail"), the same
// as the web's on a phone: the sections of the whole stock, whatever the search and the filters, each a checkbox with
// its swatch and its count of items, "Todas" and "Nenhuma", and whether the parts with no stock are printed too, on by
// default. It counts the cards, the items and the pieces, and about how many sheets they take, as the choices change,
// and says when a section chosen is left with no card. "Gerar PDF" lays the cards out on A4 (sectionSheets) and hands
// the file to the phone's share sheet, to print, save or send; it is made from the phone's copy of the stock, so it
// works away from the server. The sheet closes once the share sheet opens, and stays, with a toast, when the PDF
// couldn't be made.

type PrintCardsDialogProps = {
  open: boolean;
  /** Every item in stock, as the screen shows their quantities. */
  stock: readonly Item[];
  /** The keys of the sections chosen as it opens; every section when null. */
  initial: ReadonlySet<string> | null;
  onClose: () => void;
};

export function PrintCardsDialog({ open, stock, initial, onClose }: PrintCardsDialogProps) {
  const { locale } = useLocale();
  const { colors } = useTheme();
  const { sections: texts } = INVENTORY_SCREEN_TEXTS[locale];
  const toast = useToast();
  const { styles, ids } = useStyles();
  const sections = open ? stockSections(stock) : [];
  const keys = sections.map(({ key }) => key);
  // Null while every section is chosen, so one that comes in meanwhile is too.
  const [picked, setPicked] = useState(initial);
  const [outOfStock, setOutOfStock] = useState(true);
  const [writing, setWriting] = useState(false);
  const chosen = new Set(keys.filter((key) => !picked || picked.has(key)));
  const every = new Map(sectionCards(open ? stock : [], new Set(keys), outOfStock).map((card) => [card.key, card]));
  const cards = [...every.values()].filter(({ key }) => chosen.has(key));
  const leftOut = chosen.size - cards.length;

  /** Writes the cards' PDF and opens the share sheet with it, then closes; says when it couldn't be made. */
  const submit = async () => {
    setWriting(true);
    const day = new Date();
    try {
      await sharePdf(cardsFileName(day), await sectionSheets(cards, day, locale));
      onClose();
    } catch {
      toast.error(texts.cards.failed);
    }
    setWriting(false);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={texts.cards.print}
      footer={
        <Button align="stretch" loading={writing} disabled={cards.length === 0} onPress={submit}>
          {texts.cards.submit}
        </Button>
      }
    >
      <View style={styles.base} testID={ids.base}>
        {sections.length === 0 ? (
          <Text size="sm" tone="muted">
            {texts.cards.empty}
          </Text>
        ) : (
          <>
            <Switch checked={outOfStock} onCheckedChange={setOutOfStock}>
              {texts.cards.outOfStock}
            </Switch>
            <View accessibilityLiveRegion="polite" style={styles.totals} testID={ids.totals}>
              <RNText style={styles.total} testID={ids.total}>
                {chosen.size === 0
                  ? texts.noneChosen.title
                  : texts.cards.totals(
                      cards.length,
                      cards.reduce((sum, card) => sum + card.rows.length, 0),
                      cards.reduce((sum, card) => sum + card.pieces, 0),
                      estimatedSheets(cards),
                    )}
              </RNText>
              {leftOut > 0 && (
                <RNText style={styles.leftOut} testID={ids.leftOut}>
                  {texts.cards.leftOut(leftOut)}
                </RNText>
              )}
            </View>
            <View style={styles.choices} testID={ids.choices}>
              <Button variant="ghost" size="sm" onPress={() => setPicked(null)}>
                {texts.all}
              </Button>
              <Button variant="ghost" size="sm" onPress={() => setPicked(new Set())}>
                {texts.none}
              </Button>
            </View>
            <View role="group" accessibilityLabel={texts.cards.choose} style={styles.sections} testID={ids.sections}>
              {sections.map((section) => {
                const name = sectionName(section, locale);
                const count = every.get(section.key)?.rows.length ?? 0;
                const checked = chosen.has(section.key);
                return (
                  <Pressable
                    key={section.key}
                    accessibilityRole="checkbox"
                    accessibilityLabel={texts.chip(name, count)}
                    accessibilityState={{ checked }}
                    onPress={() => setPicked(new Set(checked ? [...chosen].filter((key) => key !== section.key) : [...chosen, section.key]))}
                    style={({ pressed }) => [styles.section, checked && styles.sectionOn, pressed && styles.sectionPressed]}
                    testID={ids.section}
                  >
                    <View style={[styles.box, checked && styles.boxOn]} testID={ids.box}>
                      {checked && <Icon icon={checkIcon} size={ICON_SIZES.label} color={colors.onAccent} />}
                    </View>
                    <SectionSwatch section={section} />
                    <RNText numberOfLines={1} style={styles.name} testID={ids.name}>
                      {name}
                    </RNText>
                    <RNText style={styles.count} testID={ids.count}>
                      {texts.count(count)}
                    </RNText>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </View>
    </BottomSheet>
  );
}
