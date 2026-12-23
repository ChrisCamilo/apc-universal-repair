/**
 * @format
 */

import React, { type ComponentProps } from 'react';
import { AppState, Image, Modal, NativeModules, PermissionsAndroid, Platform, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import {
  matchesSearch,
  sortableOf,
  sortItems,
  stockStatus,
  type Item,
  type ItemSortKey,
} from '@apc/domain/items';
import { ITEM_LIST_PATHS, type ItemListKind } from '@apc/domain/lists';
import { MOBILE_DESIGN_HEIGHT, MOBILE_DESIGN_WIDTH } from '@apc/ui-spec/screens';
import { itemListsOf } from '@apc/domain/test-lists';
import { THEME_STORAGE_KEYS, themes } from '@apc/tokens/theme';
import { AUTO_SYNC_MS, InventoryTab } from './InventoryTab';
import { TutorialsContext, useTutorialsChoice } from '../dashboard/tutorialsContext';
import { MoreActionsContext } from '../dashboard/moreActionsContext';
import { themeStorage, ThemeProvider } from '../../app/theme';
import { ToastProvider } from '../../components/Toast';
import { InventoryCopyProvider } from '../sync/useInventoryCopy';
import { testItem, type FlatItem } from '@apc/domain/test-items';
import { syncAnswer } from '@apc/domain/test-sync';
import { LocaleContext } from '../../app/locale';
import type { Locale } from '@apc/domain/locale';

// A photo the API saved, as items carry it.
const COVER = { id: '00000000-0000-4000-8000-0000000000aa', url: '/photos/aa.jpg', thumbUrl: '/photos/aa-thumb.webp' };
const ITEMS: Item[] = [
  item(1, { code: 'W 712/95', name: 'Filtro de óleo', quantity: 8, minQuantity: 2, photos: [COVER] }),
  item(2, { code: 'BP-1020', name: 'Pastilha de freio', category: 'Freios', partBrand: 'Cobreq', position: 'D', quantity: 2, minQuantity: 3, unitPriceCents: 123456, material: 'Cerâmica', location: 'B-10' }),
  item(3, { code: 'BA-77', name: "Bomba d'água", quantity: 0, minQuantity: 1 }),
];
// Trees the test rendered, unmounted after it so a toast's hide timer doesn't outlive the test.
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
// A phone's screen with no notch, so the toasts have their insets.
const SAFE_AREA = { frame: { x: 0, y: 0, width: MOBILE_DESIGN_WIDTH, height: MOBILE_DESIGN_HEIGHT }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

/**
 * Fills in an item with the fields the list doesn't look at.
 * @param n Number of the item, which sets its id, and its date: an hour before the item numbered before it, so the
 * stocks, listed in their numbers' order, are newest first, as the list shows them.
 * @param fields The fields that matter for the test.
 * @returns A complete item.
 */
function item(n: number, fields: FlatItem & Required<Pick<FlatItem, 'code' | 'name'>>): Item {
  const date = new Date(Date.UTC(2026, 9, 3, 12) - n * 3_600_000).toISOString();
  return testItem({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    category: 'Motor',
    partBrand: 'Mann',
    vehicleBrand: 'Volkswagen',
    vehicleModel: null,
    position: 'N/A',
    side: 'N/A',
    color: 'N/A',
    location: null,
    quantity: 1,
    minQuantity: 0,
    unitPriceCents: 3990,
    photos: [],
    createdAt: date,
    updatedAt: date,
    ...fields,
  });
}

/**
 * Answers every items request from a list of items, as the API would: narrowed by the search, the categories and the
 * stock status, sorted by a column when asked, one page at a time when a page size is asked, with how many match in all; and the item lists, with
 * what the items use at first; and a phone's operations as applied, a delete taking its item out of the stock and a
 * stock move adding to its brand. Requests a test answers itself,
 * with mockResolvedValueOnce, come first.
 * @param stock The items in stock, newest first; read on every request.
 */
function answerItems(stock: Item[]) {
  const lists = itemListsOf(stock);
  (fetch as jest.Mock).mockImplementation(async (url: string, init?: RequestInit) => {
    const { pathname, searchParams: query } = new URL(url);
    if (pathname === '/sync/changes') {
      return syncAnswer(query, stock);
    }
    if (pathname === '/sync/operations') {
      const { operations } = JSON.parse(String(init?.body)) as { operations: { id: string; type: string; itemId: string; brandId: string; delta: number }[] };
      for (const operation of operations.filter((each) => each.type === 'deleteItem')) {
        stock.splice(0, stock.length, ...stock.filter((held) => held.id !== operation.itemId));
      }
      for (const { itemId, brandId, delta } of operations.filter((each) => each.type === 'moveStock')) {
        const at = stock.findIndex((held) => held.id === itemId);
        const brands = stock[at].brands.map((brand) => (brand.id === brandId ? { ...brand, quantity: brand.quantity + delta } : brand));
        stock[at] = { ...stock[at], brands, quantity: brands.reduce((sum, brand) => sum + brand.quantity, 0) };
      }
      const results = operations.map((operation) => ({ id: operation.id, status: 'applied', statusCode: 200 }));
      return { ok: true, status: 200, json: () => Promise.resolve({ results }) };
    }
    const list = (Object.keys(ITEM_LIST_PATHS) as ItemListKind[]).find((kind) => pathname === ITEM_LIST_PATHS[kind]);
    if (list) {
      return { ok: true, json: () => Promise.resolve(lists[list]) };
    }
    const categories = query.getAll('category');
    const status = query.get('status');
    const matching = stock.filter(
      (it) =>
        matchesSearch(it, query.get('q') ?? '') &&
        (categories.length === 0 || categories.includes(it.category)) &&
        (!status || stockStatus(it.quantity, it.minQuantity) === status),
    );
    const sort = query.get('sort') as ItemSortKey | null;
    const sorted = sort
      ? sortItems(
          matching.map((it) => ({ ...sortableOf(it), it })),
          { key: sort, dir: query.get('order') === 'desc' ? 'desc' : 'asc' },
        ).map((row) => row.it)
      : matching;
    const size = Number(query.get('pageSize')) || matching.length;
    const first = (Number(query.get('page') || 1) - 1) * size;
    return { ok: true, json: () => Promise.resolve({ items: sorted.slice(first, first + size), total: matching.length }) };
  });
}

/**
 * Answers the items requests from a list of items and renders the Inventory tab once they load.
 * @param stock The items in stock; the test items by default.
 * @param locale The language.
 * @param onMore Takes what the header's "⋯" opens, as the tab hands it.
 * @returns The rendered tree.
 */
async function mount(stock: Item[] = ITEMS, locale: Locale = 'pt-BR', onMore: ComponentProps<typeof MoreActionsContext.Provider>['value'] = () => {}) {
  answerItems(stock);
  await themeStorage.setMany({ [THEME_STORAGE_KEYS.style]: 'eighties', [THEME_STORAGE_KEYS.mode]: 'night' });
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <ThemeProvider>
          <Preferences>
            <LocaleContext.Provider value={{ locale, setLocale: () => {} }}>
              <ToastProvider>
                <MoreActionsContext.Provider value={onMore}>
                  <InventoryCopyProvider><InventoryTab /></InventoryCopyProvider>
                </MoreActionsContext.Provider>
              </ToastProvider>
            </LocaleContext.Provider>
          </Preferences>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  mounted.push(tree!);
  return tree!;
}

/**
 * Lists the texts on screen, joined, to check what shows.
 * @param tree Rendered tree.
 * @returns Every Text's content, one per entry.
 */
function texts(tree: ReactTestRenderer.ReactTestRenderer): string[] {
  return tree.root.findAll((n) => n.type === Text && typeof n.props.children !== 'object').map((n) => String(n.props.children));
}

afterEach(async () => {
  await ReactTestRenderer.act(async () => mounted.splice(0).forEach((tree) => tree.unmount()));
});

beforeEach(async () => {
  await themeStorage.clear();
  // The Inventory tutorial counts as seen, so it doesn't start by itself over what the test looks at.
});

// Loads the items from the API and checks every card shows its name, its code with its part brand and where it fits
// with its material and price, the counter of the total and the stock alerts, and the stock status chips with their counts. The
// low and out-of-stock cards are tinted, and each card's quantity has its status under it, in its tone: "un.",
// "Baixo", "Esgotado".
test('Mobile: the inventory lists every item with its stock alerts', async () => {
  const tree = await mount();
  expect((fetch as jest.Mock).mock.calls.some(([url]) => /\/sync\/changes$/.test(url))).toBe(true);
  const shown = texts(tree);
  expect(shown).toContain('3 de 3 itens · 1 baixo · 1 esgotado');
  expect(shown).toEqual(expect.arrayContaining(['Pastilha de freio', 'BP-1020 · Cobreq', 'Baixo · 1', 'Esgotado · 1']));
  // The material takes the location's place on the card.
  expect(shown.some((t) => t.replace(/\s/g, ' ') === 'Volkswagen · Cerâmica · R$ 1.234,56')).toBe(true);
  expect(shown.some((t) => t.includes('B-10'))).toBe(false);

  const cards = tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string');
  const { colors } = themes.eighties.night;
  expect(cards).toHaveLength(3);
  expect(StyleSheet.flatten(cards[1].props.style).borderLeftColor).toBe(colors.warn);
  expect(StyleSheet.flatten(cards[2].props.style).borderLeftColor).toBe(colors.danger);
  const tag = (card: ReactTestRenderer.ReactTestInstance) => {
    const node = card.find((n) => n.props.testID === 'inventory.inventory-tab.quantity.tag' && typeof n.type === 'string');
    return [node.props.children, StyleSheet.flatten(node.props.style).color];
  };
  expect(cards.map(tag)).toEqual([
    ['un.', colors.textMuted],
    ['Baixo', colors.warn],
    ['Esgotado', colors.danger],
  ]);
  const value = cards[2].find((n) => n.props.testID === 'inventory.inventory-tab.quantity.value' && typeof n.type === 'string');
  expect(StyleSheet.flatten(value.props.style)).toMatchObject({ fontSize: 20, color: colors.danger });
});

// Searches by part code without separators and by name without accents, and for something that isn't there,
// checking the cards and the counter follow.
test('Mobile: the search finds items by name or part code', async () => {
  const tree = await mount();
  const search = () => tree.root.findByType(TextInput);
  const cards = () => tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string');

  await ReactTestRenderer.act(async () => search().props.onChangeText('w712'));
  expect(cards()).toHaveLength(1);
  expect(texts(tree)).toContain('1 de 3 itens · 1 baixo · 1 esgotado');

  await ReactTestRenderer.act(async () => search().props.onChangeText('AGUA'));
  expect(texts(tree)).toContain("Bomba d'água");

  await ReactTestRenderer.act(async () => search().props.onChangeText('parafuso'));
  expect(texts(tree)).toContain('Nenhum item encontrado');
});

// Presses "Novo item" and checks the empty form opens, then closes it, opens a card's details, which the card has no
// pencil for, and presses Editar there, and checks the form opens on that item; saving it with a quantity changed sends
// the edit queued, then brings the phone's copy up to date, from a full copy when the server answers its cursor with 410.
test('Mobile: "Novo item" and the details\' Editar open the item form, and a save reloads the list', async () => {
  const tree = await mount();
  const card = (name: string) =>
    tree.root.findAll(
      (n) =>
        typeof n.type !== 'string' &&
        n.props.testID === 'common.data-table.table.row' &&
        typeof n.props.onPress === 'function' &&
        n.findAll((c) => c.type === Text && c.props.children === name).length > 0,
    )[0];
  const dialog = () => tree.root.findAllByType(Modal).find((modal) => modal.props.visible);
  const pressable = (name: string) =>
    tree.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
    )[0];
  expect(dialog()).toBeUndefined();
  await ReactTestRenderer.act(async () => pressable('Novo item').props.onPress());
  expect(texts(tree)).toContain('Novo item');
  expect(dialog()!.findAll((n) => n.type === TextInput && n.props.accessibilityLabel === 'Código da peça')[0].props.value).toBe('');
  await ReactTestRenderer.act(async () => dialog()!.props.onRequestClose());

  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Editar Filtro de óleo')).toHaveLength(0);
  await ReactTestRenderer.act(async () => card('Filtro de óleo').props.onPress());
  await ReactTestRenderer.act(async () => pressable('Editar').props.onPress());
  expect(texts(tree)).toContain('Salvar alterações');
  expect(dialog()!.findAll((n) => n.type === TextInput && n.props.accessibilityLabel === 'Código da peça')[0].props.value).toBe('W 712/95');
  const quantity = dialog()!.findAll((n) => n.type === TextInput && n.props.accessibilityLabel === 'Quantidade')[0];
  await ReactTestRenderer.act(async () => quantity.props.onChangeText('7'));
  (fetch as jest.Mock).mockClear();
  await ReactTestRenderer.act(async () => pressable('Salvar alterações').props.onPress());
  expect((fetch as jest.Mock).mock.calls.map(([url]) => url.replace(/^https?:\/\/[^/]+/, ''))).toEqual([
    '/sync/operations',
    '/sync/changes?since=test-database.1',
    '/sync/changes',
  ]);
  expect(dialog()).toBeUndefined();
});

// Opens a card's details, which the card has no trash for, and presses Excluir there, and checks the confirmation names
// the item and its code, then confirms and checks the item's delete is sent by its id, the list loads again without it,
// and the confirmation and the details close.
test('Mobile: Excluir in the details asks to confirm, and a delete reloads the list', async () => {
  const stock = [...ITEMS];
  const tree = await mount(stock);
  const card = (name: string) =>
    tree.root.findAll(
      (n) =>
        typeof n.type !== 'string' &&
        n.props.testID === 'common.data-table.table.row' &&
        typeof n.props.onPress === 'function' &&
        n.findAll((c) => c.type === Text && c.props.children === name).length > 0,
    )[0];
  const dialog = () => tree.root.findAllByType(Modal).find((modal) => modal.props.visible);
  const pressable = (name: string) =>
    tree.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
    )[0];
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === "Excluir Bomba d'água")).toHaveLength(0);
  await ReactTestRenderer.act(async () => card("Bomba d'água").props.onPress());
  await ReactTestRenderer.act(async () => pressable('Excluir item').props.onPress());
  expect(texts(tree)).toContain('Excluir item?');
  expect(texts(tree)).toContain("Bomba d'água (BA-77) sai do estoque. Essa ação não pode ser desfeita.");
  (fetch as jest.Mock).mockClear();
  const confirm = dialog()!.findAll(
    (n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'Excluir').length > 0,
  )[0];
  await ReactTestRenderer.act(async () => confirm.props.onPress());
  const [url, init] = (fetch as jest.Mock).mock.calls[0];
  expect(url).toMatch(/\/sync\/operations$/);
  expect(JSON.parse(init.body).operations).toEqual([
    { id: expect.any(String), type: 'deleteItem', itemId: ITEMS[2].id, seen: expect.objectContaining({ name: ITEMS[2].name }) },
  ]);
  expect(dialog()).toBeUndefined();
  expect(texts(tree)).toContain('2 de 2 itens · 1 baixo · 0 esgotados');
});

