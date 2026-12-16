import { useState } from 'react';
import { View } from 'react-native';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import type { Item } from '@apc/domain/items';
import { cardsFileName, estimatedSheets } from '@apc/domain/section-cards';
import { useLocale } from '../../../app/locale';
import { BottomSheet } from '../../../components/BottomSheet';
import { Button } from '../../../components/Button';
import { useToast } from '../../../components/Toast';
import { sharePdf } from './pdfFile';
import { useStyles } from './PrintCardsDialog.styles';
import { SectionPicker } from './SectionPicker';
import { sectionSheets } from './sectionSheets';
import { useSectionChoice } from './useSectionChoice';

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
  const { sections: texts } = INVENTORY_SCREEN_TEXTS[locale];
  const toast = useToast();
  const { styles, ids } = useStyles();
  const choice = useSectionChoice(open ? stock : [], initial);
  const { cards } = choice;
  const [writing, setWriting] = useState(false);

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
        <SectionPicker
          choice={choice}
          label={texts.cards.choose}
          empty={texts.cards.empty}
          totals={texts.cards.totals(
            cards.length,
            cards.reduce((sum, card) => sum + card.rows.length, 0),
            cards.reduce((sum, card) => sum + card.pieces, 0),
            estimatedSheets(cards),
          )}
          leftOut={texts.cards.leftOut}
        />
      </View>
    </BottomSheet>
  );
}
