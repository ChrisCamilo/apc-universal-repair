import { useState } from 'react'
import { COMMON_TEXTS } from '@apc/domain/app-texts'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { sectionName } from '@apc/domain/item-sections'
import type { Item } from '@apc/domain/items'
import { cardsFileName, estimatedSheets, sectionCards, stockSections, type SectionCard } from '@apc/domain/section-cards'
import { checkIcon, ICON_SIZES } from '@apc/tokens/icons'
import { useLocale } from '../../../app/useLocale.ts'
import { BottomSheet } from '../../../components/BottomSheet'
import { Button } from '../../../components/Button'
import { Dialog } from '../../../components/Dialog'
import { Icon } from '../../../components/Icon'
import { Switch } from '../../../components/Switch'
import { useToast } from '../../../components/Toast'
import { Text } from '../../../components/Typography'
import { usePhone } from '../../../components/usePhone.ts'
import { desktopBridge } from '../../desktop/desktopBridge.ts'
import { SectionSwatch } from '../browse/SectionSwatch.tsx'
import { printCardsDialog } from './PrintCardsDialog.styles.ts'
import { SectionSheets } from './SectionSheets.tsx'

// The "Imprimir cartões" dialog of the Inventory tab (docs/specs/inventory-by-section.md, "Cards, in detail"): the
// sections of the whole stock, whatever the search and the filters, each a checkbox with its swatch and its count of
// items, "Todas" and "Nenhuma", and whether the parts with no stock are printed too, on by default. It counts the cards,
// the items and the pieces, and about how many sheets they take, as the choices change, and says when a section chosen
// is left with no card. "Gerar PDF" lays the cards out on their print page (SectionSheets): the browser then opens its
// print dialog, where "Salvar como PDF" saves the file under its name, and the desktop app asks where to save it, with
// no print dialog. The dialog closes once that is done, and stays open when the desktop's was canceled or failed. On a
// phone it is a bottom sheet.

type PrintCardsDialogProps = {
  open: boolean
  /** Every item in stock, as the screen shows their quantities. */
  stock: readonly Item[]
  /** The keys of the sections chosen as it opens; every section when null. */
  initial: ReadonlySet<string> | null
  onClose: () => void
}

/**
 * Waits for the user to come back to the page: a press, a tap or a key.
 * @returns Resolves on the first one.
 */
function nextInput(): Promise<unknown> {
  return new Promise((resolve) => {
    for (const type of ['pointerdown', 'keydown']) {
      window.addEventListener(type, resolve, { once: true, capture: true })
    }
  })
}

/**
 * Prints the page, which shows only the sheets: saved by the desktop app where the user picks, or through the
 * browser's print dialog, which takes the file's name from the page's title.
 * @param name The file's name.
 * @returns How it ended, once the file is saved or the print dialog is closed.
 */
async function printPage(name: string): Promise<'canceled' | 'failed' | 'printed' | 'saved'> {
  const savePdf = desktopBridge()?.savePdf
  if (savePdf) {
    return savePdf(name).catch(() => 'failed')
  }
  const { title } = document
  document.title = name.replace(/\.pdf$/, '')
  await new Promise((resolve) => {
    window.addEventListener('afterprint', resolve, { once: true })
    window.print()
  })
  document.title = title
  return 'printed'
}