// Taps the card of an item of one brand and checks the item's details open read-only, with no choice to turn it off.
test('Mobile: a card of one brand opens the item details', async () => {
  const tree = await mount();
  const card = (code: string) =>
    tree.root.findAll(
      (n) =>
        typeof n.type !== 'string' &&
        n.props.testID === 'common.data-table.table.row' &&
        typeof n.props.onPress === 'function' &&
        n.findAll((c) => c.type === Text && c.props.children === code).length > 0,
    )[0];
  await ReactTestRenderer.act(async () => card('BP-1020 · Cobreq').props.onPress());
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Detalhes do item' && n.props.accessibilityViewIsModal)).not.toHaveLength(0);
  expect(texts(tree)).toContain('Pastilha de freio');
  expect(tree.root.findAll((n) => n.type === TextInput && n.props.accessibilityLabel === 'Código da peça')).toHaveLength(0);
  expect(card('BP-1020 · Cobreq').props.accessibilityState).toEqual({ expanded: undefined });
});

function Preferences({ children }: { children: React.ReactNode }) {
  return (
    <TutorialsContext.Provider value={useTutorialsChoice(true, () => {})}>{children}</TutorialsContext.Provider>
  );
}

// Checks a card's thumbnail shows the item's cover kept on the phone, downloaded from the API's thumbnail, and opens its
// photos large; removing the photo there sends the set left, empty, to the item's brand, and the phone's copy is
// brought up to date.
test('Mobile: the thumbnail opens the item photos, saved as they change', async () => {
  const tree = await mount();
  const thumbnail = tree.root.find(
    (n) => n.props.accessibilityLabel === 'Ver fotos de Filtro de óleo' && typeof n.props.onPress === 'function',
  );
  expect(NativeModules.PhotoCache.save).toHaveBeenCalledWith('thumb', COVER.id, expect.stringMatching(/\/photos\/aa-thumb\.webp$/));
  expect(thumbnail.findByType(Image).props.source.uri).toBe(`file:///photos/thumb/${COVER.id}`);
  await ReactTestRenderer.act(async () => thumbnail.props.onPress());
  const pressable = (name: string) =>
    tree.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
    );
  await ReactTestRenderer.act(async () => pressable('Remover esta foto')[0].props.onPress());
  (fetch as jest.Mock).mockClear();
  (fetch as jest.Mock).mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ ...ITEMS[0], brands: [{ ...ITEMS[0].brands[0], photos: [] }] }) });
  const remove = pressable('Remover').filter((n) => typeof n.type !== 'string');
  await ReactTestRenderer.act(async () => remove[remove.length - 1].props.onPress());
  const [photosUrl, photosInit] = (fetch as jest.Mock).mock.calls[0];
  expect(photosUrl).toMatch(new RegExp(`/items/${ITEMS[0].id}/brands/${ITEMS[0].brands[0].id}/photos$`));
  expect(photosInit.method).toBe('PUT');
  expect(photosInit.body.getParts()).toEqual([]);
  expect((fetch as jest.Mock).mock.calls[1][0]).toMatch(/\/sync\/changes\?since=/);
  expect(texts(tree)).toContain('Foto removida');
});

