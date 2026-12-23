import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { AppState, Pressable, RefreshControl, ScrollView, Text as RNText, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { apiFetch } from '@apc/domain/auth';
import {
  exportIcon,
  filterIcon,
  ICON_SIZES,
  importIcon,
  listIcon,
  playIcon,
  plusIcon,
  printerIcon,
  sortIcon,
} from '@apc/tokens/icons';
import {
  itemCardCode,
  itemCardDetails,
  resultSummary,
  STOCK_STATUS_SHORT,
  stockTint,
  type Item,
  type ItemBrand,
  type ItemStatus,
} from '@apc/domain/items';
import { activeFilterCount, type FilterValues } from '@apc/ui-spec/filters';
import {
  EMPTY_ITEM_FILTERS,
  FILTER_LABELS,
  followEntryChange,
  ITEM_SORT_OPTIONS,
  itemFilterRows,
  itemListQuery,
  matchingCount,
} from '@apc/domain/item-filters';
import { itemChecks, statusFilters, titleCheck } from '@apc/domain/item-checks';
import { INVENTORY_VIEW_KEY, INVENTORY_VIEWS, itemSections, type InventoryView, type SectionRow } from '@apc/domain/item-sections';
import { duplicateForm, EMPTY_ITEM_FORM, itemFormBody, itemFormOptions, type ItemForm } from '@apc/domain/item-form';
import { inventoryTutorialParts, isTestItem, TUTORIAL_CODE, TUTORIAL_ITEM } from '@apc/domain/inventory-tutorial';
import { PHOTOS_TUTORIAL } from '@apc/domain/photos-tutorial';
import {
  IMPORT_TUTORIAL,
  IMPORT_TUTORIAL_CODES,
  IMPORT_TUTORIAL_CSV,
  IMPORT_TUTORIAL_FILE,
  IMPORT_TUTORIAL_SEARCH,
  isImportTestItem,
} from '@apc/domain/import-tutorial';
import { importedSummary, importItems, readItemsCsv, type CsvItemRow } from '@apc/domain/item-csv';
import { catalogFrom, type InventoryLink } from '@apc/domain/catalog';
import { SCROLL_PAGE_SIZE, sortValue, type Sort } from '@apc/domain/list-query';
import { copiedPhotos, ITEM_PHOTO_LIMIT } from '@apc/domain/photos';
import { copyNotice } from '@apc/domain/sync-copy';
import { conflictsNotice, INVENTORY_NEEDS_SERVER, waitingNotice } from '@apc/domain/sync-queue';
import { ActionSheet } from '../../components/ActionSheet';
import { apiUrl } from '../../app/api';
import { DataTable, TableThumbnail } from '../../components/DataTable';
import { Button } from '../../components/Button';
import { EmptyState, ErrorState } from '../../components/EmptyState';
import { FieldScrollView } from '../../components/FieldScrollView';
import { FilterChipGroup } from '../../components/FilterChip';
import { ClearFilters } from '../../components/FilterMenu';
import { FilterSheet, SortSheet } from '../../components/FilterSheet';
import { Icon } from '../../components/Icon';
import type { UploadPhoto } from '../../components/ImageUpload';
import { ImageViewer } from '../../components/ImageViewer';
import { ConflictsDialog } from '../sync/ConflictsDialog';
import { DeleteItemDialog } from './item/DeleteItemDialog';
import { ExportItemsDialog } from './transfer/ExportItemsDialog';
import { ImportItemsDialog } from './transfer/ImportItemsDialog';
import { PrintCardsDialog } from './transfer/PrintCardsDialog';
import { ItemFormDialog } from './item/ItemFormDialog';
import { ManageListsDialog } from './lists/ManageListsDialog';
import { enqueue, onRefused } from '../sync/inventoryCopy';
import { pickPhotos } from './photos/photos';
import { photosOperation } from '../sync/queuedPhotos';
import { heldPhotos, keepFullPhotos, photoSource, usePhotoCache } from '../sync/photoCache';
import { useCopyPages, useInventoryCopy } from '../sync/useInventoryCopy';
import { useItemLists } from './lists/useItemLists';
import { useLowStockAlerts } from '../notifications/useLowStockAlerts';
import { Segmented } from '../../components/Segmented';
import { Skeleton } from '../../components/Skeleton';
import { Spinner } from '../../components/Spinner';
import { useStoredTab } from '../../components/Tabs';
import { useToast } from '../../components/Toast';
import { SearchField } from '../../components/TextField';
import type { Locale } from '@apc/domain/locale';
import { newId } from '../../app/ids';
import { useLocale, useMessages } from '../../app/locale';
import { useTheme } from '../../app/theme';
import { ToolButton } from '../../components/ToolButton';
import { tourTarget } from '../../components/Tour';
import { NumericReadout, Text } from '../../components/Typography';
import { useTutorials } from '../dashboard/tutorialsContext';
import { CardTitle } from './browse/ItemCard';
import { QuantitySteps } from './browse/QuantitySteps';
import { useKeptOrder } from './browse/useKeptOrder';
import { SectionView } from './browse/SectionView';
import { LOADING_LINES, LOADING_QUANTITY, LOADING_THUMB, useStyles } from './InventoryTab.styles';
import { InventoryTutorial } from './tutorial/InventoryTutorial';
import { PhotosTutorial } from './tutorial/PhotosTutorial';
import { ImportTutorial } from './tutorial/ImportTutorial';
import { ListsTutorial } from './tutorial/ListsTutorial';
import { LISTS_TUTORIAL, LISTS_TUTORIAL_NAMES } from '@apc/domain/lists-tutorial';
import { CATALOG_TREE_TUTORIAL } from '@apc/domain/catalog-tree-tutorial';
import { createListEntry } from '@apc/domain/lists';
import { shareTemplate } from './transfer/csv';
import { samplePhotos } from './tutorial/samplePhotos';
import { useInventoryLink } from '../dashboard/inventoryLinkContext';
import { useMoreActions } from '../dashboard/moreActionsContext';
import { COMMON_TEXTS, COMPONENT_TEXTS } from '@apc/domain/app-texts';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import { PHONE_TEXTS } from '../../app/phoneTexts';

// The Inventory tab, the same as the web's on a phone (the Estoque mockup): on the canvas, with no panel around it, a
// search by name or part code, the filters, the stock status chips with how many items each finds ("Baixo · 5"), a
// counter of the items shown, the total and the stock alerts, and every item as a card, all scrolling together. Low
// and out-of-stock cards are tinted by the table, and an item that reaches its minimum raises a warning in Alertas,
// once while it stays there (a toast too when a save or an import brought it there).
// The round "+" at the bottom right, above the bottom bar, opens the item form. A save, a delete, a new name and a
// photo changed are queued on the phone (see @apc/domain/sync-queue): they show at once, also away from the server, and
// go to it as soon as it can be reached, the tile above the list saying how many wait; a change the server refuses
// says so in a toast, and one that conflicts with what changed on the computer waits for the user to settle it, the
// tile's "Resolver conflitos" listing each (see ConflictsDialog.tsx). What another device changed shows by itself: the
// copy syncs when the app comes back to the foreground, at a pull down on the list, and every AUTO_SYNC_MS while the tab
// is on screen and nothing is open over the list. Gerenciar listas, Importar Peças, Exportar Peças and the tutorial need the server, and say so
// while it can't be reached, the tutorial not starting by itself then. A card has no pencil or trash: its details fill the screen (the Detalhes mockup), with Editar
// and Duplicar at the bottom and Excluir at the top right, which asks to confirm over them and, once the item is gone,
// closes them too. A card is an item: its
// name, its first code with its part brand or how many brands make it, and where it fits, what it is made of and its price;
// its quantity, on a line of its own, has its stock status under it (un., Baixo or Esgotado) in the card's tone, and sits
// between a − and a + (see browse/QuantitySteps.tsx), unless several brands make the item, whose card shows their total.
// A tap on a card opens the item's details. "Gerenciar listas" renames, merges and deletes the
// categories, brands and models the form picks from; the list loads again after each change, the filters following a
// name renamed or merged, and a name in use leads to its items. "Importar Peças" adds and updates many items at once from a spreadsheet, and the list and the lists load again;
// "Exportar Peças" hands every item of the list as it is, on every page, to the share sheet in the same format.
// The details' Duplicar opens a new item's form filled in as a copy of it, with copies of its photos or without them. The
// round Filtros opens "Filtrar e ordenar" in a bottom sheet (the filters and the sort, applied together on "Ver n
// itens", which counts the items they would show), and the round Ordenar the sorts alone, by any of the web's columns,
// each in the accent while a filter or a sort is on, as the web does on a phone. They, the stock status chips (one at a
// time) and "Limpar filtros" narrow the list the same as the web, sent to the API as the list query with the search,
// and the list shows what matches, newest first, loading its next SCROLL_PAGE_SIZE items once it scrolls within a
// screen of its end, skeleton cards showing while they come, and saying "Fim da lista" once every item is in. A search,
// a filter or a sort starts the list over, and a save or a delete loads what it shows again, so it stays where it was. While the items load, skeleton cards hold their place; when nothing is
// in stock, the empty state offers "Novo item", and when the search or the filters leave nothing, it offers to clear
// them; when the API fails, the error state offers to try again. Each card's thumbnail shows the item's cover and
// opens its photos in the ImageViewer (a brand's card, that brand's photos), where each photo removed, changed or added is saved at once and the list
// follows. The Inventory tour runs over the tab by itself the first time, its three parts in a row, again from Mais ações,
// and a part alone from the user menu's Tutoriais: it starts and ends with the test item deleted and the search, filters
// and sort off, a part after the first making the test item it needs. The Catalog can open the tab on a part's
// details, or with the filters that list the parts that fit a car, the search and the stock status off (see
// inventoryLinkContext.ts). Gerenciar listas, Importar Peças, Exportar Peças
// and Tutorial do estoque sit in a bottom sheet the header's "⋯" opens (the Mais ações mockup), as the web does on a
// phone.
// "Lista | Por seção" under the search switches to the stock by section (see browse/SectionView.tsx), a choice the
// phone keeps, with the same search, filters, stock status and sort. A tap on a − or +, there or on the list, is queued
// as a stock move of one piece, as a save's change of quantity is: it shows at once, the taps go to the server in
// order, each counted once even when an answer is lost, and away from the server they wait with the other changes. A
// card of the list keeps its place while it is tapped, until the list loads again (see browse/useKeptOrder.ts). While a
// tour runs, the tab shows the list, which its steps point at. "Imprimir cartões", in the same bottom sheet, prints the
// sections of the stock as cards on A4 (see transfer/PrintCardsDialog.tsx), and an open section has its own button,
// fixed beside the round "+".

/** How often the copy syncs while the tab is on screen, in ms. */
export const AUTO_SYNC_MS = 30_000;
/** The items while the copy loads, the same list on every render. */
const NO_ITEMS: Item[] = [];
/**
 * Names the stock status chips, outside the menu (one at a time, none for every item), in short, each with how many
 * items it finds; "A conferir" only while there is something to check (see statusFilters).
 * @param items Every item in stock.
 * @param chosen The chip on, or null.
 * @param locale The language.
 * @returns The chips' options, e.g. "Baixo · 5" and "Esgotado · 4".
 */
function statusOptions(items: readonly Item[], chosen: ItemStatus | null, locale: Locale) {
  return statusFilters(items, chosen).map(({ value, count }) => ({ value, label: `${STOCK_STATUS_SHORT[locale][value]} · ${count}` }));
}

/** A card of the list: an item. */
type InventoryRow = { item: Item };

/**
 * Builds the column of each card's name: the item's name, its first code with its part brand or how many brands make
 * it, and where it fits, what it is made of and its price, each on one line.
 * @param locale The language of its header.
 * @returns The name column.
 */
function nameColumn(locale: Locale): ComponentProps<typeof DataTable<InventoryRow>>['columns'][number] {
  return {
    key: 'name',
    header: FILTER_LABELS[locale].columns.name,
    card: 'main',
    cell: ({ item }) => (
      <View ref={isTestItem(item) ? tourTarget('tutorial-row') : rowTarget(item)} collapsable={false}>
        <ItemTitle item={item} />
      </View>
    ),
  };
}

/**
 * Builds the column of each card's thumbnail: the cover of the item's first brand, which opens that brand's photos.
 * @param onOpen Opens the photos of an item's brand in the viewer.
 * @param locale The language of its header and its name.
 * @returns The photo column.
 */
function photoColumn(
  onOpen: (item: Item, brand: ItemBrand) => void,
  locale: Locale,
): ComponentProps<typeof DataTable<InventoryRow>>['columns'][number] {
  const texts = INVENTORY_SCREEN_TEXTS[locale];
  return {
    key: 'photo',
    header: texts.photo,
    card: 'thumb',
    cell: ({ item }) => {
      const [brand] = item.brands;
      return (
        <TableThumbnail
          src={brand.photos[0] && photoSource(brand.photos[0], 'thumb')}
          label={texts.photos.view(item.name)}
          onOpen={() => onOpen(item, brand)}
        />
      );
    },
  };
}

/**
 * Builds the column of each card's quantity, on a line of its own under the name: an item's quantity between its − and
 * +, or its total when several brands make it.
 * @param onStep Takes a piece out of an item's brand (-1) or puts one in (1).
 * @param locale The language of its header.
 * @returns The quantity column.
 */
function quantityColumn(onStep: (row: SectionRow, delta: number) => void, locale: Locale): ComponentProps<typeof DataTable<InventoryRow>>['columns'][number] {
  return {
    key: 'quantity',
    header: INVENTORY_SCREEN_TEXTS[locale].quantityShort,
    numeric: true,
    card: 'foot',
    cell: ({ item }) => (
      <QuantitySteps tinted item={item} brand={item.brands.length === 1 ? item.brands[0] : undefined} onStep={(brand, delta) => onStep({ item, brand }, delta)} />
    ),
  };
}

/**
 * Marks the card of the import tour's first test item, which its "Na lista" points at.
 * @param item The card's item.
 * @returns The mark, or none for any other item.
 */
function rowTarget(item: Item) {
  return item.brands.some((brand) => brand.code === IMPORT_TUTORIAL_CODES[0]) ? tourTarget('import-row') : undefined;
}

type InventoryTabProps = {
  /** The logged user's id, whose low-stock warnings the tab keeps; none in tests that don't need them. */
  userId?: string;
};

export function InventoryTab({ userId = '' }: InventoryTabProps) {
  const { locale } = useLocale();
  const texts = INVENTORY_SCREEN_TEXTS[locale];
  const common = COMMON_TEXTS[locale];
  const network = PHONE_TEXTS[locale].localNetwork;
  const { styles, ids } = useStyles();
  const { colors } = useTheme();
  const [filters, setFilters] = useState<FilterValues>(EMPTY_ITEM_FILTERS);
  const [status, setStatus] = useState<ItemStatus | null>(null);
  const [search, setSearch] = useState('');
  // The column the list is sorted by, or null for the newest first.
  const [sort, setSort] = useState<Sort | null>(null);
  // The view this phone shows, the list or the stock by section, null until read, and the section open, by key.
  const [view, setView] = useStoredTab<InventoryView>(INVENTORY_VIEW_KEY, INVENTORY_VIEWS);
  const [sectionKey, setSectionKey] = useState<string | null>(null);
  // Where the tab is scrolled to, where its sections were when one opened, and whether they wait to be drawn again to go
  // back there.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const sectionsOffset = useRef(0);
  const returning = useRef(false);
  // Whether the user pulled the sections down, which shows the sync; those of − and + stay out of the way.
  const [pulled, setPulled] = useState(false);
  // How many pages the list shows, loading the next as it scrolls to its end.
  const [pages, setPages] = useState(1);
  const narrowed = search.trim() !== '' || itemListQuery(filters, status) !== '';
  const filterCount = activeFilterCount(filters);
  const sortLabel = ITEM_SORT_OPTIONS[locale].find((option) => option.value === sortValue(sort))?.label;
  // The phone's copy of the inventory, which the list reads: every item, for the counter, the filter options and the
  // form; and the pages shown of the items the search and the filters let through.
  const copy = useInventoryCopy();
  // The photos kept on the phone, which the cards and the viewer show once kept.
  usePhotoCache();
  const state = copy.items ? { status: 'ready' as const, items: copy.items } : { status: copy.offline ? ('error' as const) : ('loading' as const) };
  const listQuery = itemListQuery(filters, status, { search, pageSize: SCROLL_PAGE_SIZE, sort });
  const listed = useCopyPages(copy, listQuery, pages);
  // Each time the stock loads, warn about the items newly at or below their minimum.
  useLowStockAlerts(state.status === 'ready' ? state.items : null, userId);
  // The lists the item form picks from and creates names in, from the copy, with the names queued.
  const { lists } = copy;
  const { create: createEntry, merge: mergeEntry, rename: renameEntry, remove: removeEntry } = useItemLists(lists);
  // The catalog, from the copy, for the generations and versions the item form offers for a vehicle.
  const catalog = useMemo(() => (copy.catalog ? catalogFrom(copy.catalog, locale) : undefined), [copy.catalog, locale]);
  const toast = useToast();
  // Whether "Gerenciar listas" is open.
  const [managing, setManaging] = useState(false);
  // Whether the sheet of the other actions, which the header's "⋯" opens, is open.
  const [moreOpen, setMoreOpen] = useState(false);
  const handMore = useMoreActions();
  // Whether "Importar Peças" is open; each opening starts with no file.
  // Importar Peças: whether it is open, each opening a new one, and a file it opens having read.
  const [importer, setImporter] = useState<{ open: boolean; session: number; file?: { name: string; text: string } }>({ open: false, session: 0 });
  // Whether "Exportar Peças" is open; each opening starts without the photo paths.
  const [exporter, setExporter] = useState({ open: false, session: 0 });
  // Whether "Imprimir cartões" is open, and the sections it opens with chosen, every one when null.
  const [printer, setPrinter] = useState<{ open: boolean; session: number; chosen: ReadonlySet<string> | null }>({ open: false, session: 0, chosen: null });
  // The item form: closed, open on a new item, an item to edit or an item's details (maybe scrolled to a brand),
  // maybe with values and photos filled in. Each opening starts a new form.
  const [form, setForm] = useState<{
    open: boolean;
    item?: Item;
    details?: boolean;
    brand?: string;
    initial?: ItemForm;
    photos?: UploadPhoto[][];
    session: number;
  }>({
    open: false,
    session: 0,
  });
  // The form as typed, whether it shows the details and each brand's photos, which the tutorials' steps read.
  const [typed, setTyped] = useState<{ values: ItemForm; viewing: boolean; photos: readonly UploadPhoto[][] }>();
  const followForm = useCallback(
    (values: ItemForm, viewing: boolean, photos: readonly UploadPhoto[][]) => setTyped({ values, viewing, photos }),
    [],
  );
  // Whether the filter sheet is open, and the sort sheet.
  const [filtering, setFiltering] = useState(false);
  const [sorting, setSorting] = useState(false);
  const tutorial = useTutorials();
  // The parts of the tour that runs, while it runs, and the items on screen when it, or a save or delete of the user,
  // last sent a change: until the list loads again, the change is still on its way, and the tour doesn't take it as
  // left undone.
  const [tour, setTour] = useState<number[] | null>(null);
  // Whether the photos tour runs.
  const [photosTour, setPhotosTour] = useState(false);
  // Whether the import tour runs, with the rows of the file Importar Peças read and whether the template was taken.
  const [importTour, setImportTour] = useState(false);
  const [importRows, setImportRows] = useState<readonly CsvItemRow[]>([]);
  const [templateTaken, setTemplateTaken] = useState(false);
  // Whether the lists tour runs, with the question Gerenciar listas asks.
  const [listsTour, setListsTour] = useState(false);
  const [listsAsk, setListsAsk] = useState<{ merging: boolean; removing: string | null }>({ merging: false, removing: null });
  const [sentWith, setSentWith] = useState<Item[]>();
  // The item the delete confirmation asks about, while it is open; and whether the details' own one is open.
  const [removing, setRemoving] = useState<Item>();
  const [removingShown, setRemovingShown] = useState(false);
  // The brand of an item whose photos the viewer shows, while it is open, with the photos on screen.
  const [viewer, setViewer] = useState<{ item: Item; brand: ItemBrand; photos: UploadPhoto[] }>();
  // Whether the conflicts with the computer are open; they close once the last is settled.
  const [settling, setSettling] = useState(false);
  if (settling && copy.conflicts.length === 0) {
    setSettling(false);
  }
  const items = state.status === 'ready' ? state.items : NO_ITEMS;
  // The items listed, which keep their places from a tap on a − or + until the list loads again.
  const { shown, kept, keep, release } = useKeptOrder(listed.status === 'ready' ? listed.items : NO_ITEMS, items, listQuery);
  const rows = shown.map((item): InventoryRow => ({ item }));
  const failed = state.status === 'error' || listed.status === 'error';
  // The stock by section, every item the search, the filters and the stock status let through, in the list's sort.
  const bySection = view === 'sections' && tour === null && !photosTour && !importTour && !listsTour;
  const sections = useMemo(
    () => (bySection && copy.items ? itemSections(copy.items, { filters, status, search, sort }) : []),
    [bySection, copy.items, filters, status, search, sort],
  );
  // The section open as a screen of its own, which a search covers with the parts it finds.
  const openedSection = search.trim() === '' ? sections.find(({ key }) => key === sectionKey) : undefined;
  // The error and the empty states sit centered in the list's room.
  const centered = failed || (listed.status === 'ready' && (bySection ? sections.length === 0 : shown.length === 0));

  // Whether taps of − and + may be on their way: by section, and on the list since one. Each waits for the moment it takes
  // to be sent, and the notice of what waits and the spinner coming and going would move the parts under the finger, so
  // the notice then shows only away from the server and the spinner only at a pull down.
  const stepping = bySection || kept;
  const waits = copy.waiting > 0 && (!stepping || copy.offline);

  /** Changes the search, the filters, the stock status or the sort, starting the list over. */
  const narrow = (change: () => void) => {
    change();
    setPages(1);
  };

  /**
   * Loads the next items once the list scrolls within a screen of its end, unless they are on their way or all in; by
   * section, draws the next cards.
   * @param event The scroll.
   */
  const scrolled = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = nativeEvent;
    offset.current = contentOffset.y;
    const near = contentOffset.y + layoutMeasurement.height * 2 >= contentSize.height;
    const left = bySection
      ? pages * SCROLL_PAGE_SIZE < sections.reduce((sum, section) => sum + section.rows.length, 0)
      : listed.status === 'ready' && !listed.more && listed.items.length < listed.total;
    if (near && left) {
      setPages((count) => count + 1);
    }
  };

  /**
   * Opens a section as a screen of its own, at its top, or goes back to the sections, where they were.
   * @param key The section's key, or null.
   */
  const openSection = useCallback((key: string | null) => {
    returning.current = key === null;
    if (key !== null) {
      sectionsOffset.current = offset.current;
      scroll.current?.scrollTo({ y: 0, animated: false });
    }
    setSectionKey(key);
    setPages(1);
  }, []);

  /** Scrolls the sections back to where they were, once they are as tall again. */
  const sectionsDrawn = () => {
    if (returning.current) {
      returning.current = false;
      scroll.current?.scrollTo({ y: sectionsOffset.current, animated: false });
    }
  };

  /**
   * Queues a tap on a part's − or + as a move of one piece, then syncs.
   * @param row The part.
   * @param delta One piece out (-1) or in (1).
   */
  const stepRow = ({ item, brand }: SectionRow, delta: number) => {
    const label = `${item.name} ${brand.code}`;
    enqueue([{ id: newId(), type: 'moveStock', itemId: item.id, brandId: brand.id, delta, at: new Date().toISOString(), label }]).then(copy.sync, () => {});
  };

  /** Queues a tap on the − or + of a card of the list, which stays in its place. */
  const stepListed = (row: SectionRow, delta: number) => {
    keep();
    stepRow(row, delta);
  };

  // The sections chosen as the print and the export dialogs open: by section, those the view shows, as the web does; from
  // the list, every one.
  const shownSections = bySection ? new Set(sections.map(({ key }) => key)) : null;
  /** Opens "Imprimir cartões" with some sections chosen, or every one. */
  const openPrinter = (chosen: ReadonlySet<string> | null) => setPrinter((current) => ({ open: true, session: current.session + 1, chosen }));

  /** Turns off the search, the filters and the stock status, to show every item again. */
  const clearAll = () =>
    narrow(() => {
      setSearch('');
      setFilters(EMPTY_ITEM_FILTERS);
      setStatus(null);
    });

  /** Brings the copy up to date with the server, after an item was saved or deleted, or as the list is pulled down. */
  const reload = () => {
    release();
    copy.sync();
  };
  // What another device changed shows by itself: besides when the app comes back to the foreground and at a pull down,
  // the copy syncs every AUTO_SYNC_MS while the tab is on screen, the app in the foreground and nothing open over the
  // list.
  const overlaid =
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
    settling ||
    tour !== null ||
    photosTour ||
    importTour ||
    listsTour;
  const { sync } = copy;
  useEffect(() => {
    if (overlaid) {
      return;
    }
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') {
        release();
        sync();
      }
    }, AUTO_SYNC_MS);
    return () => clearInterval(timer);
  }, [overlaid, sync, release]);

  /**
   * Queues the photos the viewer changed, showing them at once and going back to the ones before if they can't be queued.
   * @param photos The brand's photos after the change.
   * @returns Whether they were queued.
   */
  const changePhotos = async (photos: UploadPhoto[]) => {
    if (!viewer) {
      return false;
    }
    setViewer({ ...viewer, photos });
    const queued = await photosOperation({ itemId: viewer.item.id, brandId: viewer.brand.id, label: viewer.item.name }, viewer.brand.photos, photos)
      .then((change) => change && enqueue([change]))
      .then(
        () => true,
        () => false,
      );
    if (!queued) {
      setViewer((current) => current && { ...current, photos: viewer.photos });
      return false;
    }
    reload();
    return true;
  };

  /** Opens the item form on a new item, an item to edit, or an item's details, maybe with values and photos filled in. */
  const openForm = (item?: Item, details = false, initial?: ItemForm, photos?: UploadPhoto[][], brand?: string) => {
    // What the last form held goes with it, so the tutorial reads the new one as opened until it says otherwise.
    setTyped(undefined);
    setForm((current) => ({ open: true, item, details, brand, initial, photos, session: current.session + 1 }));
    // An item opened keeps its full photos on the phone.
    if (item) {
      keepFullPhotos(item.brands.flatMap((each) => each.photos));
    }
  };

  /**
   * Opens a card into the item's details.
   * @param row The card tapped.
   */
  const openRow = ({ item }: InventoryRow) => openForm(item, true);

  /**
   * Opens a new item's form filled in as a copy of an item, in place of its details.
   * @param item The item to copy.
   * @param withPhotos Whether each brand of the copy takes copies of its brand's photos.
   */
  const duplicate = (item: Item, withPhotos: boolean) =>
    openForm(undefined, false, duplicateForm(item), withPhotos ? item.brands.map((brand) => copiedPhotos(brand.photos, apiUrl())) : undefined);

  /** Sends an item request for the tutorial, then loads the list and the lists again. */
  const send = async (url: string, method: string, body?: unknown) => {
    setSentWith(items);
    const json = body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
    await apiFetch(url, { method, ...json }).catch(() => null);
    reload();
  };

  /**
   * Deletes a tour's test items, such as one left from a run that didn't end, and loads the list again.
   * @param query What the search finds them by; the Inventory tour's test item by default.
   * @param isTest Tells a test item among the items found.
   */
  const deleteTestItem = async (query: string = TUTORIAL_CODE, isTest: (item: Item) => boolean = isTestItem) => {
    const found = await apiFetch(`${apiUrl()}/items?${new URLSearchParams({ q: query })}`)
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null);
    for (const item of (found?.items ?? []) as Item[]) {
      if (isTest(item)) {
        await apiFetch(`${apiUrl()}/items/${item.id}`, { method: 'DELETE' }).catch(() => null);
      }
    }
    reload();
  };

  /**
   * Deletes the test item left from a run that didn't end and, for a part of the tour that needs one, makes it again.
   * @param needed Whether the part needs the test item, as a part after the first does.
   */
  const readyTestItem = async (needed: boolean) => {
    await deleteTestItem();
    if (needed) {
      const body = JSON.stringify(itemFormBody(TUTORIAL_ITEM, itemFormOptions(items, lists).colors));
      await apiFetch(`${apiUrl()}/items`, { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => null);
      reload();
    }
  };

  /** Closes what is open and turns off the search, filters and sort, as the tutorial starts and ends. */
  const clearForTutorial = () => {
    setForm((current) => ({ ...current, open: false }));
    setRemoving(undefined);
    setFiltering(false);
    narrow(() => {
      setSearch('');
      setFilters(EMPTY_ITEM_FILTERS);
      setStatus(null);
      setSort(null);
    });
  };

  // The header's "⋯" opens the other actions; it goes with the tab.
  useEffect(() => {
    handMore(() => setMoreOpen(true));
    return () => handMore(null);
  }, [handMore]);

  // Run the tour by itself the first time, from its first part on, once the items are in and the server answered, and a
  // tutorial of its when one is asked for, while the server can be reached.
  const reachable = !copy.offline && !copy.syncing;
  // The Catalog's tour is the Catalog tab's.
  const asked = tutorial.asked?.id === CATALOG_TREE_TUTORIAL ? null : tutorial.asked;
  if (!tour && !photosTour && !importTour && !listsTour && reachable && ((tutorial.seen === false && state.status === 'ready') || asked)) {
    if (asked?.id === PHOTOS_TUTORIAL) {
      setPhotosTour(true);
    } else if (asked?.id === LISTS_TUTORIAL) {
      setListsTour(true);
      setManaging(false);
    } else if (asked?.id === IMPORT_TUTORIAL) {
      setImportTour(true);
      setTemplateTaken(false);
      setImporter((current) => ({ ...current, open: false }));
    } else {
      setTour(asked ? inventoryTutorialParts(asked.id, asked.onward) : inventoryTutorialParts('inventory-add', true));
    }
    clearForTutorial();
  }

  // Once it runs, the tour counts as seen, and starts without a test item left from a run that didn't end; a part after
  // the first, which starts where the one before leaves the test item, makes it.
  const tutorialStarted = useEffectEvent(() => {
    tutorial.setSeen();
    tutorial.started();
    readyTestItem(tour![0] > 1);
  });
  useEffect(() => {
    if (tour) {
      tutorialStarted();
    }
  }, [tour]);

  // The photos tour starts on the test item, made anew.
  const photosStarted = useEffectEvent(() => {
    tutorial.started();
    readyTestItem(true);
  });
  useEffect(() => {
    if (photosTour) {
      photosStarted();
    }
  }, [photosTour]);

  /** Deletes the lists tour's test categories that are in the lists, then syncs the copy. */
  const deleteTestCategories = async () => {
    const names: string[] = Object.values(LISTS_TUTORIAL_NAMES);
    for (const entry of lists.categories.filter((each) => names.includes(each.name))) {
      await removeEntry('categories', entry.id);
    }
    reload();
  };

  // The lists tour starts on its two test categories, made anew on the server, as renaming and joining need it.
  const listsStarted = useEffectEvent(async () => {
    tutorial.started();
    await deleteTestCategories();
    await createListEntry(apiUrl(), 'categories', LISTS_TUTORIAL_NAMES.first);
    await createListEntry(apiUrl(), 'categories', LISTS_TUTORIAL_NAMES.second);
    reload();
  });
  useEffect(() => {
    if (listsTour) {
      listsStarted();
    }
  }, [listsTour]);

  // The import tour starts without the test items of a run that didn't end.
  const importStarted = useEffectEvent(() => {
    tutorial.started();
    deleteTestItem(IMPORT_TUTORIAL_SEARCH, isImportTestItem);
  });
  useEffect(() => {
    if (importTour) {
      importStarted();
    }
  }, [importTour]);

  // The photos of the form's first brand, as it holds them: as last reported, or as it opened.
  const formPhotos = typed?.photos[0] ?? form.photos?.[0] ?? heldPhotos(form.item?.brands[0]?.photos ?? []);
  const testItem = items.find(isTestItem);
  /** Opens the edit of the test item with its first brand's photos given. */
  const editPhotos = (photos: UploadPhoto[]) => {
    if (testItem) {
      openForm(testItem, false, typed?.values, [photos]);
    }
  };

  // Asked for while the server can't be reached, the tour says it needs it.
  const askRefused = useEffectEvent(() => {
    tutorial.started();
    toast.error(INVENTORY_NEEDS_SERVER[locale].tutorial);
  });
  useEffect(() => {
    if (asked && copy.offline) {
      askRefused();
    }
  }, [asked, copy.offline]);

  // The server's refusals of changes queued are said in toasts.
  useEffect(() => onRefused((notices) => notices.forEach((notice) => toast.error(notice))), [toast]);

  // Another tab's link: the filters it sets, with the search and the stock status off, or an item's details once the
  // items are in; then it is let go.
  const { link, taken } = useInventoryLink();
  const [takenLink, setTakenLink] = useState<InventoryLink | null>(null);
  if (link && link !== takenLink && ('filters' in link || state.status === 'ready')) {
    setTakenLink(link);
    if ('filters' in link) {
      narrow(() => {
        setSearch('');
        setStatus(null);
        setFilters(link.filters);
      });
    } else {
      const item = items.find((each) => each.id === link.itemId);
      if (item) {
        openForm(item, true);
      }
    }
  }
  useEffect(() => {
    if (takenLink) {
      taken();
    }
  }, [takenLink, taken]);

  return (
    <View style={styles.panel} testID={ids.panel}>
      <FieldScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={styles.tab}
        onScroll={scrolled}
        onContentSizeChange={sectionsDrawn}
        refreshControl={
          <RefreshControl
            refreshing={copy.syncing && copy.items !== null && (!stepping || pulled)}
            onRefresh={() => {
              setPulled(true);
              release();
              copy.sync().finally(() => setPulled(false));
            }}
          />
        }
        testID={ids.tab}
      >
        <View ref={tourTarget('search')} collapsable={false}>
          <SearchField
            label={texts.search}
            value={search}
            onValueChange={(value) => narrow(() => setSearch(value))}
          />
        </View>
        <Segmented
          label={texts.sections.view}
          options={[
            { value: 'list', label: texts.sections.list },
            { value: 'sections', label: texts.sections.sections },
          ]}
          // What shows: the list while a tour runs, whatever the phone keeps.
          value={bySection ? 'sections' : 'list'}
          onValueChange={(value) => narrow(() => setView(value as InventoryView))}
          fill
        />
        <View style={styles.filters} testID={ids.filters}>
          <View ref={tourTarget('filters')} collapsable={false}>
            <ToolButton
              icon={filterIcon}
              label={filterCount ? COMPONENT_TEXTS[locale].filterMenu.active(filterCount) : COMPONENT_TEXTS[locale].filterMenu.title}
              active={filterCount > 0}
              expanded={filtering}
              onPress={() => setFiltering(true)}
            />
          </View>
          <ToolButton
            icon={sortIcon}
            label={sort ? texts.sort(sortLabel ?? '') : COMPONENT_TEXTS[locale].filterSheet.sort}
            active={sort !== null}
            expanded={sorting}
            onPress={() => setSorting(true)}
          />
          <FilterChipGroup
            tour="status"
            label={texts.status}
            options={statusOptions(items, status, locale)}
            value={status}
            onValueChange={(value) => narrow(() => setStatus(value as ItemStatus | null))}
          />
          <ClearFilters
            active={filterCount > 0 || status !== null}
            onClear={() =>
              narrow(() => {
                setFilters(EMPTY_ITEM_FILTERS);
                setStatus(null);
              })
            }
          />
        </View>
        {((copy.offline && copy.syncedAt) || waits || copy.conflicts.length > 0) && (
          <View ref={tourTarget('sync')} collapsable={false} accessibilityLiveRegion="polite" style={styles.copy} testID={ids.copy}>
            <Text size="sm">
              {[
                copy.blocked ? network.missing : copy.offline && copy.syncedAt && copyNotice(copy.syncedAt, locale),
                waits && waitingNotice(copy.waiting, locale),
                copy.conflicts.length > 0 && conflictsNotice(copy.conflicts.length, locale),
              ]
                .filter(Boolean)
                .join(' ')}
            </Text>
            {copy.blocked && (
              <Button variant="secondary" size="sm" align="start" onPress={copy.allowNetwork}>
                {network.allow}
              </Button>
            )}
            {copy.conflicts.length > 0 && (
              <Button variant="secondary" size="sm" align="start" onPress={() => setSettling(true)}>
                {PHONE_TEXTS[locale].inventory.settleConflicts}
              </Button>
            )}
          </View>
        )}
        <View ref={tourTarget('items')} collapsable={false} style={[styles.list, centered && styles.listCentered]} testID={ids.list}>
          {failed && (
            <ErrorState
              title={texts.error.title}
              message={copy.blocked ? network.missing : texts.error.message}
              action={copy.blocked ? { label: network.allow, onPress: copy.allowNetwork } : { label: common.retry, onPress: reload }}
            />
          )}
          {!failed && (listed.status === 'loading' || view === null) && <LoadingRows />}
          {!failed && bySection && state.status === 'ready' && (
            <SectionView
              sections={sections}
              openKey={sectionKey}
              onOpenKeyChange={openSection}
              limit={pages * SCROLL_PAGE_SIZE}
              onOpen={({ item, brand }) => openForm(item, true, undefined, undefined, brand.id)}
              onStep={stepRow}
              searching={search.trim() !== ''}
              empty={
                items.length > 0 ? (
                  <EmptyState title={texts.empty.notFound.title} message={texts.sections.notFound} action={{ label: texts.empty.clear, onPress: clearAll }} />
                ) : (
                  <EmptyState title={texts.empty.none.title} message={texts.empty.none.message} action={{ label: texts.newItem, onPress: () => openForm() }} />
                )
              }
            />
          )}
          {!failed && view !== null && !bySection && state.status === 'ready' && listed.status === 'ready' && (
            <>
              <NumericReadout tone="muted">{resultSummary(listed.status === 'ready' ? listed.total : 0, items, locale)}</NumericReadout>
              <DataTable
                label={texts.items}
                columns={[
                  photoColumn((item, brand) => {
                    keepFullPhotos(brand.photos);
                    setViewer({ item, brand, photos: heldPhotos(brand.photos) });
                  }, locale),
                  nameColumn(locale),
                  quantityColumn(stepListed, locale),
                ]}
                rows={rows}
                rowKey={(row) => row.item.id}
                rowStatus={({ item }) => stockTint(item, locale)}
                onRowOpen={openRow}
                sort={sort}
                onSortChange={(next) => narrow(() => setSort(next))}
                unsortedLabel={FILTER_LABELS[locale].unsorted}
                sortSelect={false}
                empty={
                  narrowed ? (
                    <EmptyState
                      title={texts.empty.notFound.title}
                      message={texts.empty.notFound.message}
                      action={{ label: texts.empty.clear, onPress: clearAll }}
                    />
                  ) : (
                    <EmptyState
                      title={texts.empty.none.title}
                      message={texts.empty.none.message}
                      action={{ label: texts.newItem, onPress: () => openForm() }}
                    />
                  )
                }
              />
            </>
          )}
          {!failed && view !== null && !bySection && listed.status === 'ready' && shown.length > 0 && (
            <ListEnd done={shown.length >= listed.total} loading={listed.more} />
          )}
        </View>
      </FieldScrollView>
      {!failed && openedSection && (
        <View style={styles.print} testID={ids.print}>
          <Button variant="secondary" size="sm" align="stretch" icon={printerIcon} onPress={() => openPrinter(new Set([openedSection.key]))}>
            {texts.sections.cards.printOne}
          </Button>
        </View>
      )}
      <View ref={tourTarget('new-item')} collapsable={false} style={styles.fab} testID={ids.fab}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={texts.newItem}
          onPress={() => openForm()}
          style={({ pressed }) => [styles.fabButton, pressed && styles.fabButtonPressed]}
          testID={ids.fabButton}
        >
          <Icon icon={plusIcon} size={ICON_SIZES.fab} color={colors.onAccent} />
        </Pressable>
      </View>
      <FilterSheet
        open={filtering}
        onClose={() => setFiltering(false)}
        rows={(draft) => itemFilterRows(items, draft, locale)}
        values={filters}
        sort={sort}
        sortOptions={ITEM_SORT_OPTIONS[locale]}
        count={(draft) => matchingCount(items, draft, status, search)}
        onApply={(values, next) => {
          setFiltering(false);
          narrow(() => {
            setFilters(values);
            setSort(next);
          });
        }}
        applyRef={tourTarget('filter-panel')}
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
          { icon: listIcon, label: texts.lists.title, onSelect: () => setManaging(true), tour: 'lists-action' },
          { icon: importIcon, label: texts.importItems, onSelect: () => setImporter((current) => ({ open: true, session: current.session + 1 })), tour: 'import-action' },
          { icon: exportIcon, label: texts.exportItems, onSelect: () => setExporter((current) => ({ open: true, session: current.session + 1 })) },
          { icon: printerIcon, label: texts.sections.cards.print, onSelect: () => openPrinter(shownSections) },
          { icon: playIcon, label: texts.tutorial, onSelect: () => tutorial.start('inventory-add', true) },
        ]}
      />
      <ItemFormDialog
        key={`form-${form.session}`}
        open={form.open}
        item={form.item}
        details={form.details}
        scrollToBrand={form.brand}
        items={items}
        lists={lists}
        catalog={catalog}
        onCreateEntry={createEntry}
        initialForm={form.initial}
        initialPhotos={form.photos}
        onDuplicate={duplicate}
        onFormChange={followForm}
        onConfirmed={(item) => {
          setForm((current) => ({ ...current, item }));
          reload();
        }}
        onRemovingChange={setRemovingShown}
        onClose={() => setForm((current) => ({ ...current, open: false }))}
        onSaved={() => {
          setForm((current) => ({ ...current, open: false }));
          setSentWith(items);
          reload();
        }}
        onDeleted={() => {
          setForm((current) => ({ ...current, open: false }));
          setSentWith(items);
          reload();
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
          setImporter((current) => ({ ...current, open: false }));
          // The import tour waits for the items imported, as for a save.
          setSentWith(items);
          reload();
        }}
        offline={copy.offline}
      />
      <ManageListsDialog
        open={managing}
        offline={copy.offline}
        lists={lists}
        items={items}
        onRename={renameEntry}
        onMerge={mergeEntry}
        onRemove={removeEntry}
        onChanged={(change) => {
          reload();
          if (change) {
            setFilters((held) => followEntryChange(held, change));
          }
        }}
        onShowItems={(entryFilters) => {
          setManaging(false);
          narrow(() => {
            setSearch('');
            setStatus(null);
            setFilters(entryFilters);
          });
        }}
        onClose={() => setManaging(false)}
        onAskChange={setListsAsk}
      />
      <InventoryTutorial
        open={tour !== null}
        parts={tour ?? []}
        onClose={() => {
          setTour(null);
          clearForTutorial();
          deleteTestItem();
        }}
        screen={{
          form: form.open
            ? {
                item: form.item,
                viewing: typed?.viewing ?? Boolean(form.details),
                values: typed?.values ?? form.initial ?? EMPTY_ITEM_FORM,
              }
            : null,
          items,
          search,
          filters,
          filtersOpen: filtering,
          removing: removing ?? (form.open && removingShown ? form.item : undefined),
          busy: sentWith === items,
          phone: true,
          openForm,
          setSearch: (value) => narrow(() => setSearch(value)),
          applyFilters: (values) => {
            setFiltering(false);
            narrow(() => setFilters(values));
          },
          saveItem: (item, values) => {
            setForm((current) => ({ ...current, open: false }));
            const body = itemFormBody(values, itemFormOptions(items, lists).colors);
            send(item ? `${apiUrl()}/items/${item.id}` : `${apiUrl()}/items`, item ? 'PATCH' : 'POST', body);
          },
          // The details close first: a confirmation opened here would sit under their Modal.
          askDelete: (item) => {
            setForm((current) => ({ ...current, open: false }));
            setRemoving(item);
          },
          deleteItem: (item) => {
            setRemoving(undefined);
            setForm((current) => ({ ...current, open: false }));
            send(`${apiUrl()}/items/${item.id}`, 'DELETE');
          },
        }}
      />
      <ListsTutorial
        open={listsTour}
        onClose={() => {
          setListsTour(false);
          setManaging(false);
          clearForTutorial();
          deleteTestCategories();
        }}
        screen={{
          managing,
          categories: lists.categories.map((entry) => entry.name),
          merging: managing && listsAsk.merging,
          removing: managing ? listsAsk.removing : null,
          busy: false,
          phone: true,
          openLists: () => setManaging(true),
          // Each change goes to the server, then the copy syncs, so the lists follow.
          rename: (from, to) => {
            const entry = lists.categories.find((each) => each.name === from);
            if (entry) {
              renameEntry('categories', entry.id, to).then(reload);
            }
          },
          merge: (from, into) => {
            const [entry, other] = [from, into].map((name) => lists.categories.find((each) => each.name === name));
            if (entry && other) {
              mergeEntry('categories', entry.id, other.id).then(reload);
            }
          },
          remove: (name) => {
            const entry = lists.categories.find((each) => each.name === name);
            if (entry) {
              removeEntry('categories', entry.id).then(reload);
            }
          },
        }}
      />
      <ImportTutorial
        open={importTour}
        onClose={() => {
          setImportTour(false);
          setImporter((current) => ({ ...current, open: false }));
          clearForTutorial();
          deleteTestItem(IMPORT_TUTORIAL_SEARCH, isImportTestItem);
        }}
        screen={{
          importer: importer.open
            ? { codes: importRows.map((row) => row.item.brands[0].code), errors: importRows.filter((row) => row.errors.length > 0).length }
            : null,
          templateTaken,
          items,
          busy: sentWith === items,
          phone: true,
          openImporter: () => setImporter((current) => ({ open: true, session: current.session + 1 })),
          takeTemplate: () => {
            shareTemplate();
            setTemplateTaken(true);
          },
          chooseSample: () =>
            setImporter((current) => ({ open: true, session: current.session + 1, file: { name: IMPORT_TUTORIAL_FILE, text: IMPORT_TUTORIAL_CSV } })),
          // Sent and said as Importar does.
          importSample: () => {
            const read = readItemsCsv(IMPORT_TUTORIAL_CSV, lists, locale);
            setImporter((current) => ({ ...current, open: false }));
            setSentWith(items);
            importItems(apiUrl(), 'rows' in read ? read.rows : []).then((result) => {
              if (result) {
                toast.success(importedSummary(result, locale));
              }
              reload();
            });
          },
        }}
      />
      <PhotosTutorial
        open={photosTour}
        onClose={() => {
          setPhotosTour(false);
          clearForTutorial();
          deleteTestItem();
        }}
        screen={{
          form: form.open ? { item: form.item, viewing: typed?.viewing ?? Boolean(form.details), photos: formPhotos.length } : null,
          items,
          busy: sentWith === items,
          phone: true,
          openForm: (item, details) => openForm(item, details),
          addSamplePhotos: () => editPhotos([...formPhotos, ...samplePhotos()].slice(0, ITEM_PHOTO_LIMIT)),
          removeFirstPhoto: () => editPhotos(formPhotos.slice(1)),
          // Queued as the form's save queues them, then the list loads again.
          savePhotos: () => {
            if (!testItem) {
              return;
            }
            setForm((current) => ({ ...current, open: false }));
            setSentWith(items);
            photosOperation({ itemId: testItem.id, brandId: testItem.brands[0].id, label: testItem.name }, testItem.brands[0].photos, formPhotos)
              .then((change) => change && enqueue([change]))
              .then(reload, () => {});
          },
        }}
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
        onPick={pickPhotos}
      />
      <ExportItemsDialog
        key={`export-${exporter.session}`}
        open={exporter.open}
        query={itemListQuery(filters, status, { search, sort })}
        count={listed.status === 'ready' ? listed.total : 0}
        narrowed={narrowed}
        stock={items}
        initial={shownSections}
        offline={copy.offline}
        onClose={() => setExporter((current) => ({ ...current, open: false }))}
      />
      <PrintCardsDialog
        key={`print-${printer.session}`}
        open={printer.open}
        stock={items}
        initial={printer.chosen}
        onClose={() => setPrinter((current) => ({ ...current, open: false }))}
      />
      <ConflictsDialog open={settling} conflicts={copy.conflicts} onSettle={copy.settle} onClose={() => setSettling(false)} />
      <DeleteItemDialog
        open={removing !== undefined}
        item={removing}
        onClose={() => setRemoving(undefined)}
        onDeleted={() => {
          setRemoving(undefined);
          setSentWith(items);
          reload();
        }}
      />
    </View>
  );
}

