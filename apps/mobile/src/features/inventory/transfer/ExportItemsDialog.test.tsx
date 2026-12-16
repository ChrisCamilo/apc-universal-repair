/**
 * @format
 */

import React from 'react';
import { NativeModules, Share, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { strFromU8, unzipSync } from 'fflate';
import { CSV_COLUMNS, CSV_PHOTOS_COLUMN } from '@apc/domain/item-csv';
import type { Item } from '@apc/domain/items';
import { sectionKey } from '@apc/domain/item-sections';
import { MERCADO_LIVRE_COLUMNS } from '@apc/domain/mercado-livre-csv';
import { MOBILE_DESIGN_HEIGHT, MOBILE_DESIGN_WIDTH } from '@apc/ui-spec/screens';
import { MODES, STYLES, THEME_STORAGE_KEYS, themes } from '@apc/tokens/theme';
import { apiUrl } from '../../../app/api';
import { INVENTORY_NEEDS_SERVER } from '@apc/domain/sync-queue';
import { ExportItemsDialog } from './ExportItemsDialog';
import { themeStorage, ThemeProvider } from '../../../app/theme';
import { ToastProvider } from '../../../components/Toast';
import { testItem } from '@apc/domain/test-items';

// An item as the API sends it, with a photo.
const ITEM: Item = testItem({
  id: '00000000-0000-4000-8000-000000000001',
  code: 'BKR6E',
  name: 'Vela de ignição',
  category: 'Motor',
  partBrand: 'NGK',
  vehicleBrand: 'Volkswagen',
  vehicleModel: null,
  position: 'N/A',
  side: 'N/A',
  color: 'N/A',
  location: 'A-3',
  quantity: 24,
  minQuantity: 8,
  unitPriceCents: 2490,
  photos: [{ id: '00000000-0000-4000-8000-0000000000a1', url: '/photos/a1.jpg', thumbUrl: '/photos/a1-thumb.webp' }],
  createdAt: '2026-10-03T12:00:00.000Z',
  updatedAt: '2026-10-03T12:00:00.000Z',
});
// The stock the spreadsheet chooses from: the item, and a part in a section of its own with none left.
const STOCK: Item[] = [ITEM, testItem({ name: 'Amortecedor', code: 'AM-501', location: 'Seção 10', quantity: 0 })];
// The native side that shares the spreadsheet, as the setup stands in for it.
const { SpreadsheetFile } = NativeModules as { SpreadsheetFile: { share: jest.Mock<Promise<void>, [string, string]> } };
/** Reads base64 as bytes, one per character: the tests' runtime has it, but not React Native's types. */
declare const atob: (base64: string) => string;
// Trees the test rendered, unmounted after it so the toast's hide timer doesn't outlive the test.
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
// A phone's screen with no notch, so the toast has its insets.
const SAFE_AREA = { frame: { x: 0, y: 0, width: MOBILE_DESIGN_WIDTH, height: MOBILE_DESIGN_HEIGHT }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

/**
 * Has the API answer the list with the items given.
 * @param items The items of the list.
 */
function answerList(items: Item[]) {
  (fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ items, total: items.length }) });
}

/**
 * Finds a button's Pressable by the label it shows.
 * @param tree Rendered tree.
 * @param label The button's label.
 * @returns The Pressable, whose style is a function of its pressed state.
 */
function button(tree: ReactTestRenderer.ReactTestRenderer, label: string): ReactTestRenderer.ReactTestInstance {
  return tree.root.findAll(
    (n) => typeof n.props.style === 'function' && n.findAll((t) => typeof t.type === 'string' && t.props.children === label).length > 0,
  )[0];
}

/**
 * Renders the dialog open inside the theme and toast providers.
 * @param props What the list holds, the sections chosen at first, and what the dialog does on close.
 * @returns The rendered tree.
 */
async function mount(props: { count?: number; narrowed?: boolean; initial?: ReadonlySet<string>; onClose?: () => void; offline?: boolean } = {}) {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <ThemeProvider>
          <ToastProvider>
            <ExportItemsDialog
              open
              query="status=low&sort=price&order=desc"
              count={props.count ?? 12}
              narrowed={props.narrowed ?? true}
              stock={STOCK}
              initial={props.initial ?? null}
              onClose={props.onClose ?? (() => {})}
              offline={props.offline}
            />
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  mounted.push(tree!);
  return tree!;
}

/**
 * Finds the pressable with an accessible name or visible text.
 * @param tree Rendered tree.
 * @param name The accessibility label, or the text inside.
 * @returns The pressable.
 */
function pressable(tree: ReactTestRenderer.ReactTestRenderer, name: string): ReactTestRenderer.ReactTestInstance {
  return tree.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
  )[0];
}

/**
 * Presses the pressable with an accessible name or visible text.
 * @param tree Rendered tree.
 * @param name The accessibility label, or the text inside.
 */
async function press(tree: ReactTestRenderer.ReactTestRenderer, name: string) {
  await ReactTestRenderer.act(async () => pressable(tree, name).props.onPress());
}