// Picks a category in the filter sheet and applies it, then turns on Esgotado, and checks the cards follow, answered
// from the phone's copy with no request, the round Filtros counting the filter in the accent; "Limpar filtros" brings
// every item back.
test('Mobile: the filters narrow the list from the copy', async () => {
  const tree = await mount();
  const pressable = (name: string) =>
    tree.root.find(
      (n) =>
        typeof n.type !== 'string' &&
        typeof n.props.onPress === 'function' &&
        n.props.accessibilityRole !== undefined &&
        (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
    );
  const cards = () => tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string');
  await ReactTestRenderer.act(async () => pressable('Filtros').props.onPress());
  await ReactTestRenderer.act(async () => pressable('Categoria, Todas').props.onPress());
  await ReactTestRenderer.act(async () => pressable('Freios').props.onPress());
  (fetch as jest.Mock).mockClear();
  await ReactTestRenderer.act(async () => pressable('Ver 1 item').props.onPress());
  expect(fetch).not.toHaveBeenCalled();
  expect(cards()).toHaveLength(1);
  expect(texts(tree)).toContain('1 de 3 itens · 1 baixo · 1 esgotado');
  const filters = tree.root.find((n) => n.props.accessibilityLabel === 'Filtros, 1 ativo' && typeof n.type === 'string');
  expect(StyleSheet.flatten(filters.props.style).borderColor).toBe(themes.eighties.night.colors.accent);
  expect(filters.findAll((n) => n.props.testID === 'common.tool-button.dot' && typeof n.type === 'string')).toHaveLength(1);

  await ReactTestRenderer.act(async () => pressable('Esgotado · 1').props.onPress());
  expect(fetch).not.toHaveBeenCalled();
  expect(texts(tree)).toContain('Nenhum item encontrado');

  // The link in the filter bar, ahead of the empty state's own "Limpar filtros".
  const clear = tree.root.findAll(
    (n) =>
      typeof n.type !== 'string' &&
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityRole !== undefined &&
      n.findAll((c) => c.type === Text && c.props.children === 'Limpar filtros').length > 0,
  )[0];
  await ReactTestRenderer.act(async () => clear.props.onPress());
  expect(cards()).toHaveLength(3);
  expect(tree.root.findAll((n) => n.props.children === 'Limpar filtros')).toHaveLength(0);
});

// Holds the items request and checks the skeleton cards show with a loading announcement, then fails it and checks
// the error state, whose "Tentar de novo" loads the list once the API answers.
test('Mobile: the inventory shows loading, then the error state with a retry', async () => {
  // Every items request waits until the test fails them all.
  const pending: (() => void)[] = [];
  const fail = () => pending.splice(0).forEach((reject) => reject());
  (fetch as jest.Mock).mockImplementation(() => new Promise((_resolve, reject) => pending.push(() => reject(new Error('offline')))));
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <ThemeProvider>
          <Preferences>
            <InventoryCopyProvider><InventoryTab /></InventoryCopyProvider>
          </Preferences>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  mounted.push(tree!);
  expect(tree!.root.findAll((n) => n.props.testID === 'inventory.inventory-tab.loading.row' && typeof n.type === 'string')).toHaveLength(5);
  expect(tree!.root.findAll((n) => n.props.accessibilityLabel === 'Carregando o estoque' && typeof n.type === 'string')).not.toHaveLength(0);

  await ReactTestRenderer.act(async () => fail());
  expect(texts(tree!)).toContain('Não foi possível carregar o estoque');
  answerItems(ITEMS);
  const retry = tree!.root.find(
    (n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'Tentar de novo').length > 0,
  );
  await ReactTestRenderer.act(async () => retry.props.onPress());
  expect(tree!.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string')).toHaveLength(3);
});

// Loads the copy, turns the server off and pulls the list down, and checks every item still shows, with its thumbnail
// from the phone, searchable, under a notice that says the list is the phone's copy and from when; with the server
// back, pulling again drops the notice.
test('Mobile: away from the server, the list shows the copy and says from when', async () => {
  const tree = await mount();
  const scroll = () => tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.scroll' && n.type === ScrollView);
  const cards = () => tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string');
  const notice = () => texts(tree).find((text) => text.startsWith('Sem conexão com o servidor.'));
  expect(notice()).toBeUndefined();

  (fetch as jest.Mock).mockImplementation(() => Promise.reject(new TypeError('Network request failed')));
  await ReactTestRenderer.act(async () => scroll().props.refreshControl.props.onRefresh());
  expect(cards()).toHaveLength(3);
  const thumbnail = tree.root.find((n) => n.props.accessibilityLabel === 'Ver fotos de Filtro de óleo' && typeof n.props.onPress === 'function');
  expect(thumbnail.findByType(Image).props.source.uri).toBe(`file:///photos/thumb/${COVER.id}`);
  expect(notice()).toMatch(/^Sem conexão com o servidor\. Mostrando a cópia de \d{2}\/\d{2} às \d{2}:\d{2}\.$/);
  await ReactTestRenderer.act(async () => tree.root.findByType(TextInput).props.onChangeText('w712'));
  expect(cards()).toHaveLength(1);

  answerItems(ITEMS);
  await ReactTestRenderer.act(async () => scroll().props.refreshControl.props.onRefresh());
  expect(notice()).toBeUndefined();
});

// Takes the server away, then deletes an item, and checks the card leaves at once and the tile says the copy is shown
// and one change waits; with the server back, pulling the list sends the delete and the tile goes.
test('Mobile: away from the server, a delete shows at once and waits to be sent', async () => {
  const stock = [...ITEMS];
  const tree = await mount(stock);
  const scroll = () => tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.scroll' && n.type === ScrollView);
  const cards = () => tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string');
  const notice = () => texts(tree).find((text) => text.startsWith('Sem conexão com o servidor.') || text.endsWith('esperando o servidor.'));
  const pressable = (name: string) =>
    tree.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
    )[0];
  (fetch as jest.Mock).mockImplementation(() => Promise.reject(new TypeError('Network request failed')));
  await ReactTestRenderer.act(async () => scroll().props.refreshControl.props.onRefresh());

  const card = tree.root.findAll(
    (n) => typeof n.type !== 'string' && n.props.testID === 'common.data-table.table.row' && n.findAll((c) => c.type === Text && c.props.children === "Bomba d'água").length > 0,
  )[0];
  await ReactTestRenderer.act(async () => card.props.onPress());
  await ReactTestRenderer.act(async () => pressable('Excluir item').props.onPress());
  const confirm = tree.root
    .findAllByType(Modal)
    .find((modal) => modal.props.visible)!
    .findAll((n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'Excluir').length > 0)[0];
  await ReactTestRenderer.act(async () => confirm.props.onPress());
  expect(cards()).toHaveLength(2);
  expect(notice()).toMatch(/^Sem conexão com o servidor\. Mostrando a cópia de .+\. 1 alteração esperando o servidor\.$/);

  answerItems(stock);
  await ReactTestRenderer.act(async () => scroll().props.refreshControl.props.onRefresh());
  expect(stock.map((each) => each.name)).toEqual(['Filtro de óleo', 'Pastilha de freio']);
  expect(cards()).toHaveLength(2);
  expect(notice()).toBeUndefined();
});

// Deletes an item the computer changed meanwhile, the server answering the delete in conflict, and checks the item stays
// out, the tile says a conflict waits, not a change, and its Resolver conflitos lists it; then keeps the phone's side,
// and checks the delete goes again without what the phone saw, the item leaves the stock and the tile goes.
test('Mobile: a delete in conflict with the computer is listed and settled on the phone', async () => {
  const stock = [...ITEMS];
  const tree = await mount(stock);
  const sent: { type: string; seen?: object }[] = [];
  const answer = (fetch as jest.Mock).getMockImplementation()!;
  (fetch as jest.Mock).mockImplementation(async (url: string, init?: RequestInit) => {
    if (new URL(url).pathname !== '/sync/operations') {
      return answer(url, init);
    }
    const { operations } = JSON.parse(String(init?.body)) as { operations: { id: string; type: string; seen?: object }[] };
    sent.push(...operations);
    if (operations.some((operation) => operation.seen)) {
      const results = operations.map((operation) => ({ id: operation.id, status: 'conflict', statusCode: 409, conflicts: [{ kind: 'itemChanged' }] }));
      return { ok: true, status: 200, json: () => Promise.resolve({ results }) };
    }
    return answer(url, init);
  });
  const pressable = (name: string) =>
    tree.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
    )[0];
  const card = tree.root.findAll(
    (n) => typeof n.type !== 'string' && n.props.testID === 'common.data-table.table.row' && n.findAll((c) => c.type === Text && c.props.children === "Bomba d'água").length > 0,
  )[0];
  await ReactTestRenderer.act(async () => card.props.onPress());
  await ReactTestRenderer.act(async () => pressable('Excluir item').props.onPress());
  const confirm = tree.root
    .findAllByType(Modal)
    .find((modal) => modal.props.visible)!
    .findAll((n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'Excluir').length > 0)[0];
  await ReactTestRenderer.act(async () => confirm.props.onPress());
  expect(sent.map((operation) => [operation.type, operation.seen !== undefined])).toEqual([['deleteItem', true]]);
  expect(texts(tree)).toContain('1 conflito com o computador para resolver.');

  await ReactTestRenderer.act(async () => pressable('Resolver conflitos').props.onPress());
  const dialog = () => tree.root.findAllByType(Modal).find((modal) => modal.props.visible);
  expect(texts(tree)).toEqual(expect.arrayContaining(['Conflitos com o computador', '“Bomba d\'água”', 'Foi alterado no computador e excluído no celular.']));
  const keepMine = dialog()!.findAll((n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'Excluir').length > 0)[0];
  await ReactTestRenderer.act(async () => keepMine.props.onPress());
  expect(sent.map((operation) => [operation.type, operation.seen !== undefined])).toEqual([
    ['deleteItem', true],
    ['deleteItem', false],
  ]);
  expect(stock.map((each) => each.name)).toEqual(['Filtro de óleo', 'Pastilha de freio']);
  expect(dialog()).toBeUndefined();
  expect(texts(tree).some((text) => text.includes('conflito'))).toBe(false);
});

