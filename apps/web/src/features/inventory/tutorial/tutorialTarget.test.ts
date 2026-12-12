import { COMMON_TEXTS, COMPONENT_TEXTS } from '@apc/domain/app-texts'
import type { TutorialTarget } from '@apc/domain/inventory-tutorial'
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts'
import { LOCALES, type Locale } from '@apc/domain/locale'
import { afterEach, expect, test } from 'vitest'
import { tutorialTarget } from './tutorialTarget.ts'

// Where the Inventory tutorial finds each part it points at, over pages built as the Inventory tab draws them: the
// buttons and fields marked with data-tour, the Filtros menu and a phone's filter sheet, and the test item's row and
// its buttons, named in the language chosen; and nothing, for a part that isn't on the page.

/** The test item's part code and name, as the tutorial creates it. */
const CODE = 'TUTORIAL-1'
const NAME = 'Item de teste'

/**
 * Puts a page in the document.
 * @param html The page.
 */
function page(html: string) {
  document.body.innerHTML = html
}

/**
 * Finds an element of the page by its test id.
 * @param id The test id.
 * @returns The element.
 */
function byId(id: string): Element {
  return document.querySelector(`[data-testid="${id}"]`)!
}

/**
 * Finds a part of the page in Portuguese, with the test item's code and name.
 * @param name The part.
 * @param locale The language the page is in.
 * @returns The element, or null.
 */
function find(name: TutorialTarget, locale: Locale = 'pt-BR'): Element | null {
  return tutorialTarget(name, CODE, NAME, locale)
}

afterEach(() => {
  document.body.innerHTML = ''
})

// The marked buttons are found by their mark, the search by the box around its field, and Filtros by its mark.
test('Web: the tutorial finds the buttons marked for it, and the search’s box', () => {
  page(`
    <button data-tour="new-item" data-testid="new">Novo item</button>
    <div data-testid="search-box"><input data-tour="search" /></div>
    <button data-tour="filters" data-testid="filters">Filtros</button>
    <button data-tour="form-save" data-testid="save">Salvar</button>
    <button data-tour="form-edit" data-testid="edit">Editar</button>
    <button data-tour="form-delete" data-testid="delete">Excluir</button>
    <button data-tour="confirm-delete" data-testid="confirm">Excluir</button>
  `)
  expect(find('new')).toBe(byId('new'))
  expect(find('search')).toBe(byId('search-box'))
  expect(find('filters')).toBe(byId('filters'))
  expect(find('form-save')).toBe(byId('save'))
  expect(find('form-edit')).toBe(byId('edit'))
  expect(find('form-delete')).toBe(byId('delete'))
  expect(find('confirm-delete')).toBe(byId('confirm'))
})

// The form's fields are pointed at with their label: the grid around the field marked for the tutorial.
test('Web: the tutorial finds the form’s fields with their labels', () => {
  page(`
    <div class="grid" data-testid="code"><label>Código da peça</label><input data-tour="form-code" /></div>
    <div class="grid" data-testid="name"><label>Nome</label><input data-tour="form-name" /></div>
    <div class="grid" data-testid="quantity"><label>Quantidade</label><input data-tour="form-quantity" /></div>
  `)
  expect(find('form-identity')).toBe(byId('code'))
  expect(find('form-name')).toBe(byId('name'))
  expect(find('form-stock')).toBe(byId('quantity'))
  expect(find('form-quantity')).toBe(byId('quantity'))
})

// On a phone Filtros is the button that opens the filter sheet, and the panel is the sheet's "Ver itens", as the
// sheet fills the screen; on the desktop the panel is the Filtros menu, named in the language chosen.
test('Web: the tutorial finds the filters, as a menu or a phone’s sheet', () => {
  page(`
    <button aria-haspopup="dialog" aria-controls="sheet" data-testid="filters">Filtros</button>
    <dialog open id="sheet"><button>Limpar</button><button data-testid="show">${COMPONENT_TEXTS['pt-BR'].filterSheet.show(12)}</button></dialog>
  `)
  expect(find('filters')).toBe(byId('filters'))
  expect(find('filter-panel')).toBe(byId('show'))

  for (const locale of LOCALES) {
    page(`<div role="dialog" aria-label="${INVENTORY_SCREEN_TEXTS[locale].filters}" data-testid="menu"></div>`)
    expect(find('filter-panel', locale)).toBe(byId('menu'))
  }
})

// The test item's row is found by its code, among the others, and its pencil and trash by their names in each
// language.
test('Web: the tutorial finds the test item’s row and its buttons in each language', () => {
  for (const locale of LOCALES) {
    const common = COMMON_TEXTS[locale]
    page(`
      <table><tbody>
        <tr><td>Outro item</td><td>W 712</td></tr>
        <tr data-testid="row"><td>${NAME}</td><td>${CODE}</td>
          <td><button aria-label="${common.editNamed(NAME)}" data-testid="pencil"></button>
          <button aria-label="${common.deleteNamed(NAME)}" data-testid="trash"></button></td></tr>
      </tbody></table>
    `)
    expect(find('row', locale)).toBe(byId('row'))
    expect(find('pencil', locale)).toBe(byId('pencil'))
    expect(find('trash', locale)).toBe(byId('trash'))
  }
})

// A part that isn't on the page, such as the row before the test item is created or the form before it opens, is
// nothing to point at.
test('Web: the tutorial finds nothing for a part that isn’t on the page', () => {
  page('<table><tbody><tr><td>Outro item</td><td>W 712</td></tr></tbody></table>')
  const parts: TutorialTarget[] = [
    'new',
    'search',
    'filters',
    'filter-panel',
    'form-identity',
    'form-name',
    'form-stock',
    'form-quantity',
    'form-save',
    'row',
    'pencil',
    'trash',
  ]
  for (const part of parts) {
    expect(find(part), part).toBeNull()
  }
  expect(tutorialTarget('pencil', CODE, undefined, 'pt-BR')).toBeNull()
})