/**
 * Tells whether a text shows anywhere in the tree.
 * @param tree Rendered tree.
 * @param text Text to look for.
 * @returns True when a Text holds it.
 */
function shows(tree: ReactTestRenderer.ReactTestRenderer, text: string): boolean {
  return tree.root.findAll((n) => n.type === Text && n.props.children === text).length > 0;
}

beforeEach(async () => {
  await themeStorage.clear();
});

afterEach(async () => {
  await ReactTestRenderer.act(async () => mounted.splice(0).forEach((tree) => tree.unmount()));
  jest.restoreAllMocks();
});

for (const style of STYLES) {
  for (const mode of MODES) {
    // Opens the export in one style and mode and checks it says which items go, offers Mercado Livre and the photo
    // paths switched off, and "Exportar" is filled with the accent.
    test(`Mobile: the CSV export follows the ${style}/${mode} theme`, async () => {
      await themeStorage.setMany({ [THEME_STORAGE_KEYS.style]: style, [THEME_STORAGE_KEYS.mode]: mode });
      const tree = await mount();
      expect(shows(tree, '12 itens, com a busca e os filtros atuais.')).toBe(true);
      const toggles = tree.root.findAll((n) => n.props.accessibilityRole === 'switch' && typeof n.props.onPress === 'function');
      expect(toggles.map((toggle) => toggle.props.accessibilityState.checked)).toEqual([false, false]);
      const exportar = button(tree, 'Exportar');
      expect(StyleSheet.flatten(exportar.props.style({ pressed: false })).backgroundColor).toBe(themes[style][mode].colors.accent);
    });
  }
}

// Opens the export and checks it fills the screen, as the web's does on a phone, and its × asks to close it.
test('Mobile: the export fills the screen, and its × closes it', async () => {
  const onClose = jest.fn();
  const tree = await mount({ onClose });
  const window = tree.root.findAll((n) => n.props.testID === 'common.dialog' && typeof n.type === 'string')[0];
  expect(StyleSheet.flatten(window.props.style)).toMatchObject({ flex: 1, alignSelf: 'stretch', borderRadius: 0 });
  await press(tree, 'Fechar');
  expect(onClose).toHaveBeenCalledTimes(1);
});

// Turns the photo paths on and exports, and checks every item of the list is fetched with the list query and no page,
// the share sheet gets the file with the photos column, a toast confirms it and the dialog closes.
test('Mobile: Exportar fetches the whole list and shares it with the photo paths', async () => {
  answerList([ITEM]);
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  const onClose = jest.fn();
  const tree = await mount({ count: 1, onClose });
  await press(tree, 'Incluir o caminho das fotos');
  await press(tree, 'Exportar');
  expect((fetch as jest.Mock).mock.calls.at(-1)[0]).toBe(`${apiUrl()}/items?status=low&sort=price&order=desc`);
  const { title, message } = share.mock.calls[0][0] as { title: string; message: string };
  expect(title).toMatch(/^estoque-\d{4}-\d{2}-\d{2}\.csv$/);
  const [header, row] = message.replace(/^﻿/, '').split('\r\n');
  expect(header).toBe(`${CSV_COLUMNS.join(',')},${CSV_PHOTOS_COLUMN}`);
  expect(row.endsWith(',/photos/a1.jpg')).toBe(true);
  expect(shows(tree, '1 item exportado.')).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(1);
});

// Exports with the photo paths left off and closes the share sheet without sharing, and checks the file has only the
// template's columns, and the dialog stays open without a toast.
test('Mobile: without the switch the file has no photos column, and a closed share sheet keeps the dialog', async () => {
  answerList([ITEM]);
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction', activityType: undefined });
  const onClose = jest.fn();
  const tree = await mount({ count: 1, onClose });
  await press(tree, 'Exportar');
  const { message } = share.mock.calls[0][0] as { message: string };
  expect(message.replace(/^﻿/, '').split('\r\n')[0]).toBe(CSV_COLUMNS.join(','));
  expect(shows(tree, '1 item exportado.')).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
});

// Turns on Exportar para o Mercado Livre and checks the photo paths' switch hides, then exports: the share sheet gets
// the listings' CSV in Mercado Livre's columns, named after the day, a toast counts the listings and the dialog closes.
test('Mobile: Exportar para o Mercado Livre shares the listings CSV', async () => {
  answerList([ITEM]);
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  const onClose = jest.fn();
  const tree = await mount({ count: 1, onClose });
  await press(tree, 'Exportar para o Mercado Livre');
  expect(shows(tree, 'Incluir o caminho das fotos')).toBe(false);
  expect(shows(tree, 'Todas as páginas vão no arquivo, um anúncio por marca, nas palavras do Mercado Livre.')).toBe(true);
  await press(tree, 'Exportar');
  expect((fetch as jest.Mock).mock.calls.at(-1)[0]).toBe(`${apiUrl()}/items?status=low&sort=price&order=desc`);
  const { title, message } = share.mock.calls[0][0] as { title: string; message: string };
  expect(title).toMatch(/^mercado-livre-\d{4}-\d{2}-\d{2}\.csv$/);
  const [header, row] = message.replace(/^﻿/, '').split('\r\n');
  expect(header).toBe(MERCADO_LIVRE_COLUMNS.join(';'));
  expect(row.startsWith('Vela de ignição NGK BKR6E Volkswagen;Novo;NGK;BKR6E;BKR6E;;24;24,90;')).toBe(true);
  expect(shows(tree, '1 anúncio exportado.')).toBe(true);
  expect(onClose).toHaveBeenCalledTimes(1);
});