// Takes the local network access away, as Android 17 does when refused, and checks pulling the list says the phone
// can't reach the server without it, asking nothing, with Permitir acesso; then gives it there, and checks the list
// syncs at once and the notice goes.
test('Mobile: without the local network access, the list says so and asks for it', async () => {
  const tree = await mount();
  const scroll = () => tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.scroll' && n.type === ScrollView);
  const allow = () =>
    tree.root.findAll((n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'Permitir acesso').length > 0)[0];
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(37);
  const check = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  const ask = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
  try {
    (fetch as jest.Mock).mockClear();
    await ReactTestRenderer.act(async () => scroll().props.refreshControl.props.onRefresh());
    expect(texts(tree)).toContain('O APC não tem acesso à rede local, por onde chega ao servidor no computador de casa.');
    expect(fetch).not.toHaveBeenCalled();

    check.mockResolvedValue(true);
    await ReactTestRenderer.act(async () => allow().props.onPress());
    expect(ask).not.toHaveBeenCalled();
    expect((fetch as jest.Mock).mock.calls[0][0]).toMatch(/\/sync\/changes/);
    expect(allow()).toBeUndefined();
  } finally {
    jest.restoreAllMocks();
  }
});

// Brings the app back to the foreground and checks the copy asks the server for what changed since, so an item added on
// the computer meanwhile shows.
test('Mobile: coming back to the foreground brings the copy up to date', async () => {
  // The listeners the app gives React Native's AppState, whose stand-in the preset makes; put back as it was after.
  const listeners: ((state: string) => void)[] = [];
  const addListener = AppState.addEventListener as jest.Mock;
  const preset = addListener.getMockImplementation();
  addListener.mockImplementation((_event, listener) => {
    listeners.push(listener);
    return { remove: () => {} };
  });
  try {
    const stock = [...ITEMS];
    const tree = await mount(stock);
    stock.unshift(item(4, { code: 'VL-9', name: 'Vela de ignição' }));
    (fetch as jest.Mock).mockClear();
    await ReactTestRenderer.act(async () => listeners.forEach((listener) => listener('active')));
    expect((fetch as jest.Mock).mock.calls[0][0]).toMatch(/\/sync\/changes\?since=/);
    expect(texts(tree)).toContain('Vela de ignição');
  } finally {
    addListener.mockImplementation(preset);
  }
});