/**
 * The end of the list as it loads more: skeleton cards while the next items come, or "Fim da lista" once every item is
 * in.
 */
function ListEnd({ done, loading }: { done: boolean; loading: boolean }) {
  const { styles, ids } = useStyles();
  const texts = useMessages(INVENTORY_SCREEN_TEXTS);
  if (done) {
    return (
      <RNText style={styles.end} testID={ids.end}>
        {texts.end}
      </RNText>
    );
  }
  return loading ? <LoadingRows /> : null;
}

function LoadingRows() {
  const { styles, ids } = useStyles();
  const texts = useMessages(INVENTORY_SCREEN_TEXTS);
  return (
    <View accessibilityState={{ busy: true }} style={styles.loading} testID={ids.loading}>
      <Spinner size="sm" label={texts.loading} />
      {[0, 1, 2, 3, 4].map((row) => (
        <View key={row} style={styles.loadingRow} testID={ids.loadingRow}>
          <Skeleton shape="block" width={LOADING_THUMB} height={LOADING_THUMB} />
          <View style={styles.loadingLines} testID={ids.loadingLines}>
            {LOADING_LINES.map((width) => (
              <Skeleton key={width} width={width} />
            ))}
          </View>
          <Skeleton width={LOADING_QUANTITY} />
        </View>
      ))}
    </View>
  );
}

/** An item's name on its card, with its code, its details and what of it is still to check, in the language chosen. */
function ItemTitle({ item }: { item: Item }) {
  const { locale } = useLocale();
  return <CardTitle name={item.name} code={itemCardCode(item, locale)} details={itemCardDetails(item, locale)} check={titleCheck(itemChecks(item), 'name', locale)} />;
}
