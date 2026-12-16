/**
 * @format
 */

import React from 'react';
import { NativeModules, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { NO_LOCATION_KEY, sectionKey } from '@apc/domain/item-sections';
import type { Item } from '@apc/domain/items';
import type { Locale } from '@apc/domain/locale';
import { testItem } from '@apc/domain/test-items';
import { MODES, STYLES, THEME_STORAGE_KEYS, themes, type Mode, type Style } from '@apc/tokens/theme';
import { MIN_TOUCH_TARGET, MOBILE_DESIGN_HEIGHT, MOBILE_DESIGN_WIDTH } from '@apc/ui-spec/screens';
import { LocaleContext } from '../../../app/locale';
import { themeStorage, ThemeProvider } from '../../../app/theme';
import { ToastProvider } from '../../../components/Toast';
import type { PdfMark } from './pdfFile';
import { PrintCardsDialog } from './PrintCardsDialog';

/** What a test changes of the sheet. */
type Given = { stock?: Item[]; initial?: ReadonlySet<string>; onClose?: () => void; style?: Style; mode?: Mode; locale?: Locale };

/** The trees each test renders, unmounted after it so a toast's timer doesn't outlive it. */
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
/** The native side that writes and shares the PDF, as the setup stands in for it. */
const { PdfFile } = NativeModules as { PdfFile: { share: jest.Mock<Promise<void>, [string, PdfMark[][]]> } };
/** A phone's screen with no notch. */
const SAFE_AREA = { frame: { x: 0, y: 0, width: MOBILE_DESIGN_WIDTH, height: MOBILE_DESIGN_HEIGHT }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
/** The test stock: two rows in Seção 02, one of them with no stock, one with no stock in Seção 10, one with no location. */
const STOCK: Item[] = [
  part(1, 'Pastilha de freio', 'BP-1020', 'Seção 02', 4),
  part(2, 'Filtro de óleo', 'W 712/95', 'Seção 02', 0),
  part(3, 'Amortecedor', 'AM-501', 'Seção 10', 0),
  part(4, 'Vela de ignição', 'BPR6ES', null, 12),
];

/**
 * Lists the sections, as a screen reader reads them.
 * @param tree The rendered tree.
 * @returns Each one's name and whether it is chosen.
 */
function boxes(tree: ReactTestRenderer.ReactTestRenderer): [string, boolean][] {
  return tree.root
    .findAll((n) => n.props.accessibilityRole === 'checkbox' && typeof n.props.onPress === 'function')
    .map((box) => [box.props.accessibilityLabel, box.props.accessibilityState.checked]);
}

/**
 * Renders the sheet open, inside the app's providers, and waits for the theme to load.
 * @param given What the test changes of it.
 * @returns The rendered tree.
 */
async function mount({ stock = STOCK, initial, onClose = () => {}, style = 'eighties', mode = 'night', locale = 'pt-BR' }: Given = {}) {
  await themeStorage.setMany({ [THEME_STORAGE_KEYS.style]: style, [THEME_STORAGE_KEYS.mode]: mode });
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <ThemeProvider>
          <LocaleContext.Provider value={{ locale, setLocale: () => {} }}>
            <ToastProvider>
              <PrintCardsDialog open stock={stock} initial={initial ?? null} onClose={onClose} />
            </ToastProvider>
          </LocaleContext.Provider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  mounted.push(tree!);
  return tree!;
}

/**
 * Makes an item of one brand.
 * @param id A number for its id.
 * @param name Its name.
 * @param code Its code.
 * @param location Its location.
 * @param quantity Its quantity.
 * @returns The item.
 */
function part(id: number, name: string, code: string, location: string | null, quantity: number): Item {
  return testItem({ id: `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`, name, code, location, quantity });
}

/**
 * Presses the pressable with an accessible name or visible text.
 * @param tree The rendered tree.
 * @param name The accessible name, or the text inside.
 */
async function press(tree: ReactTestRenderer.ReactTestRenderer, name: string) {
  await ReactTestRenderer.act(async () => pressable(tree, name).props.onPress());
}

/**
 * Finds the pressable with an accessible name or visible text.
 * @param tree The rendered tree.
 * @param name The accessible name, or the text inside.
 * @returns The pressable.
 */
function pressable(tree: ReactTestRenderer.ReactTestRenderer, name: string): ReactTestRenderer.ReactTestInstance {
  return tree.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityRole !== undefined &&
      (n.props.accessibilityLabel === name || n.findAll((c) => c.type === Text && c.props.children === name).length > 0),
  )[0];
}

/**
 * Tells whether a text shows anywhere in the tree.
 * @param tree The rendered tree.
 * @param text The text.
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
  PdfFile.share.mockReset().mockResolvedValue(undefined);
});

// Every section of the stock is listed with its count and chosen, the one with no location too, and what will be
// printed is counted; a section turned off leaves the counts. "Nenhuma" leaves nothing to print, which the sheet says
// and Gerar PDF can't be pressed, and "Todas" chooses them all again.
test('Mobile: the print sheet lists every section and counts what is printed', async () => {
  const tree = await mount();
  expect(boxes(tree)).toEqual([
    ['Seção 02, 2 itens', true],
    ['Seção 10, 1 item', true],
    ['Sem local, 1 item', true],
  ]);
  expect(shows(tree, '3 cartões · 4 itens · 16 peças · cerca de 1 folha')).toBe(true);
  await press(tree, 'Seção 02, 2 itens');
  expect(shows(tree, '2 cartões · 2 itens · 12 peças · cerca de 1 folha')).toBe(true);
  await press(tree, 'Nenhuma');
  expect(shows(tree, 'Escolha ao menos uma seção.')).toBe(true);
  expect(pressable(tree, 'Gerar PDF').props.disabled).toBe(true);
  await press(tree, 'Todas');
  expect(boxes(tree).every(([, checked]) => checked)).toBe(true);
  expect(pressable(tree, 'Gerar PDF').props.disabled).toBe(false);
});

// With the switch off, the parts with no stock leave the counts, and a section left with none gets no card, which the
// sheet says; with only that section chosen there is nothing to print.
test('Mobile: the parts out of stock can be left out of the cards', async () => {
  const tree = await mount();
  await press(tree, 'Incluir as peças sem estoque');
  expect(shows(tree, '2 cartões · 2 itens · 16 peças · cerca de 1 folha')).toBe(true);
  expect(shows(tree, '1 seção fica sem cartão: nenhuma peça dela tem estoque.')).toBe(true);
  await press(tree, 'Nenhuma');
  await press(tree, 'Seção 10, 0 itens');
  expect(pressable(tree, 'Gerar PDF').props.disabled).toBe(true);
});

// Gerar PDF hands the share sheet the cards of the sections chosen, and only them, in a file named after the day, and
// then closes.
test('Mobile: Gerar PDF hands the chosen cards to the share sheet', async () => {
  const onClose = jest.fn();
  const tree = await mount({ initial: new Set([sectionKey('Seção 02'), NO_LOCATION_KEY]), onClose });
  expect(boxes(tree).map(([, checked]) => checked)).toEqual([true, false, true]);
  await press(tree, 'Gerar PDF');
  expect(PdfFile.share).toHaveBeenCalledTimes(1);
  const [name, pages] = PdfFile.share.mock.calls[0];
  expect(name).toMatch(/^cartoes-estoque-\d{4}-\d{2}-\d{2}\.pdf$/);
  const written = pages.flat().flatMap((mark) => ('text' in mark ? [mark.text] : []));
  expect(written).toEqual(expect.arrayContaining(['2 seções, de Seção 02 a Sem local', 'W 712/95', 'BP-1020', 'BPR6ES']));
  expect(written).not.toContain('AM-501');
  expect(onClose).toHaveBeenCalledTimes(1);
});

// When the file can't be written, a toast says so and the sheet stays open, ready to try again.
test('Mobile: a PDF that fails says so and keeps the print sheet open', async () => {
  const onClose = jest.fn();
  const tree = await mount({ onClose });
  PdfFile.share.mockRejectedValueOnce(new Error('no room'));
  await press(tree, 'Gerar PDF');
  expect(shows(tree, 'Não deu para gerar o PDF. Tente de novo.')).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
  expect(pressable(tree, 'Gerar PDF').props.disabled).toBe(false);
});

// With no part in stock there is nothing to choose, which the sheet says, in English here, and nothing to print.
test('Mobile: the print sheet says when there is nothing in stock', async () => {
  const tree = await mount({ stock: [], locale: 'en-US' });
  expect(shows(tree, 'There are no parts in the inventory to print yet.')).toBe(true);
  expect(boxes(tree)).toEqual([]);
  expect(pressable(tree, 'Make PDF').props.disabled).toBe(true);
});

for (const style of STYLES) {
  for (const mode of MODES) {
    // In each style and mode a section chosen is framed in the accent, its row is tall enough for a finger, and so is
    // every other control of the sheet.
    test(`Mobile: the print sheet follows the ${style}/${mode} theme`, async () => {
      const tree = await mount({ style, mode, initial: new Set([NO_LOCATION_KEY]) });
      const frame = (name: string) => StyleSheet.flatten(pressable(tree, name).props.style({ pressed: false }));
      const { accent } = themes[style][mode].colors;
      expect(frame('Sem local, 1 item')).toMatchObject({ borderColor: accent, minHeight: 56 });
      expect(frame('Seção 02, 2 itens').borderColor).not.toBe(accent);
      for (const name of ['Todas', 'Nenhuma', 'Gerar PDF']) {
        expect(frame(name).minHeight).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
      }
    });
  }
}