// Leaves the list on screen and checks the copy syncs every 30 seconds, so an item added on the computer shows; then
// opens the filter sheet and checks no sync waits to run under it, and that they start again once it closes.
test('Mobile: the list syncs every 30 seconds while it is on screen, and not under a sheet', async () => {
  const intervals = jest.spyOn(globalThis, 'setInterval');
  const cleared = jest.spyOn(globalThis, 'clearInterval');
  // The app in the foreground, which the preset's AppState, a stand-in function there, doesn't say.
  const preset = AppState.currentState;
  Object.assign(AppState, { currentState: 'active' });
  try {
    const stock = [...ITEMS];
    const tree = await mount(stock);
    /** The 30-second syncs set and not stopped. */
    const running = () =>
      intervals.mock.calls.flatMap(([run, ms], index) => {
        const timer = intervals.mock.results[index].value;
        return ms === AUTO_SYNC_MS && !cleared.mock.calls.some(([each]) => each === timer) ? [run as () => void] : [];
      });
    expect(running()).toHaveLength(1);
    stock.unshift(item(4, { code: 'VL-9', name: 'Vela de ignição' }));
    (fetch as jest.Mock).mockClear();
    await ReactTestRenderer.act(async () => running()[0]());
    expect((fetch as jest.Mock).mock.calls[0][0]).toMatch(/\/sync\/changes\?since=/);
    expect(texts(tree)).toContain('Vela de ignição');

    const filters = tree.root.find((n) => n.props.accessibilityLabel === 'Filtros' && typeof n.type !== 'string' && typeof n.props.onPress === 'function');
    await ReactTestRenderer.act(async () => filters.props.onPress());
    expect(running()).toHaveLength(0);
    const sheet = tree.root.findAllByType(Modal).find((modal) => modal.props.visible)!;
    await ReactTestRenderer.act(async () => sheet.props.onRequestClose());
    expect(running()).toHaveLength(1);
  } finally {
    intervals.mockRestore();
    cleared.mockRestore();
    Object.assign(AppState, { currentState: preset });
  }
});

// Searches for something that isn't there and checks the empty state offers "Limpar filtros", which clears the
// search; with nothing in stock, the empty state offers "Novo item", which opens the form.
test('Mobile: the empty states offer to clear the filters or add an item', async () => {
  const tree = await mount();
  const press = async (name: string) => {
    const node = tree.root.findAll(
      (n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === name).length > 0,
    );
    await ReactTestRenderer.act(async () => node[node.length - 1].props.onPress());
  };
  await ReactTestRenderer.act(async () => tree.root.findByType(TextInput).props.onChangeText('parafuso'));
  expect(texts(tree)).toContain('Nenhum item encontrado');
  await press('Limpar filtros');
  expect(tree.root.findByType(TextInput).props.value).toBe('');
  expect(tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string')).toHaveLength(3);

  const empty = await mount([]);
  expect(texts(empty)).toContain('Nenhum item cadastrado');
  const add = empty.root.findAll(
    (n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'Novo item').length > 0,
  );
  await ReactTestRenderer.act(async () => add[add.length - 1].props.onPress());
  expect(empty.root.findAllByType(Modal).some((modal) => modal.props.visible)).toBe(true);
});

// Opens the Inventory with items and with none, and checks each time the tab sits on the canvas with no panel around
// it, filling the screen, and scrolls as a whole with no pagination; with every item in, the list ends with "Fim da
// lista", and with none it doesn't. (The loading and error states are checked in their own test.)
test('Mobile: the tab scrolls as a whole, with no pagination', async () => {
  const listed = await mount();
  expect(listed.root.findAll((n) => n.props.testID === 'common.panel')).toHaveLength(0);
  const tab = listed.root.find((n) => n.props.testID === 'inventory.inventory-tab' && typeof n.type === 'string');
  expect(StyleSheet.flatten(tab.props.style).flex).toBe(1);
  expect(listed.root.findAll((n) => n.props.accessibilityLabel === 'Páginas do estoque')).toHaveLength(0);
  expect(texts(listed)).toContain('Fim da lista');

  const empty = await mount([]);
  expect(texts(empty)).toContain('Nenhum item cadastrado');
  expect(texts(empty)).not.toContain('Fim da lista');
});

// Checks the tab has no Gerenciar listas, Importar Peças, Exportar Peças or Imprimir cartões of its own, and hands the header
// a "⋯" that opens them, with Tutorial do estoque, in the "Mais ações" sheet; Exportar Peças closes the sheet and opens its dialog. The
// "⋯" goes when the tab does.
test('Mobile: the other actions open from the "⋯" the tab hands the header', async () => {
  const handMore = jest.fn();
  answerItems(ITEMS);
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <ThemeProvider>
          <Preferences>
            <MoreActionsContext.Provider value={handMore}>
              <InventoryCopyProvider><InventoryTab /></InventoryCopyProvider>
            </MoreActionsContext.Provider>
          </Preferences>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  mounted.push(tree!);
  const visible = () => tree!.root.findAllByType(Modal).filter((modal) => modal.props.visible);
  expect(visible()).toHaveLength(0);
  expect(texts(tree!)).not.toContain('Gerenciar listas');
  const open = handMore.mock.calls.at(-1)[0];
  await ReactTestRenderer.act(async () => open());
  expect(texts(tree!)).toEqual(expect.arrayContaining(['Mais ações', 'Gerenciar listas', 'Importar Peças', 'Exportar Peças', 'Imprimir cartões', 'Tutorial do estoque']));
  const exporter = tree!.root.findAll(
    (n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'Exportar Peças').length > 0,
  )[0];
  await ReactTestRenderer.act(async () => exporter.props.onPress());
  expect(visible().some((modal) => modal.findAll((n) => n.props.accessibilityLabel === 'Exportar Peças').length > 0)).toBe(true);
  expect(visible().some((modal) => modal.findAll((n) => n.props.testID === 'common.action-sheet.action').length > 0)).toBe(false);
  await ReactTestRenderer.act(async () => tree!.unmount());
  mounted.splice(mounted.indexOf(tree!), 1);
  expect(handMore).toHaveBeenLastCalledWith(null);
});

// Checks "Novo item" is a round 56px "+" at the bottom right of the tab, in the accent, over the scrolling column,
// which ends clear of it, and that it opens the empty form.
test('Mobile: the round + at the bottom right opens a new item', async () => {
  const tree = await mount();
  const fab = tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.new-item' && typeof n.type === 'string');
  expect(StyleSheet.flatten(fab.props.style)).toMatchObject({ position: 'absolute', right: 16, bottom: 16 });
  const button = tree.root.find((n) => typeof n.type !== 'string' && n.props.accessibilityLabel === 'Novo item' && typeof n.props.onPress === 'function');
  expect(StyleSheet.flatten(button.props.style({ pressed: false }))).toMatchObject({
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: themes.eighties.night.colors.accent,
  });
  const scroll = tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.scroll' && n.type === ScrollView);
  expect(StyleSheet.flatten(scroll.props.contentContainerStyle).paddingBottom).toBeGreaterThanOrEqual(56 + 16);
  await ReactTestRenderer.act(async () => button.props.onPress());
  expect(texts(tree)).toContain('Novo item');
  expect(tree.root.findAllByType(Modal).some((modal) => modal.props.visible)).toBe(true);
});

// Lists 30 items and checks the first 25 show. Scrolling far from the end shows nothing more; within a screen of it,
// the other 5 join the list from the phone's copy, with no request, and "Fim da lista" ends it. A search starts over
// from the first 25 of what it finds.
test('Mobile: the list loads the next items as it scrolls near its end', async () => {
  const stock = Array.from({ length: 30 }, (_, index) =>
    item(index + 10, { code: `P-${String(index + 1).padStart(3, '0')}`, name: `Peça ${index + 1}`, quantity: 5 }),
  );
  const tree = await mount(stock);
  const cards = () => tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string');
  const skeletons = () => tree.root.findAll((n) => n.props.testID === 'inventory.inventory-tab.loading.row' && typeof n.type === 'string');
  const scroll = () => tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.scroll' && n.type === ScrollView);
  // The list as a 600px screen sees it, 3000px tall, scrolled to y.
  const scrollTo = (y: number) =>
    ReactTestRenderer.act(async () =>
      scroll().props.onScroll({
        nativeEvent: { contentOffset: { x: 0, y }, layoutMeasurement: { width: 360, height: 600 }, contentSize: { width: 360, height: 3000 } },
      }),
    );
  expect(cards()).toHaveLength(25);
  expect(texts(tree)).not.toContain('Fim da lista');

  const fetchMock = fetch as jest.Mock;
  fetchMock.mockClear();
  await scrollTo(1000);
  expect(cards()).toHaveLength(25);

  await scrollTo(1900);
  expect(cards()).toHaveLength(30);
  expect(skeletons()).toHaveLength(0);
  expect(texts(tree)).toContain('Fim da lista');
  expect(fetchMock).not.toHaveBeenCalled();

  await ReactTestRenderer.act(async () => tree.root.findByType(TextInput).props.onChangeText('Peça 3'));
  expect(texts(tree).filter((text) => /^Peça \d+$/.test(text))).toEqual(['Peça 3', 'Peça 30']);
});

// Sorts by unit price from the round Ordenar, with no "Ordenar" select on the list, and checks the phone's copy sorts
// it with no request, the list starts over from its first items and the cards follow the price, highest first, ties in
// part code order; the button names the sort, and the filter sheet's "Ordenar por" shows it.
test('Mobile: the round Ordenar sorts the list from the copy', async () => {
  const stock = Array.from({ length: 30 }, (_, index) =>
    item(index + 10, { code: `P-${index + 1}`, name: `Peça ${index + 1}`, unitPriceCents: ((index % 7) + 1) * 100 }),
  );
  const tree = await mount(stock);
  const press = async (name: string) => {
    const node = tree.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
    )[0];
    await ReactTestRenderer.act(async () => node.props.onPress());
  };
  (fetch as jest.Mock).mockClear();
  expect(tree.root.findAll((n) => n.props.testID === 'common.data-table.sort-bar')).toHaveLength(0);
  await press('Ordenar');
  expect(texts(tree)).toEqual(expect.arrayContaining(['Veículo (A → Z)', 'Local (Z → A)', 'Quantidade (maior → menor)']));
  await press('Valor unitário (maior → menor)');
  expect(fetch).not.toHaveBeenCalled();
  const names = texts(tree).filter((text) => /^Peça \d+$/.test(text));
  expect(names.slice(0, 3)).toEqual(['Peça 7', 'Peça 14', 'Peça 21']);
  expect(tree.root.findAllByType(Modal).some((modal) => modal.props.visible)).toBe(false);
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Ordenar, Valor unitário (maior → menor)')).not.toHaveLength(0);
  await press('Filtros');
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Ordenar por, Valor unitário (maior → menor)')).not.toHaveLength(0);
});

