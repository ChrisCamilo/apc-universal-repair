import { INVENTORY_NEEDS_SERVER } from '@apc/domain/sync-queue';
import { useLocale, useMessages } from '../../../app/locale';
import { useState } from 'react';
import { csvExportName, exportedSummary, exportItems, exportScope } from '@apc/domain/item-csv';
import type { Item } from '@apc/domain/items';
import type { Locale } from '@apc/domain/locale';
import { exportMercadoLivre, mercadoLivreExportName, mercadoLivreSummary } from '@apc/domain/mercado-livre-csv';
import { spreadsheetName, stockSpreadsheet } from '@apc/domain/stock-spreadsheet';
import { apiUrl } from '../../../app/api';
import { Button } from '../../../components/Button';
import { Dialog } from '../../../components/Dialog';
import { Segmented } from '../../../components/Segmented';
import { Switch } from '../../../components/Switch';
import { useToast } from '../../../components/Toast';
import { Text } from '../../../components/Typography';
import { shareCsv } from './csv';
import { SectionPicker } from './SectionPicker';
import { shareSpreadsheet } from './spreadsheetFile';
import { useSectionChoice } from './useSectionChoice';
import { COMMON_TEXTS } from '@apc/domain/app-texts';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { PHONE_TEXTS } from '../../../app/phoneTexts';

// The "Exportar Peças" dialog of the Inventory tab, the same as the web, in one of two formats. As a CSV, the default,
// it says which items go into the file, the whole list as it is (the search, the filters, the stock status and the
// sort) across all its pages, and offers to add each item's photo paths, off by default. "Exportar" fetches every item
// of the list and hands the CSV, in the import's format, to the phone's share sheet, to save it or send it to a
// computer; once shared, the dialog closes and a toast says how many items went into the file. When the items can't be
// fetched, a toast says so and the dialog stays open, as it does when the share sheet is closed without sharing; while
// the server can't be reached, it says the export needs it. "Exportar para o Mercado Livre", off by default, shares
// instead the listings' CSV in Mercado Livre's words, one for each brand with stock and a price it takes, to copy into
// the spreadsheet of its Anunciador em massa; the phone has no zip for the photos, which the computer's export brings.
// The photo paths' switch hides meanwhile, and the toast also says how many brands were left out. With nothing in the
// list there is nothing to export. As an Excel spreadsheet, it takes instead the sections chosen of the whole stock, as
// the printed cards do (see SectionPicker), from the phone's copy, so also away from the server, and closes once the
// share sheet opens. It fills the screen, with the × at the left of its title, as the web's does on a phone.

type ExportItemsDialogProps = {
  open: boolean;
  /** The list query from itemListQuery, with the search, filters, status and sort, and no page. */
  query: string;
  /** How many items the list holds, across all its pages. */
  count: number;
  /** Whether the search, the filters or the stock status narrow the list. */
  narrowed: boolean;
  /** Every item in stock, for the spreadsheet. */
  stock: readonly Item[];
  /** The keys of the sections chosen for the spreadsheet at first; every section when null. */
  initial: ReadonlySet<string> | null;
  onClose: () => void;
  /** Whether the server can't be reached, which an export that fails then says. */
  offline?: boolean;
};

/**
 * Fetches every item of the list and writes the file to share: the CSV in the import's format, or the listings' CSV
 * for Mercado Livre.
 * @param query The list query, with no page.
 * @param options Whether to add the photo paths, and whether the file is for Mercado Livre.
 * @param locale The language of the toast.
 * @returns The file's name and text and the toast's text, or null when the items couldn't be fetched.
 */
async function exportFile(query: string, { photos, mercadoLivre }: { photos: boolean; mercadoLivre: boolean }, locale: Locale) {
  if (mercadoLivre) {
    const listings = await exportMercadoLivre(apiUrl(), query);
    return listings && { name: mercadoLivreExportName(new Date(), 'csv'), csv: listings.csv, summary: mercadoLivreSummary(listings, locale) };
  }
  const exported = await exportItems(apiUrl(), query, { photos });
  return exported && { name: csvExportName(new Date()), csv: exported.csv, summary: exportedSummary(exported.count, locale) };
}

