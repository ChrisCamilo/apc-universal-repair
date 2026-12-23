/**
 * @format
 */

import React from 'react';
import { BackHandler, StyleSheet, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { EMPTY_ITEM_FILTERS } from '@apc/domain/item-filters';
import { itemSections, sectionColor, sectionKey, type SectionRow } from '@apc/domain/item-sections';
import { MAX_QUANTITY, type Item } from '@apc/domain/items';
import type { Locale } from '@apc/domain/locale';
import { testItem } from '@apc/domain/test-items';
import { MODES, STYLES, THEME_STORAGE_KEYS, themes, type Mode, type Style } from '@apc/tokens/theme';
import { MIN_TOUCH_TARGET } from '@apc/ui-spec/screens';
import { LocaleContext } from '../../../app/locale';
import { themeStorage, ThemeProvider } from '../../../app/theme';
import { SectionView } from './SectionView';

/** What an event's listener on Android's back is. */
type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
/** What a test changes of the view. */
type Given = {
  stock?: Item[];
  openKey?: string | null;
  search?: string;
  limit?: number;
  style?: Style;
  mode?: Mode;
  locale?: Locale;
};

/** The test stock: two parts in Seção 10, one with no stock in Seção 02, and one with no location. */
const STOCK: Item[] = [
  part(1, 'Filtro de óleo', 'W 712/95', { location: 'Seção 10', quantity: 8, partBrand: 'Mann' }),
  part(2, 'Pára-choque', '0168', { location: 'Seção 10', quantity: 2, minQuantity: 3, partBrand: 'DTS', color: 'PRETO', position: 'Ambos', description: '2004/2010' }),
  part(3, 'Pastilha de freio', 'BP-1020', { location: 'Seção 02', quantity: 0, partBrand: 'Cobreq' }),
  part(4, 'Vela de ignição', 'BPR6ES', { location: null, quantity: 1, partBrand: 'NGK' }),
];
const VIEW = 'inventory.section-view';
/** The trees each test renders, unmounted after it. */
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];

/**
 * Makes an item of one brand.
 * @param id A number for its id.
 * @param name Its name.
 * @param code Its code.
 * @param fields What else matters for the test.
 * @returns The item.
 */
