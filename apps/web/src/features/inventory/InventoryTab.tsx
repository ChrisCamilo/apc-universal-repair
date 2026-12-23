import { useCallback, useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react'
import { apiFetch } from '@apc/domain/auth'
import {
  chevronIcon,
  exportIcon,
  filterIcon,
  ICON_SIZES,
  importIcon,
  listIcon,
  pencilIcon,
  playIcon,
  plusIcon,
  printerIcon,
  sortIcon,
  trashIcon,
} from '@apc/tokens/icons'
import {
  brandsValue,
  formatPriceRange,
  itemCardCode,
  itemCardDetails,
  itemCodes,
  itemDetails,
  itemVehiclesText,
  NOT_APPLICABLE,
  partBrandsLabel,
  POSITION_NAMES,
  resultSummary,
  SIDE_NAMES,
  STOCK_STATUS_LABELS,
  STOCK_STATUS_SHORT,
  stockTint,
  type CheckField,
  type Item,
  type ItemBrand,
  type ItemSortKey,
  type ItemStatus,
} from '@apc/domain/items'
import { activeFilterCount, type FilterValues } from '@apc/ui-spec/filters'
import { itemChecks, statusFilters, titleCheck } from '@apc/domain/item-checks'
import { itemSections, steppedStock } from '@apc/domain/item-sections'
import {
  EMPTY_ITEM_FILTERS,
  FILTER_LABELS,
  followEntryChange,
  ITEM_SORT_OPTIONS,
  itemFilterRows,
  itemListQuery,
  matchingCount,
} from '@apc/domain/item-filters'
import { duplicateForm, EMPTY_ITEM_FORM, itemFormBody, itemFormOptions, type ItemForm } from '@apc/domain/item-form'
import { inventoryTutorialParts, isTestItem, TUTORIAL_CODE, TUTORIAL_ITEM, type TutorialScreen } from '@apc/domain/inventory-tutorial'
import {
  IMPORT_TUTORIAL,
  IMPORT_TUTORIAL_CODES,
  IMPORT_TUTORIAL_CSV,
  IMPORT_TUTORIAL_FILE,
  IMPORT_TUTORIAL_SEARCH,
  isImportTestItem,
  type ImportTutorialScreen,
} from '@apc/domain/import-tutorial'
import { PHOTOS_TUTORIAL, type PhotosTutorialScreen } from '@apc/domain/photos-tutorial'
import type { InventoryLink } from '@apc/domain/catalog'
import { pageForSize } from '@apc/ui-spec/pagination'
import { perLocale, type Locale } from '@apc/domain/locale'
import { COMMON_TEXTS, COMPONENT_TEXTS } from '@apc/domain/app-texts'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { PAGE_SIZES, SCROLL_PAGE_SIZE, sortValue, type Sort } from '@apc/domain/list-query'
import { copiedPhotos, heldPhotos, ITEM_PHOTO_LIMIT, photoAddress } from '@apc/domain/photos'
import { API_BASE } from '../../app/api.ts'
import { useLocale, useMessages } from '../../app/useLocale.ts'
import { useSession } from '../auth/sessionContext.ts'
import { ActionSheet } from '../../components/ActionSheet'
import { Button } from '../../components/Button'
import { CheckValue } from '../../components/CheckMark'
import { DataTable, RowAction, TableThumbnail, TableTitle } from '../../components/DataTable'
import { EmptyState, ErrorState } from '../../components/EmptyState'
import { FilterChipGroup } from '../../components/FilterChip'
import { Icon } from '../../components/Icon'
import { ClearFilters, FilterMenu } from '../../components/FilterMenu'
import { FilterSheet, SortSheet } from '../../components/FilterSheet'
import type { UploadPhoto } from '../../components/ImageUpload'
import { ImageViewer } from '../../components/ImageViewer'
import { Menu, MenuItem } from '../../components/Menu'
import { Pagination } from '../../components/Pagination'
import { Segmented } from '../../components/Segmented'
import { Panel } from '../../components/Panel'
import { Skeleton } from '../../components/Skeleton'
import { Spinner } from '../../components/Spinner'
import { SearchField } from '../../components/TextField'
import { ToolButton } from '../../components/ToolButton'
import { usePhone } from '../../components/usePhone.ts'
import { ColumnsMenu } from './browse/ColumnsMenu.tsx'
import { DeleteItemDialog } from './item/DeleteItemDialog.tsx'
import { ExportItemsDialog } from './transfer/ExportItemsDialog.tsx'
import { PrintCardsDialog } from './transfer/PrintCardsDialog.tsx'
import { ImportItemsDialog } from './transfer/ImportItemsDialog.tsx'
import { ItemFormDialog } from './item/ItemFormDialog.tsx'
import { ManageListsDialog } from './lists/ManageListsDialog.tsx'
import { savePhotos } from './photos/savePhotos.ts'
import { useItemLists } from './lists/useItemLists.ts'
import { useItemPages } from './browse/useItemPages.ts'
import { useHiddenColumns } from './browse/useHiddenColumns.ts'
import { useInventoryView } from './browse/useInventoryView.ts'
import { QuantitySteps } from './browse/QuantitySteps.tsx'
import { useQuantitySteps } from './browse/useQuantitySteps.ts'
import { SectionView } from './browse/SectionView.tsx'
import { useItems } from './browse/useItems.ts'
import { useAutoReload } from './browse/useAutoReload.ts'
import { useLowStockAlerts } from '../notifications/useLowStockAlerts.ts'
import { useCatalog } from '../catalog/useCatalog.ts'
import { useTutorials } from '../dashboard/tutorialsContext.ts'
import { inventoryTab, LOADING_LINES, LOADING_QUANTITY, LOADING_THUMB } from './InventoryTab.styles.ts'
import { InventoryTutorial } from './tutorial/InventoryTutorial.tsx'
import { useInventoryLink } from '../dashboard/inventoryLinkContext.ts'
import { useMoreActions } from '../dashboard/moreActionsContext.ts'
import { usePageSize } from '../dashboard/pageSizeContext.ts'
import { tutorialTarget } from './tutorial/tutorialTarget.ts'
import { PhotosTutorial } from './tutorial/PhotosTutorial.tsx'
import { ImportTutorial } from './tutorial/ImportTutorial.tsx'
import { ListsTutorial } from './tutorial/ListsTutorial.tsx'
import { LISTS_TUTORIAL, LISTS_TUTORIAL_NAMES, type ListsTutorialScreen } from '@apc/domain/lists-tutorial'
import { CATALOG_TREE_TUTORIAL } from '@apc/domain/catalog-tree-tutorial'
import { downloadCsvTemplate } from './transfer/csvTemplate.ts'
import { importedSummary, importItems, readItemsCsv, type CsvItemRow } from '@apc/domain/item-csv'
import { useToast } from '../../components/Toast'
import { samplePhotos } from './tutorial/samplePhotos.ts'

// The Inventory tab (/inventory), the default tab: the items in the DataTable, a search by name or part code, the
// filters and a counter of the items shown, the total and the stock alerts. The Filtros menu narrows the list by
// category, brands, vehicle model, position and side, color and location, applied together; the Estoque baixo and
// Esgotado chips, one at a time, by stock status; and "Limpar filtros" turns them all off. The filters go to the API
// as the list query with the search, and the list shows one page of what matches, newest first: 25, 50 or 100 items,
// the default set in the user menu. A click on a column header (or the "Ordenar" select at phone width) sorts the
// list by that column in the API, a second click the other way. The "Colunas" menu beside Filtros shows and hides
// each column after the name, a choice the device keeps (see useHiddenColumns): Material shows and Local hides until
// turned on. Changing the search, a filter or the sort goes back
// to the first page, a new item shows first on the first page, and deleting the last item of a page goes to the one
// before. While the items load, skeleton rows hold their place; when nothing is in stock, the empty state offers
// "Novo item", and when the search or the filters leave nothing, it offers to clear them; when the API fails, the
// error state offers to try again. "Novo item" and each row's pencil open the item form, each row's trash asks to
// confirm deleting the item, and the list loads again once an item is saved or deleted. A row is an item; one made by
// several brands shows them as one value (the first brand's code and part brand with how many more, a color or
// location they share or "Várias", the price from the lowest to the highest, the quantity added up, and "N marcas"),
// with a chevron at its left, in the accent: a click anywhere on it (or Enter on it) opens a row for each brand under
// it, with the brand's own values, its photos and no tint, since the stock status is the item's, and closes them
// again. A click on a brand's row opens the item's details scrolled to that brand, and one on an item of one brand
// opens its details. The toolbar's "Mais ações" menu holds "Gerenciar listas", "Importar Peças", "Exportar
// Peças" and "Imprimir cartões".
// "Gerenciar listas" renames,
// merges and deletes the categories, brands and models the form picks from; the list loads again after each change,
// the filters following a name renamed or merged, and a name in use leads to its items. "Importar Peças" adds and updates many items at once from a spreadsheet, and the list
// and the lists load again; "Exportar Peças" saves every item of the list as it is, on every page, in the same format;
// "Imprimir cartões" prints the sections of the stock as cards on A4 (see transfer/PrintCardsDialog).
// The details' Duplicar opens a new item's form filled in as a copy of it, with copies
// of its photos or without them, its codes left blank and its stock at 0. Each row's thumbnail shows the item's cover and opens its photos in the
// ImageViewer (a brand's row, that brand's photos), where each photo removed, changed or added is saved at once and
// the list follows. Low and
// out-of-stock rows are tinted by the table, and an item that reaches its minimum raises a warning in the bell, once
// while it stays there (a toast too when a save or an import brought it there). At phone width the row becomes a card and the columns that leave it
// show as one line under the name. The Inventory tour runs over the tab by itself the first time, its three parts in a
// row, again from Mais ações, and a part alone from the user menu's Tutoriais: it starts and ends with the test item
// deleted and the search, filters and sort off, a part after the first making the test item it needs. The Catalog can
// open the tab on a part's details, or with the filters that list the parts that fit a car, the search and the stock
// status off (see inventoryLinkContext.ts). What another device changes shows by itself: the list and the lists load
// again when the window comes back to the foreground and every 30 seconds, while nothing is open over the list (see
// useAutoReload.ts); an item another device deleted says so when it is saved or deleted.
// Each quantity sits between a − and a + (see QuantitySteps), which take one piece out or put one in without opening the
// row: an item of several brands has them on its brands' rows, and only its total on its own, or on a phone's card. A
// row keeps its place while it is tapped, also when the sort or the stock status would move it, until the list loads
// again.
// A value still to check shows in danger, and a line under the name says which are, until someone confirms it in the
// details or changes it in the form (see item-checks); the "A conferir" chip lists the items with any, and shows only
// while there are some.
// "Lista | Por seção" beside the search switches to the stock by section (see SectionView), a choice the device keeps
// (see useInventoryView): every item the search, the filters and the stock status let through, grouped by location, with
// no pages; the sections the bar turns off stay off while the tab is open. While a tour runs, the tab shows the list.
// On a phone (below `card:`) the tab follows the Estoque mockup: no panel around it, and the page scrolls as a whole.
// Each card shows the item's name, its first code with its part brand or how many brands make it, and where it fits,
// what it is made of and its price; its quantity has its stock status under it (un., Baixo or Esgotado) in the card's tone. A
// tap on a card opens the item's details, an item of several brands too. The stock status chips name their counts
// ("Baixo · 5"), and "Novo item" is a round "+" at the bottom right, above the bottom bar. In place of the pagination
// and "Itens por página", the list loads its next SCROLL_PAGE_SIZE items once it scrolls within a screen of its end,
// skeleton cards showing while they come, and says "Fim da lista" once every item is in; a search, a filter or a sort
// starts it over, and a save or a delete loads what it shows again, so it stays where it was. Two round buttons take the
// place of the Filtros menu and the "Ordenar" select: Filtros opens "Filtrar e ordenar" in a bottom sheet (the filters
// and the sort, applied together on "Ver n itens", which counts the items they would show), and Ordenar the sorts
// alone, each in the accent while a filter or a sort is on. Gerenciar listas, Importar Peças, Exportar Peças and Tutorial
// do estoque leave the toolbar for the header's "⋯", which opens them in a bottom sheet (the Mais ações mockup). A
// card has no pencil or trash: its details fill the screen (the Detalhes mockup), with Editar and Duplicar at the
// bottom and Excluir at the top right, which asks to confirm and, once the item is gone, closes the details too.

// The table's cells, styled once: the recipe has no variants they change.
const CELLS = inventoryTab()
// The columns after the item's name, each reading the row as one item (see rowItem).
const COLUMNS = perLocale((locale): ComponentProps<typeof DataTable<InventoryRow>>['columns'] => {
  const headers = FILTER_LABELS[locale].columns
  const texts = INVENTORY_SCREEN_TEXTS[locale]
  return [
    { key: 'category', sortable: true, header: headers.category, cell: (row) => row.item.category },
    { key: 'partBrand', sortable: true, header: headers.partBrand, cell: (row) => <CheckValue check={isCheck(rowItem(row), 'partBrand')}>{partBrandsLabel(rowItem(row))}</CheckValue> },
    {
      key: 'vehicle',
      header: headers.vehicle,
      sortable: true,
      // The first vehicle, and how many more the item fits, every one in the tooltip.
      cell: ({ item }) => {
        const [first, ...others] = item.vehicles
        return (
          <span className={CELLS.classes.vehicle()} data-testid={CELLS.ids.vehicle} title={others.length > 0 ? itemVehiclesText(item) : undefined}>
            <span>{first.vehicleBrand}</span>
            <span className={CELLS.classes.model()} data-testid={CELLS.ids.model}>
              {first.vehicleModel ?? texts.anyModel}
              {others.length > 0 && ` +${others.length}`}
            </span>
          </span>
        )
      },
    },
    { key: 'position', sortable: true, header: headers.position, cell: ({ item }) => <PositionCell item={item} /> },
    { key: 'side', sortable: true, header: headers.side, cell: ({ item }) => <SideCell item={item} /> },
    {
      key: 'color',
      sortable: true,
      header: headers.color,
      cell: (row) => <ColorCell item={rowItem(row)} />,
    },
    {
      key: 'material',
      sortable: true,
      header: headers.material,
      // The item's, the same on each of its brands' rows; a dash, muted, when it has none.
      cell: ({ item }) => (
        <span className={inventoryTab({ muted: !item.material }).classes.coded()} data-testid={CELLS.ids.coded}>
          {item.material ?? '—'}
        </span>
      ),
    },
    {
      key: 'location',
      sortable: true,
      header: headers.location,
      cell: (row) => <LocationCell item={rowItem(row)} />,
    },
    {
      key: 'price',
      header: texts.priceShort,
      sortLabel: headers.price,
      sortable: true,
      numeric: true,
      cell: (row) => <PriceRange item={rowItem(row)} />,
    },
  ]
})

/**
 * Builds the quantity column, the last one: an item's quantity between its − and +, or its total when several brands
 * make it, whose rows have them. On a phone's card it has a line of its own, so the name keeps the card's width.
 * @param onStep Takes a piece out of an item's brand (-1) or puts one in (1).
 * @param locale The language.
 * @returns The column.
 */
function quantityColumn(onStep: (item: Item, brand: ItemBrand, delta: number) => void, locale: Locale): ComponentProps<typeof DataTable<InventoryRow>>['columns'][number] {
  return {
    key: 'quantity',
    header: INVENTORY_SCREEN_TEXTS[locale].quantityShort,
    sortLabel: FILTER_LABELS[locale].columns.quantity,
    sortable: true,
    numeric: true,
    card: 'foot',
    // A brand's row is never tinted, since the stock status is the item's.
    cell: ({ item, brand }) => (
      <QuantitySteps
        item={item}
        brand={brand ?? (item.brands.length === 1 ? item.brands[0] : undefined)}
        tinted={!brand}
        onStep={(stepped, delta) => onStep(item, stepped, delta)}
      />
    ),
  }
}

/**
 * Names the stock status chips, outside the menu: one at a time, none for every item; on a phone in short, each with how
 * many items it finds. "A conferir" is among them only while there is something to check (see statusFilters).
 * @param items Every item in stock.
 * @param chosen The chip on, or null.
 * @param phone Whether the screen is a phone's.
 * @param locale The language.
 * @returns The chips' options, e.g. "Estoque baixo" and "Esgotado", or "Baixo · 5" and "Esgotado · 4".
 */
function statusOptions(items: readonly Item[], chosen: ItemStatus | null, phone: boolean, locale: Locale) {
  return statusFilters(items, chosen).map(({ value, count }) => ({
    value,
    label: phone ? `${STOCK_STATUS_SHORT[locale][value]} · ${count}` : STOCK_STATUS_LABELS[locale][value],
  }))
}

/** A row of the list: an item, or one of its brands, under it once the item is opened. */
type InventoryRow = { item: Item; brand?: ItemBrand }

/**
 * Reads a row as one item: the item itself, or for a brand's row an item of that brand alone, with its quantity.
 * @param row A row of the list.
 * @returns What the row's cells show.
 */
function rowItem(row: InventoryRow): Item {
  return row.brand ? { ...row.item, brands: [row.brand], quantity: row.brand.quantity } : row.item
}

/** Tells whether a field of an item, or of the one brand a brand's row reads as one, is still to check. */
function isCheck(item: Item, field: CheckField): boolean {
  return itemChecks(item).includes(field)
}

export function InventoryTab() {
  const { locale } = useLocale()
  const texts = INVENTORY_SCREEN_TEXTS[locale]
  const common = COMMON_TEXTS[locale]
  const { classes, ids } = inventoryTab()
  const [filters, setFilters] = useState<FilterValues>(EMPTY_ITEM_FILTERS)
  const [status, setStatus] = useState<ItemStatus | null>(null)
  const [search, setSearch] = useState('')
  // The column the list is sorted by, or null for the newest first.
  const [sort, setSort] = useState<Sort | null>(null)
  const [page, setPage] = useState(1)
  const { pageSize: defaultSize } = usePageSize()
  const [pageSize, setPageSize] = useState(defaultSize)
  // A new default from the user menu also applies to the list on screen, keeping its first item in view.
  const [appliedDefault, setAppliedDefault] = useState(defaultSize)
  if (appliedDefault !== defaultSize) {
    setAppliedDefault(defaultSize)
    setPageSize(defaultSize)
    setPage(pageForSize(page, pageSize, defaultSize))
  }
  const narrowed = search.trim() !== '' || itemListQuery(filters, status) !== ''
  const filterCount = activeFilterCount(filters)
  const sortLabel = ITEM_SORT_OPTIONS[locale].find((option) => option.value === sortValue(sort))?.label
  const phone = usePhone()
  // The view this device shows, the list or the stock by section, and the sections the bar turned off, kept while the
  // tab is open. While a tour runs the tab shows the list, which its steps point at.
  const [view, setView] = useInventoryView()
  const [sectionsOff, setSectionsOff] = useState<ReadonlySet<string>>(new Set())
  // On a phone, how many pages the list shows, loading the next as it scrolls to its end.
  const [pages, setPages] = useState(1)
  // Every item, for the counter, the filter options and the form; and the items the search and the filters let
  // through: a page of them on the desktop, the pages loaded so far on a phone.
  const state = useItems()
  // The tours, whose state comes further down, as the view by section needs to know whether one runs.
  const [tour, setTour] = useState<number[] | null>(null)
  const [photosTour, setPhotosTour] = useState(false)
  const [importTour, setImportTour] = useState(false)
  const [listsTour, setListsTour] = useState(false)
  const bySection = view === 'sections' && tour === null && !photosTour && !importTour && !listsTour
  // The view by section groups every item in stock, so the list's pages aren't loaded meanwhile.
  const paged = useItems(itemListQuery(filters, status, { search, page, pageSize, sort }), !phone && !bySection)
  const scrolled = useItemPages(itemListQuery(filters, status, { search, pageSize: SCROLL_PAGE_SIZE, sort }), pages, phone && !bySection)
  const listed = phone ? scrolled : paged
  const { user } = useSession()
  // Each time the stock loads, warn about the items newly at or below their minimum.
  useLowStockAlerts(state.status === 'ready' ? state.items : null, user?.id ?? '')
  // The lists the item form picks from and creates names in.
  const { lists, create: createEntry, merge: mergeEntry, rename: renameEntry, remove: removeEntry, reload: reloadLists } = useItemLists()
  // The catalog, for the generations and versions the item form offers for a vehicle.
  const catalog = useCatalog()
  // The table's columns this device hides, which the "Colunas" menu changes.
  const [hidden, setHidden] = useHiddenColumns()
  // Whether "Gerenciar listas" is open.
  const [managing, setManaging] = useState(false)
  // Whether a phone's sheet of the other actions, which the header's "⋯" opens, is open.
  const [moreOpen, setMoreOpen] = useState(false)
  const handMore = useMoreActions()
  // Whether "Importar Peças" is open; each opening starts with no file.
  // Importar Peças: whether it is open, each opening a new one, and a file it opens having read.
  const [importer, setImporter] = useState<{ open: boolean; session: number; file?: { name: string; text: string } }>({ open: false, session: 0 })
  // Whether "Exportar Peças" is open; each opening starts without the photo paths.
  const [exporter, setExporter] = useState({ open: false, session: 0 })
  // The print dialog, and the sections it opens with chosen, every one when null.
  const [printer, setPrinter] = useState<{ open: boolean; session: number; chosen: ReadonlySet<string> | null }>({ open: false, session: 0, chosen: null })
  // The item form: closed, open on a new item, an item to edit or an item's details (maybe scrolled to a brand),
  // maybe with values and photos filled in. Each opening starts a new form.
  const [form, setForm] = useState<{
    open: boolean
    item?: Item
    details?: boolean
    brand?: string
    initial?: ItemForm
    photos?: UploadPhoto[][]
    session: number
  }>({
    open: false,
    session: 0,
  })
  // The form as typed, whether it shows the details and each brand's photos, which the tutorials' steps read.
  const [typed, setTyped] = useState<{ values: ItemForm; viewing: boolean; photos: readonly UploadPhoto[][] }>()
  const followForm = useCallback(
    (values: ItemForm, viewing: boolean, photos: readonly UploadPhoto[][]) => setTyped({ values, viewing, photos }),
    [],
  )
  // Whether the Filtros menu (a phone's filter sheet) is open, and a phone's sort sheet.
  const [filtering, setFiltering] = useState(false)
  const [sorting, setSorting] = useState(false)
  const tutorial = useTutorials()
  const toast = useToast()
  // The parts of the tour that runs (see above), the photos, import and lists tours, and the items on screen when it,
  // or a save or delete of the user, last sent a change: until the list loads again, the change is still on its way,
  // and the tour doesn't take it as left undone.
  // The import tour's rows of the file Importar Peças read and whether the template was taken.
  const [importRows, setImportRows] = useState<readonly CsvItemRow[]>([])
  const [templateTaken, setTemplateTaken] = useState(false)
  // The question Gerenciar listas asks, for the lists tour.
  const [listsAsk, setListsAsk] = useState<{ merging: boolean; removing: string | null }>({ merging: false, removing: null })
  const [sentWith, setSentWith] = useState<Item[]>()
  // The item the delete confirmation asks about, while it is open.
  const [removing, setRemoving] = useState<Item>()
  // The brand of an item whose photos the viewer shows, while it is open, with the photos on screen.
  const [viewer, setViewer] = useState<{ item: Item; brand: ItemBrand; photos: UploadPhoto[] }>()
  // The items opened into their brands' rows, by id.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const items = state.status === 'ready' ? state.items : []
  const failed = state.status === 'error' || (!bySection && listed.status === 'error')
  // The − and + of the list and of the view by section: a tap shows at once, a step saved replaces its item with what the
  // API answered, in the place it has on the list until that loads again, and a step refused says so, naming the part,
  // and loads the stock again, to show what the server holds.
  const { steps, step } = useQuantitySteps(
    (item) => {
      state.replace(item)
      listed.replace(item)
    },
    (item, brand) => {
      toast.error(texts.sections.stepFailed(`${item.name} ${brand.code}`))
      state.reload()
      listed.reload()
    },
  )
  // The list's items, with the taps of − and + not yet saved, and their rows.
  const shown = steppedStock(listed.status === 'ready' ? listed.items : [], steps)
  const rows = shown.flatMap((item): InventoryRow[] => [
    { item },
    ...(opened.has(item.id) && item.brands.length > 1 ? item.brands.map((brand) => ({ item, brand })) : []),
  ])
  // The stock by section, every item the search, the filters and the stock status let through, in the list's sort, with
  // the taps of − and + not yet saved.
  const stock = steppedStock(items, steps)
  const sections = bySection && state.status === 'ready' ? itemSections(stock, { filters, status, search, sort }) : []
  // The list's total as last loaded, so the pagination keeps its pages while the next page loads; none on an error.
  const [loadedTotal, setLoadedTotal] = useState(0)
  if (listed.status === 'ready' && listed.total !== loadedTotal) {
    setLoadedTotal(listed.total)
  }

  /** Changes the search, the filters, the stock status or the sort, going back to the first page. */
  const narrow = (change: () => void) => {
    change()
    setPage(1)
    setPages(1)
  }

  /** Turns off the search, the filters and the stock status, to show every item again. */
  const clearAll = () =>
    narrow(() => {
      setSearch('')
      setFilters(EMPTY_ITEM_FILTERS)
      setStatus(null)
    })

  /** Loads every item and the page on screen again, after one was saved or deleted. */
  const reload = () => {
    state.reload()
    listed.reload()
  }
  // What another device changed shows by itself: the items and the lists load again when the window comes back and
  // every 30 seconds, keeping the search, filters, sort, page and scroll, while nothing is open over the list.
  useAutoReload(
    () => {
      reload()
      reloadLists()
    },
    form.open ||
      managing ||
      moreOpen ||
      importer.open ||
      exporter.open ||
      printer.open ||
      filtering ||
      sorting ||
      removing !== undefined ||
      viewer !== undefined ||
      tour !== null ||
      photosTour ||
      importTour ||
      listsTour,
  )

  /**
   * Saves the photos the viewer changed, showing them at once and going back to the saved ones if they can't be saved.
   * @param photos The brand's photos after the change.
   * @returns Whether they were saved.
   */
  const changePhotos = async (photos: UploadPhoto[]) => {
    if (!viewer) {
      return false
    }
    setViewer({ ...viewer, photos })
    const saved = await savePhotos(viewer.item, viewer.brand, photos)
    if (!saved) {
      setViewer((current) => current && { ...current, photos: viewer.photos })
      return false
    }
    const brand = saved.brands.find((each) => each.id === viewer.brand.id) ?? viewer.brand
    setViewer((current) => current && { item: saved, brand, photos: heldPhotos(brand.photos, API_BASE) })
    reload()
    return true
  }

  /** Opens "Importar Peças", with no file. */
  const openImporter = (file?: { name: string; text: string }) => setImporter((current) => ({ open: true, session: current.session + 1, file }))

  /** Opens "Exportar Peças", without the photo paths. */
  const openExporter = () => setExporter((current) => ({ open: true, session: current.session + 1 }))
  /** Opens the print dialog with some sections chosen, or every one. */
  const openPrinter = (chosen: ReadonlySet<string> | null) => setPrinter((current) => ({ open: true, session: current.session + 1, chosen }))
  // The sections chosen as the print and the export dialogs open: from the view by section, those on in its section bar,
  // which a phone doesn't have; from the list, every one.
  const shownSections = bySection ? new Set(sections.map(({ key }) => key).filter((key) => phone || !sectionsOff.has(key))) : null

  /** Opens an item into its brands' rows, or closes it. */
  const toggleBrands = (id: string) =>
    setOpened((held) => {
      const next = new Set(held)
      if (!next.delete(id)) {
        next.add(id)
      }
      return next
    })

  /** Opens the item form on a new item, an item to edit, or an item's details, maybe with values and photos filled in. */
  const openForm = (item?: Item, details = false, initial?: ItemForm, photos?: UploadPhoto[][], brand?: string) => {
    // What the last form held goes with it, so the tutorial reads the new one as opened until it says otherwise.
    setTyped(undefined)
    setForm((current) => ({ open: true, item, details, brand, initial, photos, session: current.session + 1 }))
  }

  /**
   * Opens a row: an item of several brands into its brands' rows, or closes it; an item of one brand into its
   * details; a brand's row into the item's details, scrolled to that brand.
   * @param row The row clicked, or the one Enter was pressed on.
   */
  const openRow = ({ item, brand }: InventoryRow) => {
    if (brand) {
      openForm(item, true, undefined, undefined, brand.id)
    } else if (item.brands.length > 1 && !phone) {
      toggleBrands(item.id)
    } else {
      openForm(item, true)
    }
  }

  /**
   * Opens a new item's form filled in as a copy of an item, in place of its details.
   * @param item The item to copy.
   * @param withPhotos Whether each brand of the copy takes copies of its brand's photos.
   */
  const duplicate = (item: Item, withPhotos: boolean) =>
    openForm(undefined, false, duplicateForm(item), withPhotos ? item.brands.map((brand) => copiedPhotos(brand.photos, API_BASE)) : undefined)

  /** Sends an item request for the tutorial, then loads the list and the lists again. */
  const send = async (url: string, method: string, body?: unknown) => {
    setSentWith(items)
    const json = body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
    await apiFetch(url, { method, ...json }).catch(() => null)
    reload()
    reloadLists()
  }

  /**
   * Deletes a tour's test items, such as one left from a run that didn't end, and loads the list again.
   * @param query What the search finds them by; the Inventory tour's test item by default.
   * @param isTest Tells a test item among the items found.
   */
  const deleteTestItem = async (query: string = TUTORIAL_CODE, isTest: (item: Item) => boolean = isTestItem) => {
    const found = await apiFetch(`${API_BASE}/items?${new URLSearchParams({ q: query })}`)
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
    for (const item of (found?.items ?? []) as Item[]) {
      if (isTest(item)) {
        await apiFetch(`${API_BASE}/items/${item.id}`, { method: 'DELETE' }).catch(() => null)
      }
    }
    reload()
  }

  /**
   * Deletes the test item left from a run that didn't end and, for a part of the tour that needs one, makes it again.
   * @param needed Whether the part needs the test item, as a part after the first does.
   */
  const readyTestItem = async (needed: boolean) => {
    await deleteTestItem()
    if (needed) {
      const body = JSON.stringify(itemFormBody(TUTORIAL_ITEM, itemFormOptions(items, lists).colors))
      await apiFetch(`${API_BASE}/items`, { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => null)
      reload()
      reloadLists()
    }
  }

  /** Closes what is open and turns off the search, filters and sort, as the tutorial starts and ends. */
  const clearForTutorial = () => {
    setForm((current) => ({ ...current, open: false }))
    setRemoving(undefined)
    setFiltering(false)
    narrow(() => {
      setSearch('')
      setFilters(EMPTY_ITEM_FILTERS)
      setStatus(null)
      setSort(null)
    })
  }

  // On a phone, the header's "⋯" opens the other actions; it goes with the tab.
  useEffect(() => {
    if (!phone) {
      return
    }
    handMore(() => setMoreOpen(true))
    return () => handMore(null)
  }, [phone, handMore])

  // Run the tour by itself the first time, from its first part on, once the items are in, and a tutorial of its when
  // one is asked for: a part of the tour, or the photos tour.
  // The Catalog's tour is the Catalog tab's.
  const asked = tutorial.asked?.id === CATALOG_TREE_TUTORIAL ? null : tutorial.asked
  if (!tour && !photosTour && !importTour && !listsTour && ((!tutorial.seen && state.status === 'ready') || asked)) {
    if (asked?.id === PHOTOS_TUTORIAL) {
      setPhotosTour(true)
    } else if (asked?.id === LISTS_TUTORIAL) {
      setListsTour(true)
      setManaging(false)
    } else if (asked?.id === IMPORT_TUTORIAL) {
      setImportTour(true)
      setTemplateTaken(false)
      setImporter((current) => ({ ...current, open: false }))
    } else {
      setTour(asked ? inventoryTutorialParts(asked.id, asked.onward) : inventoryTutorialParts('inventory-add', true))
    }
    clearForTutorial()
  }

  // Once it runs, the tour counts as seen, and starts without a test item left from a run that didn't end; a part after
  // the first, which starts where the one before leaves the test item, makes it.
  const tutorialStarted = useEffectEvent(() => {
    tutorial.setSeen()
    tutorial.started()
    void readyTestItem(tour![0] > 1)
  })
  useEffect(() => {
    if (tour) {
      tutorialStarted()
    }
  }, [tour])

  // The photos tour starts on the test item, made anew.
  const photosStarted = useEffectEvent(() => {
    tutorial.started()
    void readyTestItem(true)
  })
  useEffect(() => {
    if (photosTour) {
      photosStarted()
    }
  }, [photosTour])

  /** Deletes the lists tour's test categories that are in the lists. */
  const deleteTestCategories = async () => {
    const names: string[] = Object.values(LISTS_TUTORIAL_NAMES)
    for (const entry of lists.categories.filter((each) => names.includes(each.name))) {
      await removeEntry('categories', entry.id)
    }
  }

  // The lists tour starts on its two test categories, made anew.
  const listsStarted = useEffectEvent(async () => {
    tutorial.started()
    await deleteTestCategories()
    await createEntry('categories', LISTS_TUTORIAL_NAMES.first)
    await createEntry('categories', LISTS_TUTORIAL_NAMES.second)
  })
  useEffect(() => {
    if (listsTour) {
      void listsStarted()
    }
  }, [listsTour])

  // The import tour starts without the test items of a run that didn't end.
  const importStarted = useEffectEvent(() => {
    tutorial.started()
    void deleteTestItem(IMPORT_TUTORIAL_SEARCH, isImportTestItem)
  })
  useEffect(() => {
    if (importTour) {
      importStarted()
    }
  }, [importTour])

  // Another tab's link: the filters it sets, with the search and the stock status off, or an item's details once the
  // items are in; then it is let go.
  const { link, taken } = useInventoryLink()
  const [takenLink, setTakenLink] = useState<InventoryLink | null>(null)
  if (link && link !== takenLink && ('filters' in link || state.status === 'ready')) {
    setTakenLink(link)
    if ('filters' in link) {
      narrow(() => {
        setSearch('')
        setStatus(null)
        setFilters(link.filters)
      })
    } else {
      const item = items.find((each) => each.id === link.itemId)
      if (item) {
        openForm(item, true)
      }
    }
  }
  useEffect(() => {
    if (takenLink) {
      taken()
    }
  }, [takenLink, taken])

  // The tab as the tutorial sees it, and what "Fazer por mim" does on it.
  const testItem = items.find((item) => item.brands.some((brand) => brand.code === TUTORIAL_CODE))
  const screen: TutorialScreen<Element> = {
    form: form.open
      ? { item: form.item, viewing: typed?.viewing ?? Boolean(form.details), values: typed?.values ?? form.initial ?? EMPTY_ITEM_FORM }
      : null,
    items,
    search,
    filters,
    filtersOpen: filtering,
    removing,
    busy: sentWith === items,
    phone,
    target: (name) => tutorialTarget(name, TUTORIAL_CODE, testItem?.name, locale),
    openForm,
    setSearch: (value) => narrow(() => setSearch(value)),
    applyFilters: (values) => {
      setFiltering(false)
      narrow(() => setFilters(values))
    },
    saveItem: (item, values) => {
      setForm((current) => ({ ...current, open: false }))
      const body = itemFormBody(values, itemFormOptions(items, lists).colors)
      void send(item ? `${API_BASE}/items/${item.id}` : `${API_BASE}/items`, item ? 'PATCH' : 'POST', body)
    },
    askDelete: setRemoving,
    deleteItem: (item) => {
      setRemoving(undefined)
      // Asked from its details, on a phone: they go with it.
      setForm((current) => ({ ...current, open: false }))
      void send(`${API_BASE}/items/${item.id}`, 'DELETE')
    },
  }
  // The photos of the form's first brand, as it holds them: as last reported, or as it opened.
  const formPhotos = typed?.photos[0] ?? form.photos?.[0] ?? heldPhotos(form.item?.brands[0]?.photos ?? [], API_BASE)
  /** Opens the edit of the test item with its first brand's photos given. */
  const editPhotos = (photos: UploadPhoto[]) => {
    if (testItem) {
      openForm(testItem, false, typed?.values, [photos])
    }
  }
  /** Finds a category by name. */
  const category = (name: string) => lists.categories.find((entry) => entry.name === name)
  const listsScreen: Omit<ListsTutorialScreen<Element>, 'target'> = {
    managing,
    categories: lists.categories.map((entry) => entry.name),
    merging: managing && listsAsk.merging,
    removing: managing ? listsAsk.removing : null,
    busy: false,
    phone,
    openLists: () => setManaging(true),
    rename: (from, to) => {
      const entry = category(from)
      if (entry) {
        void renameEntry('categories', entry.id, to)
      }
    },
    merge: (from, into) => {
      const [entry, other] = [category(from), category(into)]
      if (entry && other) {
        void mergeEntry('categories', entry.id, other.id)
      }
    },
    remove: (name) => {
      const entry = category(name)
      if (entry) {
        void removeEntry('categories', entry.id)
      }
    },
  }
  const importScreen: Omit<ImportTutorialScreen<Element>, 'target'> = {
    importer: importer.open
      ? { codes: importRows.map((row) => row.item.brands[0].code), errors: importRows.filter((row) => row.errors.length > 0).length }
      : null,
    templateTaken,
    items,
    busy: sentWith === items,
    phone,
    openImporter: () => openImporter(),
    takeTemplate: () => {
      downloadCsvTemplate()
      setTemplateTaken(true)
    },
    chooseSample: () => openImporter({ name: IMPORT_TUTORIAL_FILE, text: IMPORT_TUTORIAL_CSV }),
    // Sent and said as Importar does.
    importSample: () => {
      const read = readItemsCsv(IMPORT_TUTORIAL_CSV, lists, locale)
      setImporter((current) => ({ ...current, open: false }))
      setSentWith(items)
      void importItems(API_BASE, 'rows' in read ? read.rows : []).then((result) => {
        if (result) {
          toast.success(importedSummary(result, locale))
        }
        reload()
        reloadLists()
      })
    },
  }
  const photosScreen: Omit<PhotosTutorialScreen<Element>, 'target'> = {
    form: form.open ? { item: form.item, viewing: typed?.viewing ?? Boolean(form.details), photos: formPhotos.length } : null,
    items,
    busy: sentWith === items,
    phone,
    openForm: (item, details) => openForm(item, details),
    addSamplePhotos: () => void samplePhotos().then((samples) => editPhotos([...formPhotos, ...samples].slice(0, ITEM_PHOTO_LIMIT))),
    removeFirstPhoto: () => editPhotos(formPhotos.slice(1)),
    savePhotos: () => {
      if (!testItem) {
        return
      }
      setForm((current) => ({ ...current, open: false }))
      setSentWith(items)
      void savePhotos(testItem, testItem.brands[0], formPhotos).then(reload)
    },
  }

  return (
    <Panel className={classes.base()}>
      <div className={classes.body()} data-testid={ids.body}>
        <div className={classes.toolbar()} data-testid={ids.toolbar}>
          <div className={classes.search()} data-testid={ids.search}>
            <SearchField
              data-tour="search"
              label={texts.search}
              value={search}
              onValueChange={(value) => narrow(() => setSearch(value))}
            />
          </div>
          <div className={classes.view()} data-testid={ids.view}>
            <Segmented
              label={texts.sections.view}
              options={[
                { value: 'list', label: texts.sections.list },
                { value: 'sections', label: texts.sections.sections },
              ]}
              // What shows: the list while a tour runs, whatever the device keeps.
              value={bySection ? 'sections' : 'list'}
              onValueChange={(value) => setView(value as typeof view)}
              fill={phone}
            />
          </div>
          {!phone && (
            <div className={classes.buttons()} data-testid={ids.buttons}>
              <Menu label={common.moreActions} variant="secondary" trigger={common.moreActions} data-tour="more-actions">
                <MenuItem icon={listIcon} onSelect={() => setManaging(true)}>
                  {texts.lists.title}
                </MenuItem>
                <MenuItem icon={importIcon} onSelect={openImporter}>
                  {texts.importItems}
                </MenuItem>
                <MenuItem icon={exportIcon} onSelect={openExporter}>
                  {texts.exportItems}
                </MenuItem>
                <MenuItem icon={printerIcon} onSelect={() => openPrinter(shownSections)}>
                  {texts.sections.cards.print}
                </MenuItem>
              </Menu>
              <Button data-tour="new-item" onClick={() => openForm()}>
                {texts.newItem}
              </Button>
            </div>
          )}
        </div>
        <div className={classes.filters()} data-testid={ids.filters}>
          {phone ? (
            <>
              <ToolButton
                icon={filterIcon}
                label={filterCount ? COMPONENT_TEXTS[locale].filterMenu.active(filterCount) : COMPONENT_TEXTS[locale].filterMenu.title}
                active={filterCount > 0}
                aria-expanded={filtering}
                data-tour="filters"
                onClick={() => setFiltering(true)}
              />
              <ToolButton
                icon={sortIcon}
                label={sort ? texts.sort(sortLabel ?? '') : COMPONENT_TEXTS[locale].filterSheet.sort}
                active={sort !== null}
                aria-expanded={sorting}
                onClick={() => setSorting(true)}
              />
            </>
          ) : (
            <>
              <FilterMenu
                label={texts.filters}
                title={texts.filterTitle}
                rows={(draft) => itemFilterRows(items, draft, locale)}
                values={filters}
                onApply={(values) => narrow(() => setFilters(values))}
                open={filtering}
                onOpenChange={setFiltering}
              />
              {!bySection && <ColumnsMenu hidden={hidden} onHiddenChange={setHidden} />}
            </>
          )}
          <FilterChipGroup
            data-tour="status"
            label={texts.status}
            options={statusOptions(items, status, phone, locale)}
            value={status}
            onValueChange={(value) => narrow(() => setStatus(value as ItemStatus | null))}
          />
          <ClearFilters
            active={filterCount > 0 || status !== null}
            onClear={() =>
              narrow(() => {
                setFilters(EMPTY_ITEM_FILTERS)
                setStatus(null)
              })
            }
          />
          {!bySection && state.status === 'ready' && listed.status === 'ready' && (
            <p className={classes.count()} data-testid={ids.count}>
              {resultSummary(listed.status === 'ready' ? listed.total : 0, items, locale)}
            </p>
          )}
        </div>
        <div className={inventoryTab({ centered: failed }).classes.list()} data-testid={ids.list} data-tour="items">
          {failed && (
            <ErrorState
              title={texts.error.title}
              message={texts.error.message}
              action={{ label: common.retry, onClick: reload }}
            />
          )}
          {!failed && bySection && state.status === 'loading' && <LoadingRows />}
          {!failed && bySection && state.status === 'ready' && (
            <SectionView
              sections={sections}
              off={sectionsOff}
              onOffChange={setSectionsOff}
              sort={sort}
              onSortChange={(next) => narrow(() => setSort(next))}
              onOpen={({ item, brand }) => openForm(item, true, undefined, undefined, brand.id)}
              onStep={({ item, brand }, delta) => step(item, brand, delta)}
              onPrint={({ key }) => openPrinter(new Set([key]))}
              searching={search.trim() !== ''}
              empty={
                items.length > 0 ? (
                  <EmptyState title={texts.empty.notFound.title} message={texts.sections.notFound} action={{ label: texts.empty.clear, onClick: clearAll }} />
                ) : (
                  <EmptyState title={texts.empty.none.title} message={texts.empty.none.message} action={{ label: texts.newItem, onClick: () => openForm() }} />
                )
              }
            />
          )}
          {!failed && !bySection && listed.status === 'loading' && <LoadingRows />}
          {!failed && !bySection && listed.status === 'ready' && (
            <DataTable
              fill
              label={texts.items}
              columns={[
                {
                  key: 'expand',
                  header: texts.expand,
                  headerHidden: true,
                  card: 'lead',
                  // An item of several brands: a chevron that turns down while its brands' rows are open.
                  cell: (row) =>
                    !phone &&
                    !row.brand &&
                    row.item.brands.length > 1 && (
                      <span aria-hidden="true" className={inventoryTab({ open: opened.has(row.item.id) }).classes.chevron()} data-testid={ids.chevron}>
                        <Icon icon={chevronIcon} size={ICON_SIZES.label} />
                      </span>
                    ),
                },
                {
                  key: 'photo',
                  header: texts.photo,
                  headerHidden: true,
                  card: 'thumb',
                  cell: (row) => {
                    const [brand] = rowItem(row).brands
                    return (
                      <TableThumbnail
                        src={brand.photos[0] && photoAddress(brand.photos[0].thumbUrl, API_BASE)}
                        label={texts.photos.view(row.brand ? `${row.item.name} ${brand.partBrand}` : row.item.name)}
                        onOpen={() => setViewer({ item: row.item, brand, photos: heldPhotos(brand.photos, API_BASE) })}
                      />
                    )
                  },
                },
                {
                  key: 'name',
                  header: FILTER_LABELS[locale].columns.name,
                  sortable: true,
                  card: 'main',
                  cell: (row) =>
                    row.brand ? (
                      <TableTitle
                        title={row.brand.partBrand}
                        code={row.brand.code}
                        details={itemDetails(rowItem(row), locale)}
                        check={titleCheck(itemChecks(rowItem(row)), 'partBrand', locale)}
                      />
                    ) : phone ? (
                      <TableTitle
                        title={row.item.name}
                        code={itemCardCode(row.item, locale)}
                        details={itemCardDetails(row.item, locale)}
                        check={titleCheck(itemChecks(row.item), 'name', locale)}
                      />
                    ) : (
                      <span className={classes.title()} data-testid={ids.title}>
                        <TableTitle
                          title={row.item.name}
                          code={itemCodes(row.item)}
                          details={itemDetails(row.item, locale)}
                          check={titleCheck(itemChecks(row.item), 'name', locale)}
                        />
                        {row.item.brands.length > 1 && (
                          <span className={classes.brands()} data-testid={ids.brands}>
                            {texts.brands(row.item.brands.length)}
                          </span>
                        )}
                      </span>
                    ),
                },
                // A phone's cards show no columns but the quantity, which hiding them on the desktop leaves there.
                ...[...COLUMNS[locale], quantityColumn(step, locale)].filter((column) => phone || !hidden.includes(column.key as ItemSortKey)),
                {
                  key: 'actions',
                  header: texts.actions,
                  headerHidden: true,
                  numeric: true,
                  card: 'actions',
                  // A brand's row has none: the item's row edits and deletes the item with its brands.
                  cell: ({ item, brand }) =>
                    !brand &&
                    !phone && (
                      <span className={classes.actions()} data-testid={ids.actions}>
                        <RowAction icon={pencilIcon} label={common.editNamed(item.name)} onClick={() => openForm(item)} />
                        <RowAction
                          icon={trashIcon}
                          label={common.deleteNamed(item.name)}
                          tone="danger"
                          onClick={() => setRemoving(item)}
                        />
                      </span>
                    ),
                },
              ]}
              rows={rows}
              rowKey={(row) => (row.brand ? `${row.item.id}:${row.brand.id}` : row.item.id)}
              // A brand's row is never tinted (see DataTable's rowNested).
              rowStatus={({ item }) => stockTint(item, locale)}
              rowNested={(row) => row.brand !== undefined}
              rowExpanded={(row) => (!phone && !row.brand && row.item.brands.length > 1 ? opened.has(row.item.id) : undefined)}
              onRowOpen={openRow}
              sort={sort}
              onSortChange={(next) => narrow(() => setSort(next))}
              unsortedLabel={FILTER_LABELS[locale].unsorted}
              sortSelect={!phone}
              empty={
                narrowed ? (
                  <EmptyState
                    title={texts.empty.notFound.title}
                    message={texts.empty.notFound.message}
                    action={{ label: texts.empty.clear, onClick: clearAll }}
                  />
                ) : (
                  <EmptyState
                    title={texts.empty.none.title}
                    message={texts.empty.none.message}
                    action={{ label: texts.newItem, onClick: () => openForm() }}
                  />
                )
              }
            />
          )}
          {!failed && !bySection && listed.status === 'ready' && phone && listed.items.length > 0 && (
            <ListEnd count={listed.items.length} total={listed.total} loading={scrolled.status === 'ready' && scrolled.more} onNear={() => setPages((count) => count + 1)} />
          )}
        </div>
      </div>
      {!phone && !bySection && (
        <Pagination
          label={texts.pages}
          page={page}
          pageSize={pageSize}
          total={failed ? 0 : loadedTotal}
          pageSizes={PAGE_SIZES}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      )}
      {phone && (
        <button
          type="button"
          aria-label={texts.newItem}
          data-tour="new-item"
          className={classes.fab()}
          data-testid={ids.fab}
          onClick={() => openForm()}
        >
          <Icon icon={plusIcon} size={ICON_SIZES.fab} />
        </button>
      )}
      {phone && (
        <>
          <FilterSheet
            open={filtering}
            onClose={() => setFiltering(false)}
            rows={(draft) => itemFilterRows(items, draft, locale)}
            values={filters}
            sort={sort}
            sortOptions={ITEM_SORT_OPTIONS[locale]}
            count={(draft) => matchingCount(items, draft, status, search)}
            onApply={(values, next) => {
              setFiltering(false)
              narrow(() => {
                setFilters(values)
                setSort(next)
              })
            }}
          />
          <SortSheet
            open={sorting}
            onClose={() => setSorting(false)}
            sort={sort}
            options={ITEM_SORT_OPTIONS[locale]}
            onSortChange={(next) => narrow(() => setSort(next))}
          />
          <ActionSheet
            open={moreOpen}
            onClose={() => setMoreOpen(false)}
            title={common.moreActions}
            actions={[
              { icon: listIcon, label: texts.lists.title, onSelect: () => setManaging(true) },
              { icon: importIcon, label: texts.importItems, onSelect: openImporter },
              { icon: exportIcon, label: texts.exportItems, onSelect: openExporter },
              { icon: printerIcon, label: texts.sections.cards.print, onSelect: () => openPrinter(shownSections) },
              { icon: playIcon, label: texts.tutorial, onSelect: () => tutorial.start('inventory-add', true) },
            ]}
          />
        </>
      )}
      <ItemFormDialog
        key={`form-${form.session}`}
        open={form.open}
        item={form.item}
        details={form.details}
        scrollToBrand={form.brand}
        items={items}
        lists={lists}
        catalog={catalog.status === 'ready' ? catalog.catalog : undefined}
        onCreateEntry={createEntry}
        initialForm={form.initial}
        initialPhotos={form.photos}
        onDuplicate={duplicate}
        onDelete={setRemoving}
        onFormChange={followForm}
        onClose={() => setForm((current) => ({ ...current, open: false }))}
        onConfirmed={(saved) => {
          setForm((current) => (current.item?.id === saved.id ? { ...current, item: saved } : current))
          reload()
        }}
        onGone={() => {
          setForm((current) => ({ ...current, open: false }))
          reload()
        }}
        onSaved={() => {
          // A new item is the newest, first on the first page.
          if (!form.item) {
            setPage(1)
          }
          setForm((current) => ({ ...current, open: false }))
          setSentWith(items)
          reload()
        }}
      />
      <ImportItemsDialog
        key={`import-${importer.session}`}
        open={importer.open}
        lists={lists}
        initialFile={importer.file}
        onRowsChange={setImportRows}
        onTemplate={() => setTemplateTaken(true)}
        onClose={() => setImporter((current) => ({ ...current, open: false }))}
        onImported={() => {
          setImporter((current) => ({ ...current, open: false }))
          setPage(1)
          // The import tour waits for the items imported, as for a save.
          setSentWith(items)
          reload()
          reloadLists()
        }}
      />
      <ExportItemsDialog
        key={`export-${exporter.session}`}
        open={exporter.open}
        query={itemListQuery(filters, status, { search, sort })}
        count={bySection ? matchingCount(items, filters, status, search) : listed.status === 'ready' ? listed.total : 0}
        narrowed={narrowed}
        stock={stock}
        initial={shownSections}
        onClose={() => setExporter((current) => ({ ...current, open: false }))}
      />
      <PrintCardsDialog
        key={`print-${printer.session}`}
        open={printer.open}
        stock={stock}
        initial={printer.chosen}
        onClose={() => setPrinter((current) => ({ ...current, open: false }))}
      />
      <ManageListsDialog
        open={managing}
        lists={lists}
        items={items}
        onRename={renameEntry}
        onMerge={mergeEntry}
        onRemove={removeEntry}
        onChanged={(change) => {
          reload()
          if (change) {
            setFilters((held) => followEntryChange(held, change))
          }
        }}
        onShowItems={(shown) => {
          setManaging(false)
          narrow(() => {
            setSearch('')
            setStatus(null)
            setFilters(shown)
          })
        }}
        onClose={() => setManaging(false)}
        onAskChange={setListsAsk}
      />
      <InventoryTutorial
        open={tour !== null}
        parts={tour ?? []}
        onClose={() => {
          setTour(null)
          clearForTutorial()
          void deleteTestItem()
        }}
        screen={screen}
      />
      <PhotosTutorial
        open={photosTour}
        onClose={() => {
          setPhotosTour(false)
          clearForTutorial()
          void deleteTestItem()
        }}
        screen={photosScreen}
        code={TUTORIAL_CODE}
        itemName={testItem?.name}
      />
      <ListsTutorial
        open={listsTour}
        onClose={() => {
          setListsTour(false)
          setManaging(false)
          clearForTutorial()
          void deleteTestCategories()
        }}
        screen={listsScreen}
      />
      <ImportTutorial
        open={importTour}
        onClose={() => {
          setImportTour(false)
          setImporter((current) => ({ ...current, open: false }))
          clearForTutorial()
          void deleteTestItem(IMPORT_TUTORIAL_SEARCH, isImportTestItem)
        }}
        screen={importScreen}
        code={IMPORT_TUTORIAL_CODES[0]}
      />
      <ImageViewer
        open={viewer !== undefined}
        onClose={() => setViewer(undefined)}
        name={viewer?.item.name ?? ''}
        code={viewer?.brand.code ?? ''}
        caption={viewer?.item.description ?? undefined}
        photos={viewer?.photos ?? []}
        onPhotosChange={changePhotos}
        limit={ITEM_PHOTO_LIMIT}
      />
      <DeleteItemDialog
        open={removing !== undefined}
        item={removing}
        onClose={() => setRemoving(undefined)}
        onDeleted={() => {
          // The last item of a page leaves it empty: the page before takes its place.
          if (shown.length === 1 && page > 1) {
            setPage(page - 1)
          }
          setRemoving(undefined)
          // Deleted from its details, on a phone: they go with it.
          setForm((current) => ({ ...current, open: false }))
          setSentWith(items)
          reload()
        }}
      />
    </Panel>
  )
}

type ListEndProps = {
  /** How many items the list shows. */
  count: number
  /** How many match in all. */
  total: number
  /** Whether the next items are on their way. */
  loading: boolean
  /** Asks for the next items. */
  onNear: () => void
}

/**
 * The end of a phone's list as it loads more: skeleton cards while the next items come, a mark that asks for them once
 * it is within a screen of the window's bottom, or "Fim da lista" once every item is in.
 */
function ListEnd({ count, total, loading, onNear }: ListEndProps) {
  const { classes, ids } = inventoryTab()
  const texts = useMessages(INVENTORY_SCREEN_TEXTS)
  const mark = useRef<HTMLDivElement>(null)
  const near = useEffectEvent(onNear)
  const done = count >= total

  // Watch the mark again after each load: one still within a screen of the bottom asks for more at once.
  useEffect(() => {
    const element = mark.current
    if (!element || done || loading) {
      return
    }
    const watch = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && near(), { rootMargin: '0px 0px 100% 0px' })
    watch.observe(element)
    return () => watch.disconnect()
  }, [count, done, loading])

  if (done) {
    return (
      <p className={classes.end()} data-testid={ids.end}>
        {texts.end}
      </p>
    )
  }
  return (
    <>
      {loading && <LoadingRows />}
      <div ref={mark} className={classes.more()} data-testid={ids.more} />
    </>
  )
}

function LoadingRows() {
  const { classes, ids } = inventoryTab()
  const texts = useMessages(INVENTORY_SCREEN_TEXTS)
  return (
    <div aria-busy="true" className={classes.loading()} data-testid={ids.loading}>
      <Spinner size="sm" label={texts.loading} className={classes.spinner()} />
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className={classes.loadingRow()} data-testid={ids.loadingRow}>
          <Skeleton shape="block" width={LOADING_THUMB} height={LOADING_THUMB} />
          <div className={classes.loadingLines()} data-testid={ids.loadingLines}>
            {LOADING_LINES.map((width) => (
              <Skeleton key={width} width={width} />
            ))}
          </div>
          <Skeleton width={LOADING_QUANTITY} />
        </div>
      ))}
    </div>
  )
}