// Opens the filter sheet and checks its rows, the vehicle's model, generation and version each waiting for the one
// before, then counts the items a choice would show in "Ver n itens" before it is applied: a category picked in its
// options, then the front position. The back button goes from the options back to the rows, then closes the sheet,
// dropping the choice; "Limpar" turns the filters and the sort off in the sheet.
test('Mobile: the filter sheet counts what its choice would show before applying it', async () => {
  const tree = await mount();
  const press = async (name: string) => {
    const node = tree.root.find(
      (n) =>
        typeof n.type !== 'string' &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
    );
    await ReactTestRenderer.act(async () => node.props.onPress());
  };
  const sheet = () => tree.root.findAllByType(Modal).find((modal) => modal.props.visible);
  const back = async () => ReactTestRenderer.act(async () => sheet()!.props.onRequestClose());
  const labels = () => tree.root.findAll((n) => n.props.testID === 'common.filter-sheet.row' && typeof n.type === 'string').map((n) => n.props.accessibilityLabel);
  (fetch as jest.Mock).mockClear();
  await press('Filtros');
  expect(labels()).toEqual([
    'Ordenar por, Ordem de cadastro',
    'Categoria, Todas',
    'Marca da peça, Todas',
    'Marca do veículo, Todas',
    'Modelo do veículo, Escolha a marca do veículo',
    'Geração, Escolha o modelo do veículo',
    'Versão do veículo, Escolha a geração',
    'Cor, Todas',
    'Local, Todos',
  ]);
  expect(sheet()!.findAll((n) => n.props.accessibilityRole === 'radiogroup' && typeof n.type === 'string').map((n) => n.props.accessibilityLabel)).toEqual(['Posição', 'Lado']);
  expect(texts(tree)).toContain('Ver 3 itens');

  await press('Categoria, Todas');
  expect(tree.root.findAll((n) => n.props.accessibilityRole === 'checkbox' && typeof n.type === 'string').map((n) => n.props.accessibilityLabel)).toEqual(['Todas', 'Freios', 'Motor']);
  await press('Motor');
  expect(texts(tree)).toContain('Ver 2 itens');
  await back();
  expect(sheet()).toBeDefined();
  expect(labels()).toContain('Categoria, Motor');
  await press('Dianteira');
  expect(texts(tree)).toContain('Ver 0 itens');
  await press('Limpar');
  expect(labels()).toContain('Categoria, Todas');
  expect(texts(tree)).toContain('Ver 3 itens');
  await back();
  expect(sheet()).toBeUndefined();
  expect((fetch as jest.Mock).mock.calls.filter(([url]) => String(url).includes('pageSize'))).toHaveLength(0);
});