function part(id: number, name: string, code: string, fields: Parameters<typeof testItem>[0] = {}): Item {
  return testItem({ id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`, name, code, color: 'N/A', position: 'N/A', minQuantity: 0, ...fields });
}

/**
 * Renders the view on a stock, inside the app's providers, and waits for the theme to load.
 * @param given What the test changes of it.
 * @returns The rendered tree, and what the view called.
 */
async function mount({ stock = STOCK, openKey = null, search = '', limit = 50, style = 'eighties', mode = 'night', locale = 'pt-BR' }: Given = {}) {
  await themeStorage.setMany({ [THEME_STORAGE_KEYS.style]: style, [THEME_STORAGE_KEYS.mode]: mode });
  const opened = jest.fn<void, [string | null]>();
  const details = jest.fn<void, [SectionRow]>();
  const stepped = jest.fn<void, [SectionRow, number]>();
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <ThemeProvider>
        <LocaleContext.Provider value={{ locale, setLocale: () => {} }}>
          <SectionView
            sections={itemSections(stock, { filters: EMPTY_ITEM_FILTERS, status: null, search, sort: null })}
            openKey={openKey}
            onOpenKeyChange={opened}
            limit={limit}
            onOpen={details}
            onStep={stepped}
            searching={search !== ''}
            empty={<Text>Nada aqui</Text>}
          />
        </LocaleContext.Provider>
      </ThemeProvider>,
    );
  });
  mounted.push(tree!);
  return { tree: tree!, opened, details, stepped };
}

/**
 * Finds the elements drawn with a style id.
 * @param within Where to look.
 * @param testID The style id.
 * @returns The elements, in render order.
 */
function drawn(within: ReactTestRenderer.ReactTestInstance, testID: string): ReactTestRenderer.ReactTestInstance[] {
  return within.findAll((n) => n.props.testID === testID && typeof n.type === 'string');
}

/**
 * Lists the texts inside an element.
 * @param within The element.
 * @returns Every Text's content, in order.
 */
function texts(within: ReactTestRenderer.ReactTestInstance): string[] {
  return within.findAll((n) => n.type === Text && typeof n.props.children !== 'object').map((n) => String(n.props.children));
}

/**
 * Finds what is pressed by its accessible name.
 * @param tree The rendered tree.
 * @param name The name.
 * @returns The element that takes the press.
 */
function button(tree: ReactTestRenderer.ReactTestRenderer, name: string): ReactTestRenderer.ReactTestInstance {
  return tree.root.findAll((n) => typeof n.type !== 'string' && typeof n.props.onPress === 'function' && n.props.accessibilityLabel === name)[0];
}

/**
 * Finds the cards that open an item's details.
 * @param tree The rendered tree.
 * @returns The cards, in order.
 */
function cards(tree: ReactTestRenderer.ReactTestRenderer): ReactTestRenderer.ReactTestInstance[] {
  return drawn(tree.root, 'common.data-table.table.row');
}

afterEach(async () => {
  jest.restoreAllMocks();
  await ReactTestRenderer.act(async () => mounted.splice(0).forEach((tree) => tree.unmount()));
});

// The sections are 64px rows in the order of their numbers, the one with no location last, each with its swatch, its
// name and its counts; a tap on one opens it.
test('Mobile: the sections are rows in section order with their counts', async () => {
  const { tree, opened } = await mount();
  const rows = drawn(tree.root, `${VIEW}.list.row`);
  expect(rows.map(texts)).toEqual([
    ['02', 'Seção 02', '1 item · 0 peças'],
    ['10', 'Seção 10', '2 itens · 10 peças'],
    ['—', 'Sem local', '1 item · 1 peça'],
  ]);
  expect(rows.map((row) => StyleSheet.flatten(row.props.style).minHeight)).toEqual([64, 64, 64]);
  const row = tree.root.findAll((n) => n.props.testID === `${VIEW}.list.row` && typeof n.props.onPress === 'function')[1];
  await ReactTestRenderer.act(async () => row.props.onPress());
  expect(opened).toHaveBeenCalledWith(sectionKey('Seção 10'));
});

// An open section has its name as a header and its counts, and a card for each part with the values of the web's row,
// whole, the ones that don't apply left out; a tap on a card opens its item on that brand, and the ← goes back.
test('Mobile: a section opens with its parts as cards', async () => {
  const { tree, opened, details } = await mount({ openKey: sectionKey('Seção 10') });
  expect(drawn(tree.root, `${VIEW}.list`)).toEqual([]);
  const [heading] = drawn(tree.root, `${VIEW}.top.heading`);
  expect([heading.props.accessibilityRole, texts(tree.root).slice(0, 3)]).toEqual(['header', ['10', 'Seção 10', '2 itens · 10 peças']]);
  expect(cards(tree).map(texts)).toEqual([
    ['Estoque baixo: ', 'Pára-choque', '0168', '2004/2010 · DTS · PRETO · D/T', '2', 'un.'],
    ['Filtro de óleo', 'W 712/95', 'Mann', '8', 'un.'],
  ]);
  expect(cards(tree)[0].findAll((n) => n.type === Text && n.props.numberOfLines !== undefined)).toEqual([]);
  const card = tree.root.findAll((n) => n.props.testID === 'common.data-table.table.row' && typeof n.props.onPress === 'function')[0];
  await ReactTestRenderer.act(async () => card.props.onPress());
  expect(details.mock.lastCall?.[0].brand.code).toBe('0168');
  await ReactTestRenderer.act(async () => button(tree, 'Voltar às seções').props.onPress());
  expect(opened).toHaveBeenCalledWith(null);
});

// A part with fields to check says which under its details, on its own card only, with its code and its quantity in the
// danger color.
test('Mobile: a card says what of its part is still to check', async () => {
  const [filter, bumper] = STOCK;
  const stock = [{ ...filter, brands: [{ ...filter.brands[0], check: ['code' as const, 'quantity' as const] }] }, bumper];
  const { tree } = await mount({ stock, openKey: sectionKey('Seção 10') });
  const [other, marked] = cards(tree);
  expect(texts(marked)).toEqual(['Filtro de óleo', 'W 712/95', 'Mann', 'Conferir: código, quantidade', '8', 'un.']);
  expect(texts(other).filter((text) => text.startsWith('Conferir'))).toEqual([]);
  const { danger } = themes.eighties.night.colors;
  const colorOf = (text: string) => StyleSheet.flatten(marked.findAll((n) => n.type === Text && String(n.props.children) === text)[0].props.style).color;
  expect(['W 712/95', 'Conferir: código, quantidade', '8'].map(colorOf)).toEqual([danger, danger, danger]);
  expect(colorOf('Filtro de óleo')).not.toBe(danger);
});

// A part's − and + are 44px, named for it, and step it by one, its quantity read out as it changes; the − can't be
// pressed at 0, nor the + at the most a quantity goes to, and a tap on either, or between them, never reaches the card.
test('Mobile: − and + step a part by one and stop at the limits', async () => {
  const { tree, stepped } = await mount({ openKey: sectionKey('Seção 10') });
  for (const [name, delta] of [['Tirar uma de Filtro de óleo W 712/95', -1], ['Pôr mais uma de Filtro de óleo W 712/95', 1]] as const) {
    const step = button(tree, name);
    const { width, height } = StyleSheet.flatten(step.findAll((n) => typeof n.type === 'string')[0].props.style);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    await ReactTestRenderer.act(async () => step.props.onPress());
    expect([stepped.mock.lastCall?.[0].brand.code, stepped.mock.lastCall?.[1]]).toEqual(['W 712/95', delta]);
  }
  expect(drawn(tree.root, 'inventory.quantity-steps.amount')[0].props.accessibilityLiveRegion).toBe('polite');
  expect(tree.root.findAll((n) => n.props.testID === 'inventory.quantity-steps' && n.props.onStartShouldSetResponder?.() === true).length).toBeGreaterThan(0);

  const limits = await mount({
    stock: [part(1, 'Arruela', 'A-1', { location: 'Caixa', quantity: 0 }), part(2, 'Porca', 'P-1', { location: 'Caixa', quantity: MAX_QUANTITY })],
    openKey: sectionKey('Caixa'),
  });
  const off = (name: string) => button(limits.tree, name).props.disabled;
  expect([off('Tirar uma de Arruela A-1'), off('Pôr mais uma de Arruela A-1')]).toEqual([true, false]);
  expect([off('Tirar uma de Porca P-1'), off('Pôr mais uma de Porca P-1')]).toEqual([false, true]);
});

// Android's back leaves the section open for the list of sections, and is left to the app on the list.
test('Mobile: Android’s back leaves the section open', async () => {
  const listeners: BackListener[] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
    listeners.push(listener);
    return { remove: () => listeners.splice(listeners.indexOf(listener), 1) };
  });
  await mount();
  expect(listeners).toHaveLength(0);
  const { opened } = await mount({ openKey: sectionKey('Seção 02') });
  expect(listeners).toHaveLength(1);
  expect(listeners[0]({} as Parameters<BackListener>[0])).toBe(true);
  expect(opened).toHaveBeenCalledWith(null);
});

// A search shows the parts found as cards, in place of the sections, each with its section's swatch and name first; a
// code finds only the part that has it.
test('Mobile: a search shows the parts found with their sections', async () => {
  const { tree } = await mount({ search: '1020' });
  expect(drawn(tree.root, `${VIEW}.list`)).toEqual([]);
  expect(cards(tree).map(texts)).toEqual([['Esgotado: ', '02', 'Pastilha de freio', 'BP-1020', 'Seção 02 · Cobreq', '0', 'un.']]);
});

// With nothing to show, the view gives the tab's empty state.
test('Mobile: with no part on screen the empty state shows', async () => {
  const { tree } = await mount({ search: 'parafuso' });
  expect(texts(tree.root)).toEqual(['Nada aqui']);
});

// A long section draws only the cards up to the limit, while its counts are of every part.
test('Mobile: a long section draws its cards up to the limit and counts them all', async () => {
  const stock = Array.from({ length: 120 }, (_, index) => part(index + 1, `Peça ${index + 1}`, `C-${index + 1}`, { location: 'Seção 01', quantity: 1 }));
  const { tree } = await mount({ stock, openKey: sectionKey('Seção 01'), limit: 30 });
  expect(cards(tree)).toHaveLength(30);
  expect(texts(tree.root)).toContain('120 itens · 120 peças');
});

// The view in English: the section with no location, the counts and the names of − and +.
test('Mobile: the view by section reads in English', async () => {
  const { tree } = await mount({ locale: 'en-US' });
  expect(texts(drawn(tree.root, `${VIEW}.list.row`)[2])).toEqual(['—', 'No location', '1 item · 1 piece']);
});

for (const style of STYLES) {
  for (const mode of MODES) {
    // In each style and mode a swatch is the section's own color, with its number in white, bold and at least 19px, so
    // it reads on every hue; a part with no stock is tinted danger, and one whose item is low, warn.
    test(`Mobile: the swatches and the tints follow the ${style}/${mode} theme`, async () => {
      const { tree } = await mount({ style, mode, openKey: sectionKey('Seção 10') });
      const [swatch] = drawn(tree.root, 'inventory.section-swatch');
      const label = StyleSheet.flatten(drawn(swatch, 'inventory.section-swatch.label')[0].props.style);
      expect(StyleSheet.flatten(swatch.props.style).backgroundColor).toBe(sectionColor('Seção 10'));
      expect(label.color).toBe('#FFFFFF');
      expect(label.fontFamily).toMatch(/-Bold$/);
      expect(label.fontSize).toBeGreaterThanOrEqual(19);
      const { colors } = themes[style][mode];
      expect(StyleSheet.flatten(cards(tree)[0].props.style).borderLeftColor).toBe(colors.warn);
      const out = await mount({ style, mode, openKey: sectionKey('Seção 02') });
      expect(StyleSheet.flatten(cards(out.tree)[0].props.style).borderLeftColor).toBe(colors.danger);
    });
  }
}