function Coded({ value, name, check = false }: { value: string; name: string; check?: boolean }) {
  const { classes, ids } = inventoryTab({ muted: value === NOT_APPLICABLE })
  return (
    <span title={name} className={classes.coded()} data-testid={ids.coded}>
      <CheckValue check={check}>{value}</CheckValue>
    </span>
  )
}

/** An item's position, its full name in the language chosen as the cell's title. */
function PositionCell({ item }: { item: Item }) {
  const { locale } = useLocale()
  return <Coded value={item.position} name={POSITION_NAMES[locale][item.position]} />
}

/** An item's side, its full name in the language chosen as the cell's title. */
function SideCell({ item }: { item: Item }) {
  const { locale } = useLocale()
  return <Coded value={item.side} name={SIDE_NAMES[locale][item.side]} />
}

/** An item's color, or "Várias" in the language chosen when its brands differ. */
function ColorCell({ item }: { item: Item }) {
  const { locale } = useLocale()
  const color = brandsValue(item, 'color', locale)!
  return <Coded value={color} name={color === NOT_APPLICABLE ? INVENTORY_SCREEN_TEXTS[locale].colorNotApplicable : color} check={isCheck(item, 'color')} />
}

/** An item's location, or "Várias" in the language chosen when its brands differ. */
function LocationCell({ item }: { item: Item }) {
  const { locale } = useLocale()
  return (
    <span className={CELLS.classes.location()} data-testid={CELLS.ids.location}>
      <CheckValue check={isCheck(item, 'location')}>{brandsValue(item, 'location', locale)}</CheckValue>
    </span>
  )
}

/** An item's unit price, or the range of its brands' prices, in the language chosen. */
function PriceRange({ item }: { item: Item }) {
  const { locale } = useLocale()
  return (
    <span className={CELLS.classes.price()} data-testid={CELLS.ids.price}>
      {formatPriceRange(item, locale)}
    </span>
  )
}
