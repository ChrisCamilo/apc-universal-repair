import { useState } from 'react'
import { csvExportName, exportedSummary, exportItems, exportScope } from '@apc/domain/item-csv'
import type { Item } from '@apc/domain/items'
import type { Locale } from '@apc/domain/locale'
import { exportMercadoLivre, mercadoLivreExportName, mercadoLivreSummary } from '@apc/domain/mercado-livre-csv'
import { spreadsheetName, stockSpreadsheet } from '@apc/domain/stock-spreadsheet'
import { API_BASE } from '../../../app/api.ts'
import { Button } from '../../../components/Button'
import { Dialog } from '../../../components/Dialog'
import { Segmented } from '../../../components/Segmented'
import { Switch } from '../../../components/Switch'
import { useToast } from '../../../components/Toast'
import { Text } from '../../../components/Typography'
import { usePhone } from '../../../components/usePhone.ts'
import { mercadoLivreZip } from './mercadoLivreZip.ts'
import { SectionPicker } from './SectionPicker.tsx'
import { useSectionChoice } from './useSectionChoice.ts'
import { COMMON_TEXTS } from '@apc/domain/app-texts'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { useLocale } from '../../../app/useLocale.ts'

// The "Exportar Peças" dialog of the Inventory tab, in one of two formats. As a CSV, the default, it says which items
// go into the file, the whole list as it is (the search, the filters, the stock status and the sort) across all its
// pages, and offers to add each item's photo paths, off by default. "Exportar" fetches every item of the list,
// downloads them as a CSV in the import's format, closes the dialog and says how many items went into the file; when
// they can't be fetched, a toast says so and the dialog stays open. "Exportar para o Mercado Livre", off by default,
// downloads instead a zip with the listings in Mercado Livre's words, one for each brand with stock and a price it
// takes, to copy into the spreadsheet of its Anunciador em massa, and their photos for its Gestor de fotos; the photo
// paths' switch hides meanwhile, and the toast also says how many brands were left out. With nothing in the list there
// is nothing to export. As an Excel spreadsheet, it takes instead the sections chosen of the whole stock, as the
// printed cards do (see SectionPicker), and makes the file here, from the items already on screen (see
// stockSpreadsheet). On a phone it fills the screen, with the × at the left of its title, as the other dialogs of the
// "Mais ações" menu do.

type ExportItemsDialogProps = {
  open: boolean
  /** The list query from itemListQuery, with the search, filters, status and sort, and no page. */
  query: string
  /** How many items the list holds, across all its pages. */
  count: number
  /** Whether the search, the filters or the stock status narrow the list. */
  narrowed: boolean
  /** Every item in stock, for the spreadsheet. */
  stock: readonly Item[]
  /** The keys of the sections chosen for the spreadsheet at first; every section when null. */
  initial: ReadonlySet<string> | null
  onClose: () => void
}

/** What an .xlsx file is, for the browser. */
const SPREADSHEET_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/**
 * Downloads a file the export made.
 * @param name The file's name.
 * @param blob Its content.
 */
function download(name: string, blob: Blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  // Let go of the file once the download has it.
  setTimeout(() => URL.revokeObjectURL(link.href))
}

/**
 * Fetches every item of the list and writes the file to download: the CSV in the import's format, or the zip for
 * Mercado Livre.
 * @param query The list query, with no page.
 * @param options Whether to add the photo paths, and whether the file is for Mercado Livre.
 * @param locale The language of the toast.
 * @returns The file, its name and the toast's text, or null when the items or a photo couldn't be fetched.
 */
async function exportFile(query: string, { photos, mercadoLivre }: { photos: boolean; mercadoLivre: boolean }, locale: Locale) {
  if (!mercadoLivre) {
    const exported = await exportItems(API_BASE, query, { photos })
    return exported && { name: csvExportName(new Date()), blob: new Blob([exported.csv], { type: 'text/csv;charset=utf-8' }), summary: exportedSummary(exported.count, locale) }
  }
  const listings = await exportMercadoLivre(API_BASE, query)
  const zip = listings && (await mercadoLivreZip(listings, API_BASE))
  return zip && { name: mercadoLivreExportName(new Date(), 'zip'), blob: new Blob([zip as BlobPart], { type: 'application/zip' }), summary: mercadoLivreSummary(listings, locale) }
}

export function ExportItemsDialog({ open, query, count, narrowed, stock, initial, onClose }: ExportItemsDialogProps) {
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale]
  const common = COMMON_TEXTS[locale]
  const toast = useToast()
  const [format, setFormat] = useState('csv')
  const spreadsheet = format === 'spreadsheet'
  const choice = useSectionChoice(open ? stock : [], initial)
  const { cards } = choice
  const [photos, setPhotos] = useState(false)
  const [mercadoLivre, setMercadoLivre] = useState(false)
  const [exporting, setExporting] = useState(false)
  const phone = usePhone()

  /** Downloads the file chosen and says what it holds, or that the list's items couldn't be fetched. */
  const submit = async () => {
    if (spreadsheet) {
      download(spreadsheetName(new Date()), new Blob([stockSpreadsheet(cards, locale)], { type: SPREADSHEET_TYPE }))
      toast.success(texts.export.spreadsheet.exported(cards.length))
      onClose()
      return
    }
    setExporting(true)
    const file = await exportFile(query, { photos, mercadoLivre }, locale)
    setExporting(false)
    if (!file) {
      toast.error(texts.export.failed)
      return
    }
    download(file.name, file.blob)
    toast.success(file.summary)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={texts.exportItems}
      size={phone || spreadsheet ? 'form' : 'confirm'}
      closable={phone}
      actions={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {common.cancel}
          </Button>
          <Button size="sm" loading={exporting} disabled={spreadsheet ? cards.length === 0 : count === 0} onClick={submit}>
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
            {texts.export.mercadoLivreHint}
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
  )
}