export function ExportItemsDialog({ open, query, count, narrowed, stock, initial, onClose, offline = false }: ExportItemsDialogProps) {
  const { locale } = useLocale();
  const texts = INVENTORY_SCREEN_TEXTS[locale];
  const common = COMMON_TEXTS[locale];
  const toast = useToast();
  const needsServer = useMessages(INVENTORY_NEEDS_SERVER);
  const [format, setFormat] = useState('csv');
  const spreadsheet = format === 'spreadsheet';
  const choice = useSectionChoice(open ? stock : [], initial);
  const { cards } = choice;
  const [photos, setPhotos] = useState(false);
  const [mercadoLivre, setMercadoLivre] = useState(false);
  const [exporting, setExporting] = useState(false);

  /** Makes the spreadsheet and opens the share sheet with it, then closes; says when it couldn't be made. */
  const submitSpreadsheet = async () => {
    setExporting(true);
    try {
      await shareSpreadsheet(spreadsheetName(new Date()), stockSpreadsheet(cards, locale));
      onClose();
    } catch {
      toast.error(texts.export.failed);
    }
    setExporting(false);
  };

  /** Fetches every item of the list, shares the file and says what it holds, or that it failed. */
  const submit = async () => {
    setExporting(true);
    const file = await exportFile(query, { photos, mercadoLivre }, locale);
    if (!file) {
      setExporting(false);
      toast.error(offline ? needsServer.export : texts.export.failed);
      return;
    }
    const shared = await shareCsv(file.name, file.csv);
    setExporting(false);
    if (shared) {
      toast.success(file.summary);
      onClose();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={texts.exportItems}
      closable
      actions={
        <>
          <Button variant="secondary" size="sm" onPress={onClose}>
            {common.cancel}
          </Button>
          <Button size="sm" loading={exporting} disabled={spreadsheet ? cards.length === 0 : count === 0} onPress={spreadsheet ? submitSpreadsheet : submit}>
            {texts.export.submit}
          </Button>
        </>
      }
    >
      <Segmented
        label={texts.export.format}
        options={[
          { value: 'csv', label: texts.export.formats.csv },
          { value: 'spreadsheet', label: texts.export.formats.spreadsheet },
        ]}
        value={format}
        onValueChange={setFormat}
        fill
      />
      {spreadsheet ? (
        <>
          <Text size="sm" tone="muted">
            {texts.export.spreadsheet.scope}
          </Text>
          <SectionPicker
            choice={choice}
            label={texts.export.spreadsheet.choose}
            empty={texts.export.spreadsheet.empty}
            totals={texts.export.spreadsheet.totals(
              cards.length,
              cards.reduce((sum, card) => sum + card.rows.length, 0),
              cards.reduce((sum, card) => sum + card.pieces, 0),
            )}
            leftOut={texts.export.spreadsheet.leftOut}
          />
        </>
      ) : (
        <>
          <Text size="sm">{exportScope(count, narrowed, locale)}</Text>
          <Text size="sm" tone="muted">
            {mercadoLivre
              ? texts.export.scopeMercadoLivre
              : texts.export.scopeTemplate}
          </Text>
          <Switch checked={mercadoLivre} onCheckedChange={setMercadoLivre} disabled={count === 0}>
            {texts.export.mercadoLivre}
          </Switch>
          <Text size="sm" tone="muted">
            {PHONE_TEXTS[locale].inventory.mercadoLivreHint}
          </Text>
          {!mercadoLivre && (
            <>
              <Switch checked={photos} onCheckedChange={setPhotos} disabled={count === 0}>
                {texts.export.photos}
              </Switch>
              <Text size="sm" tone="muted">
                {texts.export.photosHint}
              </Text>
            </>
          )}
        </>
      )}
    </Dialog>
  );
}