// Lists an item of two brands and checks its card shows its first code with "2 marcas", the quantity added up with
// its stock status and no − and +, and no chevron; a tap on it opens the item's details, not a card for each brand.
test('Mobile: an item of several brands opens its details', async () => {
  const pads = item(4, {
    name: 'Pastilha dianteira',
    code: 'N-1210',
    quantity: 3,
    minQuantity: 4,
    brands: [
      { ...item(5, { code: 'N-1210', name: '' }).brands[0], partBrand: 'Cobreq', quantity: 1 },
      { ...item(6, { code: 'PD/1210', name: '' }).brands[0], partBrand: 'Fras-le', quantity: 2 },
    ],
  });
  const tree = await mount([pads]);
  const cards = () => tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string');
  const card = tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.props.onPress === 'function')[0];
  expect(cards()).toHaveLength(1);
  expect(texts(tree)).toEqual(expect.arrayContaining(['N-1210 · 2 marcas', '3', 'Baixo']));
  expect(tree.root.findAll((n) => n.props.testID === 'inventory.inventory-tab.chevron')).toHaveLength(0);
  expect(tree.root.findAll((n) => /^(Tirar uma|Pôr mais uma) de/.test(n.props.accessibilityLabel ?? ''))).toHaveLength(0);
  expect(card.props.accessibilityState).toEqual({ expanded: undefined });

  await ReactTestRenderer.act(async () => card.props.onPress());
  expect(texts(tree)).toEqual(expect.arrayContaining(['Marcas · 2', 'Cobreq', 'Fras-le']));
  expect(cards()).toHaveLength(1);
});

// Opens the Inventory in English, and checks the counter, the stock chips and the cards read in English.
test('Mobile: the Inventory reads in English', async () => {
  const tree = await mount(ITEMS, 'en-US');
  const shown = texts(tree);
  expect(shown.some((text) => /^\d+ of \d+ items? · \d+ low · \d+ out of stock$/.test(text))).toBe(true);
  expect(shown.some((text) => /^Low · \d+$/.test(text))).toBe(true);
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'New item').length).toBeGreaterThan(0);
});

/**
 * Finds what is pressed by its accessible name or by a text in it.
 * @param tree Rendered tree.
 * @param name The name or the text.
 * @returns The element that takes the press.
 */
function pressableNamed(tree: ReactTestRenderer.ReactTestRenderer, name: string): ReactTestRenderer.ReactTestInstance {
  return tree.root.findAll(
    (n) =>
      typeof n.type !== 'string' &&
      typeof n.props.onPress === 'function' &&
      (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
  )[0];
}

// The tab starts on the list; "Por seção" shows the stock by section, a chip and a code search narrowing it, with the
// list's counter and its end gone, and the phone keeps the choice: the tab opened again shows the sections.
test('Mobile: the view by section is chosen over the filters and kept on the phone', async () => {
  const tree = await mount();
  const rows = (within = tree) => within.root.findAll((n) => n.props.testID === 'inventory.section-view.list.row.text.name' && typeof n.type === 'string').map((n) => n.props.children);
  const checked = (name: string) => tree.root.find((n) => n.props.accessibilityRole === 'radio' && n.props.accessibilityLabel === name && typeof n.type === 'string').props.accessibilityState.checked;
  expect([checked('Lista'), checked('Por seção')]).toEqual([true, false]);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Por seção').props.onPress());
  expect(rows()).toEqual(['B-10', 'Sem local']);
  expect(texts(tree)).not.toContain('3 de 3 itens · 1 baixo · 1 esgotado');
  expect(texts(tree)).not.toContain('Fim da lista');
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Baixo · 1').props.onPress());
  expect(rows()).toEqual(['B-10']);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Baixo · 1').props.onPress());
  await ReactTestRenderer.act(async () => tree.root.findByType(TextInput).props.onChangeText('bp1020'));
  expect(texts(tree)).toContain('B-10 · Cobreq · D');
  await ReactTestRenderer.act(async () => tree.root.findByType(TextInput).props.onChangeText('parafuso'));
  expect(texts(tree)).toContain('Nenhuma peça com essa busca ou esses filtros.');

  const again = await mount();
  expect(rows(again)).toEqual(['B-10', 'Sem local']);
});

// Scrolls the sections down, opens one and goes back, and checks the section opens at its top and the sections come back
// where they were once they are drawn again, and only then: the content growing later leaves the scroll alone.
test('Mobile: a section opens at its top and the sections come back where they were', async () => {
  const tree = await mount();
  const scroll = () => tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.scroll' && n.type === ScrollView);
  const scrollTo = scroll().instance.scrollTo as jest.Mock;
  // The mock's methods are shared by every ScrollView, so the calls of earlier tests are dropped.
  scrollTo.mockClear();
  const resized = () => ReactTestRenderer.act(async () => scroll().props.onContentSizeChange(360, 2000));
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Por seção').props.onPress());
  await ReactTestRenderer.act(async () => scroll().props.onScroll({ nativeEvent: { contentOffset: { y: 420 }, layoutMeasurement: { height: 600 }, contentSize: { height: 2000 } } }));
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'B-10').props.onPress());
  expect(scrollTo.mock.lastCall).toEqual([{ y: 0, animated: false }]);
  await resized();
  expect(scrollTo).toHaveBeenCalledTimes(1);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Voltar às seções').props.onPress());
  await resized();
  await resized();
  expect(scrollTo.mock.calls).toEqual([[{ y: 0, animated: false }], [{ y: 420, animated: false }]]);
});

// An open section has a button that prints its card, tall enough for a finger, which opens "Imprimir cartões" with only
// that section chosen, the others of the stock listed under whatever the search and the chips hide; the sections and a
// search have no button. From "Mais ações", every section shown is chosen.
test('Mobile: a section prints its own card, and Mais ações every one', async () => {
  let more = () => {};
  const tree = await mount(ITEMS, 'pt-BR', (open) => {
    more = open ?? more;
  });
  const print = () => tree.root.findAll((n) => n.props.testID === 'inventory.inventory-tab.print' && typeof n.type === 'string');
  const chosen = () =>
    tree.root
      .findAll((n) => n.props.accessibilityRole === 'checkbox' && typeof n.props.onPress === 'function')
      .map((box) => [box.props.accessibilityLabel, box.props.accessibilityState.checked]);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Por seção').props.onPress());
  expect(print()).toHaveLength(0);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'B-10').props.onPress());
  expect(print()).toHaveLength(1);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Imprimir o cartão desta seção').props.onPress());
  expect(chosen()).toEqual([
    ['B-10, 1 item', true],
    ['Sem local, 2 itens', false],
  ]);
  await ReactTestRenderer.act(async () => tree.root.findByType(TextInput).props.onChangeText('bp1020'));
  expect(print()).toHaveLength(0);
  await ReactTestRenderer.act(async () => tree.root.findByType(TextInput).props.onChangeText(''));
  await ReactTestRenderer.act(async () => more());
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Imprimir cartões').props.onPress());
  expect(chosen().map(([, checked]) => checked)).toEqual([true, true]);
});

// Opens a section and taps + three times and − once while the server takes its time, and checks each tap shows at once,
// on the part and on the section's counts, with no notice of what waits moving the parts; the server gets the four moves in the order they were tapped, each once, and
// the part stays as tapped once it answers.
test('Mobile: the taps of − and + show at once and go to the server in order', async () => {
  const stock = [...ITEMS];
  const tree = await mount(stock);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Por seção').props.onPress());
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'B-10').props.onPress());
  const amount = () => tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.quantity.value' && typeof n.type === 'string').props.children;
  const answer = (fetch as jest.Mock).getMockImplementation()!;
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const sent: { id: string; type: string; delta: number }[] = [];
  (fetch as jest.Mock).mockImplementation(async (url: string, init?: RequestInit) => {
    if (new URL(url).pathname === '/sync/operations') {
      sent.push(...JSON.parse(String(init?.body)).operations);
      await held;
    }
    return answer(url, init);
  });
  for (const [name, shown] of [['Pôr mais uma de', 3], ['Pôr mais uma de', 4], ['Pôr mais uma de', 5], ['Tirar uma de', 4]] as const) {
    await ReactTestRenderer.act(async () => pressableNamed(tree, `${name} Pastilha de freio BP-1020`).props.onPress());
    expect(amount()).toBe(shown);
    expect(texts(tree)).toContain(`1 item · ${shown} peças`);
    expect(texts(tree).filter((text) => text.endsWith('esperando o servidor.'))).toEqual([]);
  }
  await ReactTestRenderer.act(async () => release());
  expect(sent.map(({ type, delta }) => [type, delta])).toEqual([['moveStock', 1], ['moveStock', 1], ['moveStock', 1], ['moveStock', -1]]);
  expect(new Set(sent.map(({ id }) => id)).size).toBe(4);
  expect(stock[1].quantity).toBe(4);
  expect(amount()).toBe(4);
});