// Makes the items fail to come, and checks a toast says so, nothing is shared and the dialog stays open.
test('Mobile: a failed export says so and keeps the dialog open', async () => {
  (fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 500 });
  const share = jest.spyOn(Share, 'share');
  const onClose = jest.fn();
  const tree = await mount({ onClose });
  await press(tree, 'Exportar');
  expect(shows(tree, 'Não foi possível exportar os itens. Tente de novo.')).toBe(true);
  expect(share).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

// Exports while the server can't be reached and checks the toast says the export needs it, and nothing is shared.
test('Mobile: away from the server, the export says it needs it', async () => {
  (fetch as jest.Mock).mockRejectedValueOnce(new TypeError('Network request failed'));
  const share = jest.spyOn(Share, 'share');
  const tree = await mount({ offline: true });
  await press(tree, 'Exportar');
  expect(shows(tree, INVENTORY_NEEDS_SERVER['pt-BR'].export)).toBe(true);
  expect(share).not.toHaveBeenCalled();
});

// Opens the export with the whole inventory and then with an empty list, and checks it says which items go and, with
// none, can't export.
test('Mobile: the export says which items go, and has nothing to export from an empty list', async () => {
  const whole = await mount({ count: 40, narrowed: false });
  expect(shows(whole, 'Todos os 40 itens do estoque.')).toBe(true);
  const empty = await mount({ count: 0 });
  expect(shows(empty, 'Nenhum item na lista para exportar.')).toBe(true);
  expect(button(empty, 'Exportar').props.accessibilityState).toMatchObject({ disabled: true });
});

// With Excel chosen, the CSV's own choices leave and the sections of the whole stock show, counted, whatever the list
// holds; with none chosen there is nothing to export.
test('Mobile: the spreadsheet chooses among the sections of the whole stock', async () => {
  const tree = await mount({ count: 0 });
  expect(button(tree, 'Exportar').props.disabled).toBe(true);
  await press(tree, 'Excel (.xlsx)');
  expect(button(tree, 'Exportar').props.disabled).toBe(false);
  const shown = () => tree.root.findAll((n) => n.type === Text).map((n) => n.props.children);
  expect(shown()).toContain('2 seções · 2 itens · 24 peças');
  expect(shown()).not.toContain('Exportar para o Mercado Livre');
  await press(tree, 'Incluir as peças sem estoque');
  expect(shown()).toEqual(expect.arrayContaining(['1 seção · 1 item · 24 peças', '1 seção fica de fora: nenhuma peça dela tem estoque.']));
  await press(tree, 'Nenhuma');
  expect(button(tree, 'Exportar').props.disabled).toBe(true);
});

// Hands the share sheet the spreadsheet of the section chosen, named after the day, with its part and no other, made
// from the phone's copy, so also away from the server, and then closes.
test('Mobile: Exportar hands the spreadsheet to the share sheet', async () => {
  const onClose = jest.fn();
  const tree = await mount({ initial: new Set([sectionKey('A-3')]), offline: true, onClose });
  const asked = (fetch as jest.Mock).mock.calls.length;
  await press(tree, 'Excel (.xlsx)');
  await press(tree, 'Exportar');
  expect(SpreadsheetFile.share).toHaveBeenCalledTimes(1);
  const [name, base64] = SpreadsheetFile.share.mock.calls[0];
  expect(name).toMatch(/^estoque-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const stock = strFromU8(unzipSync(Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)))['xl/worksheets/sheet1.xml']);
  expect(stock).toContain('BKR6E');
  expect(stock).not.toContain('AM-501');
  expect((fetch as jest.Mock).mock.calls.length).toBe(asked);
  expect(onClose).toHaveBeenCalledTimes(1);
});

// When the file can't be written, a toast says so and the dialog stays open, ready to try again.
test('Mobile: a spreadsheet that fails says so and keeps the dialog open', async () => {
  const onClose = jest.fn();
  const tree = await mount({ onClose });
  await press(tree, 'Excel (.xlsx)');
  SpreadsheetFile.share.mockRejectedValueOnce(new Error('no room'));
  await press(tree, 'Exportar');
  expect(tree.root.findAll((n) => n.type === Text && n.props.children === 'Não foi possível exportar os itens. Tente de novo.').length).toBeGreaterThan(0);
  expect(onClose).not.toHaveBeenCalled();
  expect(button(tree, 'Exportar').props.disabled).toBe(false);
});