export function PrintCardsDialog({ open, stock, initial, onClose }: PrintCardsDialogProps) {
  const { locale } = useLocale()
  const { sections: texts } = INVENTORY_SCREEN_TEXTS[locale]
  const toast = useToast()
  const phone = usePhone()
  const { classes, ids } = printCardsDialog()
  const sections = open ? stockSections(stock) : []
  const keys = sections.map(({ key }) => key)
  // Null while every section is chosen, so one that comes in meanwhile is too.
  const [picked, setPicked] = useState(initial)
  const [outOfStock, setOutOfStock] = useState(true)
  const [printing, setPrinting] = useState<{ cards: SectionCard[]; day: Date } | null>(null)
  const chosen = new Set(keys.filter((key) => !picked || picked.has(key)))
  const every = new Map(sectionCards(stock, new Set(keys), outOfStock).map((card) => [card.key, card]))
  const cards = [...every.values()].filter(({ key }) => chosen.has(key))
  const leftOut = chosen.size - cards.length

  /** Prints the sheets laid out, closes the dialog once done, and says when the PDF was saved or wasn't. */
  const print = async (day: Date) => {
    const ended = await printPage(cardsFileName(day))
    if (ended === 'failed') {
      toast.error(texts.cards.failed)
    } else if (ended === 'saved') {
      toast.success(texts.cards.saved)
      onClose()
    } else if (ended === 'printed') {
      onClose()
      // A phone's browser may say it printed while it still draws the pages, so they stay until the user is back.
      await nextInput()
    }
    setPrinting(null)
  }

  const submit = (
    <Button
      size={phone ? 'md' : 'sm'}
      className={phone ? classes.submit() : undefined}
      loading={printing !== null}
      disabled={cards.length === 0}
      onClick={() => setPrinting({ cards, day: new Date() })}
    >
      {texts.cards.submit}
    </Button>
  )
  const content = (
    <div className={classes.base()} data-testid={ids.base}>
      {sections.length === 0 ? (
        <Text size="sm" tone="muted">
          {texts.cards.empty}
        </Text>
      ) : (
        <>
          <Switch checked={outOfStock} onCheckedChange={setOutOfStock}>
            {texts.cards.outOfStock}
          </Switch>
          <div role="status" className={classes.totals()} data-testid={ids.totals}>
            <span>
              {chosen.size === 0
                ? texts.noneChosen.title
                : texts.cards.totals(
                    cards.length,
                    cards.reduce((sum, card) => sum + card.rows.length, 0),
                    cards.reduce((sum, card) => sum + card.pieces, 0),
                    estimatedSheets(cards),
                  )}
            </span>
            {leftOut > 0 && (
              <span className={classes.leftOut()} data-testid={ids.leftOut}>
                {texts.cards.leftOut(leftOut)}
              </span>
            )}
          </div>
          <div className={classes.choices()} data-testid={ids.choices}>
            <Button variant="ghost" size="sm" onClick={() => setPicked(null)}>
              {texts.all}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setPicked(new Set())}>
              {texts.none}
            </Button>
          </div>
          <div role="group" aria-label={texts.cards.choose} className={classes.sections()} data-testid={ids.sections}>
            {sections.map((section) => {
              const name = sectionName(section, locale)
              const count = every.get(section.key)?.rows.length ?? 0
              const checked = chosen.has(section.key)
              return (
                <button
                  key={section.key}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  aria-label={texts.chip(name, count)}
                  className={classes.section()}
                  data-testid={ids.section}
                  onClick={() => setPicked(new Set(checked ? [...chosen].filter((key) => key !== section.key) : [...chosen, section.key]))}
                >
                  <span aria-hidden="true" className={classes.box()} data-testid={ids.box}>
                    {checked && <Icon icon={checkIcon} size={ICON_SIZES.label} />}
                  </span>
                  <SectionSwatch section={section} compact />
                  <span className={classes.name()} data-testid={ids.name}>
                    {name}
                  </span>
                  <span className={classes.count()} data-testid={ids.count}>
                    {texts.count(count)}
                  </span>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )

  return (
    <>
      {phone ? (
        <BottomSheet open={open} onClose={onClose} title={texts.cards.print} footer={submit}>
          {content}
        </BottomSheet>
      ) : (
        <Dialog
          open={open}
          onClose={onClose}
          title={texts.cards.print}
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={onClose}>
                {COMMON_TEXTS[locale].cancel}
              </Button>
              {submit}
            </>
          }
        >
          {content}
        </Dialog>
      )}
      {printing && <SectionSheets cards={printing.cards} day={printing.day} onReady={() => void print(printing.day)} />}
    </>
  )
}