// Away from the server, the view reads the phone's copy, and a tap of + stays on it, waiting with the other changes,
// also when the tab opens again; with the server back, the move goes out and the notice goes.
test('Mobile: away from the server, a + stays on the phone’s copy until it can be sent', async () => {
  const stock = [...ITEMS];
  const tree = await mount(stock);
  const scroll = () => tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.scroll' && n.type === ScrollView);
  const notice = () => texts(tree).find((text) => text.endsWith('esperando o servidor.'));
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Por seção').props.onPress());
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'B-10').props.onPress());
  (fetch as jest.Mock).mockImplementation(() => Promise.reject(new TypeError('Network request failed')));
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Pôr mais uma de Pastilha de freio BP-1020').props.onPress());
  expect(texts(tree)).toContain('1 item · 3 peças');
  expect(notice()).toMatch(/1 alteração esperando o servidor\.$/);
  expect(JSON.parse(await NativeModules.InventoryCopy.read()).queue).toHaveLength(1);

  answerItems(stock);
  await ReactTestRenderer.act(async () => scroll().props.refreshControl.props.onRefresh());
  expect(stock[1].quantity).toBe(3);
  expect(texts(tree)).toContain('1 item · 3 peças');
  expect(notice()).toBeUndefined();
});

// The server refuses a tap of +, and the part goes back to what the server holds, a toast naming the part and its code.
test('Mobile: a + the server refuses is undone and says which part', async () => {
  const tree = await mount([...ITEMS]);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Por seção').props.onPress());
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'B-10').props.onPress());
  const answer = (fetch as jest.Mock).getMockImplementation()!;
  (fetch as jest.Mock).mockImplementation(async (url: string, init?: RequestInit) => {
    if (new URL(url).pathname === '/sync/operations') {
      const { operations } = JSON.parse(String(init?.body)) as { operations: { id: string }[] };
      return { ok: true, status: 200, json: async () => ({ results: operations.map(({ id }) => ({ id, status: 'refused', statusCode: 404, reason: 'itemNotFound' })) }) };
    }
    return answer(url, init);
  });
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Pôr mais uma de Pastilha de freio BP-1020').props.onPress());
  expect(texts(tree)).toContain('1 item · 2 peças');
  expect(texts(tree)).toContain('O servidor recusou a mudança de estoque de “Pastilha de freio BP-1020”: o item não existe mais no servidor.');
});

// On the list narrowed to the low items, taps the + of the pads until they are no longer low: the
// card changes at once and stays, with no notice of what waits, and the moves reach the server; the list pulled down
// shows it is empty. A tap doesn't open the item.
test('Mobile: − and + change a quantity on the list, whose card keeps its place until it loads again', async () => {
  const stock = [...ITEMS];
  const tree = await mount(stock);
  const names = () => tree.root.findAll((n) => n.props.testID === 'inventory.inventory-tab.name' && typeof n.type === 'string').map((n) => n.props.children);
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Baixo · 1').props.onPress());
  expect(names()).toEqual(['Pastilha de freio']);

  const increase = () => pressableNamed(tree, 'Pôr mais uma de Pastilha de freio BP-1020');
  for (const shown of [3, 4]) {
    await ReactTestRenderer.act(async () => increase().props.onPress());
    expect(tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.quantity.value' && typeof n.type === 'string').props.children).toBe(shown);
    expect(names()).toEqual(['Pastilha de freio']);
  }
  expect(texts(tree).filter((text) => text.endsWith('esperando o servidor.'))).toEqual([]);
  expect(texts(tree)).toContain('un.');
  expect(stock[1].quantity).toBe(4);
  expect(tree.root.findAllByType(Modal).filter((modal) => modal.props.visible)).toHaveLength(0);

  const scroll = tree.root.find((n) => n.props.testID === 'inventory.inventory-tab.scroll' && n.type === ScrollView);
  await ReactTestRenderer.act(async () => scroll.props.refreshControl.props.onRefresh());
  expect(names()).toEqual([]);
});

// Away from the server, a tap of − on the list shows on the card and waits on the phone; the last piece out shows the
// item out of stock, its − taking no more taps.
test('Mobile: away from the server, a quantity on the list goes to zero and waits to be sent', async () => {
  const tree = await mount([item(1, { code: 'BP-1020', name: 'Pastilha de freio', quantity: 1 })]);
  (fetch as jest.Mock).mockImplementation(() => Promise.reject(new TypeError('Network request failed')));
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Tirar uma de Pastilha de freio BP-1020').props.onPress());
  expect(texts(tree)).toEqual(expect.arrayContaining(['0', 'Esgotado']));
  expect(pressableNamed(tree, 'Tirar uma de Pastilha de freio BP-1020').props.disabled).toBe(true);
  expect(texts(tree).find((text) => text.endsWith('esperando o servidor.'))).toMatch(/1 alteração/);
  expect(JSON.parse(await NativeModules.InventoryCopy.read()).queue).toHaveLength(1);
});

// With an item to check in stock, "A conferir" joins the status chips and lists it alone, its card saying what to check.
// Away from the server, "Conferido" in its details takes the mark off there and in the list at once, and waits to be
// sent.
test('Mobile: the items to check are filtered, and confirmed away from the server too', async () => {
  const [filter, ...others] = ITEMS;
  const tree = await mount([{ ...filter, brands: [{ ...filter.brands[0], check: ['code', 'location'] }] }, ...others]);
  const cards = () => tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.type === 'string');
  const pressCard = () => tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.props.onPress === 'function')[0].props.onPress();
  const chip = tree.root.findAll((n) => typeof n.type !== 'string' && typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && c.props.children === 'A conferir · 1').length > 0);
  await ReactTestRenderer.act(async () => chip[chip.length - 1].props.onPress());
  expect(cards()).toHaveLength(1);
  expect(texts(tree)).toEqual(expect.arrayContaining(['Filtro de óleo', 'Conferir: código, local']));

  (fetch as jest.Mock).mockImplementation(() => Promise.reject(new TypeError('Network request failed')));
  await ReactTestRenderer.act(async () => pressCard());
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Conferido: Código').props.onPress());
  expect(tree.root.findAll((n) => n.props.accessibilityLabel === 'Conferido: Código')).toEqual([]);
  expect(texts(tree)).toContain('Conferir: local');
  await ReactTestRenderer.act(async () => pressableNamed(tree, 'Conferido: Local').props.onPress());
  expect(texts(tree).filter((text) => text.startsWith('Conferir'))).toEqual([]);
  expect(JSON.parse(await NativeModules.InventoryCopy.read()).queue).toHaveLength(2);
});

// With nothing to check in stock, the chips are the two they were.
test('Mobile: "A conferir" shows only while there is something to check', async () => {
  const tree = await mount();
  expect(texts(tree)).toEqual(expect.arrayContaining(['Baixo · 1', 'Esgotado · 1']));
  expect(texts(tree).filter((text) => text.startsWith('A conferir'))).toEqual([]);
});
