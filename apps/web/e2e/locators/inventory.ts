import { test, type Locator, type Page } from "@playwright/test";
import { TABLE_CARD_BREAKPOINT } from "@apc/ui-spec/table";
import { COMMON_TEXTS, COMPONENT_TEXTS } from "@apc/domain/app-texts";
import { INVENTORY_SCREEN_TEXTS } from "@apc/domain/inventory-texts";
import { DEFAULT_LOCALE, type Locale } from "@apc/domain/locale";
import { dataTable, dialog, pagination } from "./common.ts";

// The Inventory tab: its toolbar and search, the list's states, and its dialogs (the item form and details, Manage
// lists, the filters, the import and the delete confirmation).

/**
 * One of the Inventory's other actions: an item of the desktop toolbar's "Mais ações" menu, or on a phone a row of the
 * "Mais ações" sheet the header's "⋯" opens. Its click opens the menu or the sheet first.
 * @param page The test's page.
 * @param name The action, e.g. "Importar Peças".
 * @returns The action, to click.
 */
function otherAction(page: Page, name: string, locale: Locale) {
  return {
    async click() {
      await page.getByRole("button", { name: COMMON_TEXTS[locale].moreActions }).click();
      await page.getByRole("menuitem", { name, exact: true }).or(page.getByRole("button", { name, exact: true })).click();
    },
  };
}

/**
 * An item's Editar or Excluir: its row's pencil or trash on the desktop, or on a phone the button of its details, which
 * open from its card first unless they already show.
 * @param page The test's page.
 * @param action "Editar" or "Excluir".
 * @param name The item's name.
 * @returns The action, to click.
 */
function itemAction(page: Page, action: "Editar" | "Excluir", name: string) {
  return {
    async click() {
      if ((page.viewportSize()?.width ?? 0) >= TABLE_CARD_BREAKPOINT) {
        await page.getByRole("button", { name: `${action} ${name}` }).click();
        return;
      }
      const details = itemDetails(page);
      if (!(await details.root.isVisible())) {
        await dataTable(page).rows.getByText(name, { exact: true }).click();
      }
      await (action === "Editar" ? details.edit : details.remove).click();
    },
  };
}

/**
 * The Inventory tab: its panel, toolbar, search, filters, counter, list states and pagination, and an item's row
 * buttons by the item's name.
 * @param page The test's page.
 * @returns The tab's elements.
 */
export function inventory(page: Page, locale: Locale = DEFAULT_LOCALE) {
  const body = page.getByTestId("inventory.inventory-tab.body");
  const texts = INVENTORY_SCREEN_TEXTS[locale];
  const components = COMPONENT_TEXTS[locale];
  const more = COMMON_TEXTS[locale].moreActions;
  return {
    // The panel holding the tab's body; panels nest, so the innermost is the last.
    panel: page.getByTestId("common.panel").filter({ has: body }).last(),
    body,
    table: page.getByRole("table", { name: texts.items }),
    toolbar: page.getByTestId("inventory.inventory-tab.toolbar"),
    searchBox: page.getByTestId("inventory.inventory-tab.search"),
    search: page.getByRole("searchbox", { name: texts.search }),
    clearSearch: page.getByRole("button", { name: components.textField.clearSearch }),
    // The toolbar's, and the empty list's when there is one.
    newItem: page.getByRole("button", { name: texts.newItem }),
    // Named "Filtros", then with the count of active filters, e.g. "Filtros, 1 ativo".
    filters: page.getByRole("button", { name: new RegExp(`^${components.filterMenu.title}`) }),
    // A phone's round Ordenar, named with the sort on, e.g. "Ordenar, Local (A → Z)".
    sort: page.getByRole("button", { name: new RegExp(`^${components.filterSheet.sort}(, .+)?$`) }),
    // The toolbar's, and the empty search's when there is one.
    clearFilters: page.getByRole("button", { name: texts.empty.clear }),
    // On a phone the chips name their counts in short: "Baixo · 5", "Esgotado · 4".
    lowStock: page.getByRole("button", { name: /^(Estoque baixo|Baixo · \d+)$/ }),
    outOfStock: page.getByRole("button", { name: /^Esgotado( · \d+)?$/ }),
    // Shows only while an item has a field to check.
    toCheck: page.getByRole("button", { name: /^A conferir( · \d+)?$/ }),
    // A phone's card: the stock status under its quantity ("un.", "Baixo", "Esgotado").
    status: (row: Locator) => row.getByTestId("inventory.inventory-tab.quantity.tag"),
    // The toolbar's "Mais ações" menu's, or on a phone the "⋯" sheet's, which opens first.
    manageLists: otherAction(page, texts.lists.title, locale),
    importParts: otherAction(page, texts.importItems, locale),
    exportParts: otherAction(page, texts.exportItems, locale),
    // The desktop toolbar's "Mais ações" menu trigger, or a phone's "⋯" in the header; the menu and the sheet they open.
    more: page.getByRole("button", { name: more }),
    moreMenu: page.getByRole("menu", { name: more }),
    moreSheet: dialog(page, more).root,
    count: page.getByTestId("inventory.inventory-tab.filters.count"),
    // The desktop's "Colunas" menu: its trigger, a column's switch and "Restaurar padrão".
    columns: page.getByRole("button", { name: "Colunas da tabela" }),
    column: (name: string) => page.getByRole("menuitemcheckbox", { name }),
    restoreColumns: page.getByRole("menuitem", { name: "Restaurar padrão" }),
    loadingRows: page.getByTestId("inventory.inventory-tab.loading.row"),
    loading: page.getByRole("status", { name: texts.loading }),
    failed: page.getByRole("alert").filter({ hasText: texts.error.title }),
    nothingFound: page.getByRole("heading", { name: texts.empty.notFound.title }),
    empty: page.getByRole("heading", { name: texts.empty.none.title }),
    // An item's name in its row, whose click opens the item's details.
    name: (name: string) => page.getByTestId("common.data-table.table.row").getByText(name, { exact: true }),
    // The row's pencil and trash, or on a phone the item's details' Editar and Excluir.
    edit: (name: string) => itemAction(page, "Editar", name),
    remove: (name: string) => itemAction(page, "Excluir", name),
    photos: (name: string) => page.getByRole("button", { name: texts.photos.view(name) }),
    pager: pagination(page, texts.pages),
    // A phone's list end once every item is in, in place of the pagination.
    listEnd: page.getByText(texts.end, { exact: true }),
  };
}

/**
 * The Inventory by section: the choice of the view, the section bar's chips, each section's block by its name and the
 * sections' names in order (a block's heading on the desktop, a row of the list on a phone), a phone's row that opens
 * a section, and a part's − and +, its quantity and its row, by the part ("Amortecedor AM-501").
 * @param page The test's page.
 * @param locale The language the page is in; Portuguese unless given.
 * @returns The view's elements.
 */
export function sectionView(page: Page, locale: Locale = DEFAULT_LOCALE) {
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections;
  return {
    list: page.getByRole("radio", { name: texts.list }),
    bySection: page.getByRole("radio", { name: texts.sections }),
    // A chip, by the section's name: "Seção 06, 5 itens".
    chip: (name: string) => page.getByRole("button", { name: new RegExp(`^${name}, \\d+ ite`) }),
    section: (name: string) => page.getByRole("region", { name, exact: true }),
    names: page.getByRole("heading", { level: 3 }).or(page.getByTestId("inventory.section-view.list.row.text.name")),
    counts: page.getByTestId("inventory.section-view.blocks.block.header.counts").or(page.getByTestId("inventory.section-view.counts")),
    summary: page.getByTestId("inventory.section-view.bar.summary"),
    // A phone's row of a section, which opens it as a screen of its own.
    open: (name: string) => page.getByTestId("inventory.section-view.list.row").filter({ has: page.getByText(name, { exact: true }) }),
    decrease: (part: string) => page.getByRole("button", { name: texts.decrease(part) }),
    increase: (part: string) => page.getByRole("button", { name: texts.increase(part) }),
    // The number between them; on a phone, followed by "un.".
    quantity: (part: string) =>
      page.getByTestId("inventory.section-view.blocks.block.steps").filter({ has: page.getByRole("button", { name: texts.increase(part) }) }).getByTestId("inventory.section-view.blocks.block.steps.amount"),
    row: (part: string) => page.getByTestId("common.data-table.table.row").filter({ has: page.getByRole("button", { name: texts.increase(part) }) }),
    // A section's own print button: on its header, or in the footer of the section a phone has open.
    print: (name: string) => page.getByRole("button", { name: texts.cards.printSection(name), exact: true }),
    printOpen: page.getByRole("button", { name: texts.cards.printOne }),
  };
}

/**
 * The "Exportar Peças" dialog: its formats, and the sections the spreadsheet takes, by their names.
 * @param page The test's page.
 * @param locale The language the page is in; Portuguese unless given.
 * @returns The dialog's elements.
 */
export function exportDialog(page: Page, locale: Locale = DEFAULT_LOCALE) {
  const texts = INVENTORY_SCREEN_TEXTS[locale];
  const { root } = dialog(page, texts.exportItems);
  return {
    root,
    spreadsheet: root.getByRole("radio", { name: texts.export.formats.spreadsheet }),
    none: root.getByRole("button", { name: texts.sections.none }),
    section: (name: string) => root.getByRole("checkbox", { name: new RegExp(`^${name}, \\d+ ite`) }),
    submit: root.getByRole("button", { name: texts.export.submit }),
  };
}

/**
 * The sections printed as cards: the "Imprimir cartões" dialog, a phone's sheet, and the print page, which is out of
 * sight on screen: its sheets, its cards, and, within a card or the page, the sections' names, the codes and the blank
 * rows.
 * @param page The test's page.
 * @returns The dialog's and the print page's elements.
 */
export function printCards(page: Page, locale: Locale = DEFAULT_LOCALE) {
  const texts = INVENTORY_SCREEN_TEXTS[locale].sections;
  const { root } = dialog(page, texts.cards.print);
  return {
    open: otherAction(page, texts.cards.print, locale),
    root,
    // The sections chosen, and one by its name: "Seção 06, 5 itens".
    chosen: root.getByRole("checkbox", { checked: true }),
    section: (name: string) => root.getByRole("checkbox", { name: new RegExp(`^${name}, \\d+ ite`) }),
    none: root.getByRole("button", { name: texts.none }),
    submit: root.getByRole("button", { name: texts.cards.submit }),
    saved: page.getByText(texts.cards.saved),
    sheets: page.getByTestId("inventory.section-sheets.sheet"),
    cards: page.getByTestId("inventory.section-sheets.sheet.cards.card"),
    names: (within: Page | Locator) => within.getByTestId("inventory.section-sheets.sheet.cards.card.header.name"),
    codes: (within: Page | Locator) => within.getByTestId("inventory.section-sheets.sheet.cards.card.table.cell").and(page.locator(":nth-child(4)")),
    blanks: (within: Page | Locator) => within.locator("tr").filter({ has: page.getByTestId("inventory.section-sheets.sheet.cards.card.table.blank") }),
  };
}

/**
 * The photo picker a brand's "Usar fotos de outra peça" opens: its search, an item found by its name, a photo by its
 * name ("Foto 1 de Filtro de óleo · Mann"), its count and its "Usar n fotos".
 * @param page The test's page.
 * @returns The picker's elements.
 */
export function photoPicker(page: Page) {
  const { root } = dialog(page, "Usar fotos de outra peça");
  return {
    root,
    search: root.getByRole("searchbox", { name: "Código da peça" }),
    item: (name: string) => root.getByRole("button").filter({ hasText: name }),
    photo: (name: string) => root.getByRole("checkbox", { name }),
    count: root.getByRole("status"),
    use: root.getByRole("button", { name: /^Usar \d+ fotos?$/ }),
  };
}

/**
 * The item form, "Novo item" or "Editar item": its fields, its photos and its buttons. On a phone an item's edit is
 * titled with the item's name, so it is found by its Salvar alterações; its × stands for Cancelar, and its vehicles
 * are chips, a new one added from "Adicionar veículo" and its Adicionar.
 * @param page The test's page.
 * @param title The form's title.
 * @returns The form's elements.
 */
export function itemForm(page: Page, title: "Novo item" | "Editar item") {
  const phone = (page.viewportSize()?.width ?? 0) < TABLE_CARD_BREAKPOINT;
  const root =
    phone && title === "Editar item"
      ? page.getByRole("dialog").filter({ has: page.getByRole("button", { name: "Salvar alterações" }) })
      : dialog(page, title).root;
  const close = root.getByRole("button", { name: "Fechar" }).first();
  return {
    root,
    close,
    code: root.getByLabel("Código da peça"),
    name: root.getByLabel("Nome"),
    category: root.getByRole("combobox", { name: "Categoria" }),
    description: root.getByLabel("Descrição curta"),
    material: root.getByLabel("Material"),
    partBrand: root.getByRole("combobox", { name: "Marca da peça" }),
    vehicleBrand: root.getByRole("combobox", { name: "Marca do veículo" }),
    vehicleModel: root.getByRole("combobox", { name: "Modelo do veículo" }),
    generation: root.getByRole("combobox", { name: "Geração" }),
    version: root.getByRole("combobox", { name: "Versão", exact: true }),
    addVehicle: root.getByRole("button", { name: "Adicionar veículo" }),
    // A phone's Adicionar, which makes the new vehicle a chip.
    confirmVehicle: root.getByRole("group", { name: "Novo veículo" }).getByRole("button", { name: "Adicionar", exact: true }),
    // A phone's chip of a vehicle, e.g. "Volkswagen Gol".
    vehicle: (name: string) => root.getByRole("group", { name: "Veículos", exact: true }).getByRole("listitem").filter({ hasText: name }),
    position: (name: string) => root.getByRole("radiogroup", { name: "Posição" }).getByRole("radio", { name, exact: true }),
    side: (name: string) => root.getByRole("radiogroup", { name: "Lado" }).getByRole("radio", { name, exact: true }),
    // A phone's minimum: the number between the − and the +.
    minimum: root.getByRole("textbox", { name: "Quantidade mínima" }),
    raiseMinimum: root.getByRole("button", { name: "Aumentar" }),
    addBrand: root.getByRole("button", { name: "Adicionar marca" }),
    brand: (number: number) => root.getByRole("group", { name: `Marca ${number}`, exact: true }),
    unitPrice: root.getByLabel("Valor unitário (R$)"),
    quantity: root.getByLabel("Quantidade", { exact: true }),
    location: root.getByLabel("Local"),
    photos: root.getByRole("img", { name: /^Foto \d/ }),
    removePhoto: (number: number) => root.getByRole("button", { name: `Remover foto ${number}` }),
    // A brand's "Usar fotos de outra peça", which opens the photo picker.
    pickPhotos: root.getByRole("button", { name: /^Usar fotos de outra peça/ }),
    // The drop area's file input, or a phone's Galeria.
    photoFile: root.getByTestId("common.image-upload.drop.input").or(root.getByLabel("Galeria", { exact: true })),
    // "Salvar", "Salvar item" on a phone, or "Salvar alterações" for an item's edit.
    save: root.getByRole("button", { name: "Salvar" }),
    cancel: phone ? close : root.getByRole("button", { name: "Cancelar" }),
  };
}

/** The fields fillItem types: the ones a new item needs. */
type NewItem = { code: string; name: string; category: string; partBrand: string; vehicleBrand: string; unitPrice: string };

/**
 * Types an item's required fields in the item form, as the user writes them; the names are typed, not picked. On a
 * phone the vehicle's brand is typed in a new vehicle, made a chip with Adicionar once its list is closed.
 * @param page The test's page, with the form open.
 * @param title The form's title.
 * @param item The fields to type.
 */
export async function fillItem(page: Page, title: "Novo item" | "Editar item", item: NewItem) {
  await test.step(
    `Fill in ${item.code} in ${title}`,
    async () => {
      const form = itemForm(page, title);
      await form.code.fill(item.code);
      await form.name.fill(item.name);
      await form.category.fill(item.category);
      await form.partBrand.fill(item.partBrand);
      if ((page.viewportSize()?.width ?? 0) < TABLE_CARD_BREAKPOINT) {
        await form.addVehicle.click();
        await form.vehicleBrand.fill(item.vehicleBrand);
        await form.vehicleBrand.press("Escape");
        await form.confirmVehicle.click();
      } else {
        await form.vehicleBrand.fill(item.vehicleBrand);
      }
      await form.unitPrice.fill(item.unitPrice);
    },
    { box: true },
  );
}

/**
 * An item's details, opened from its row: its fields by group name and its buttons.
 * @param page The test's page.
 * @returns The details' elements.
 */
export function itemDetails(page: Page) {
  const { root, closeText } = dialog(page, "Detalhes do item");
  return {
    root,
    closeText,
    field: (name: string) => root.getByRole("group", { name, exact: true }),
    edit: root.getByRole("button", { name: "Editar" }),
    duplicate: root.getByRole("button", { name: "Duplicar" }),
    // A phone's red round Excluir, at the top right.
    remove: root.getByRole("button", { name: "Excluir item" }),
    // A phone's ←, in place of the × and Fechar.
    back: root.getByRole("button", { name: "Voltar ao estoque" }),
  };
}

/**
 * The fields of an item still to check: the line under its name in the list that names them, and in its details each
 * one's "Conferir" mark and its "Conferido".
 * @param page The test's page.
 * @returns The line, by the item's name; the marks; and a "Conferido", by the field's name.
 */
export function itemChecks(page: Page, locale: Locale = DEFAULT_LOCALE) {
  const texts = INVENTORY_SCREEN_TEXTS[locale].checks;
  const { root } = itemDetails(page);
  return {
    note: (name: string) => dataTable(page).rows.filter({ hasText: name }).getByTestId("common.table-title.check"),
    marks: root.getByTestId("common.check-mark"),
    confirm: (field: string) => root.getByRole("button", { name: texts.confirmField(field) }),
  };
}

/**
 * The confirmation before an item is deleted.
 * @param page The test's page.
 * @returns The dialog and its buttons.
 */
export function deleteDialog(page: Page) {
  const { root, button } = dialog(page, "Excluir item?");
  return {
    root,
    confirm: button("Excluir"),
    cancel: button("Cancelar"),
  };
}

/**
 * Deletes an item from its row's trash button and confirms.
 * @param page The test's page.
 * @param name The item's name.
 */
export async function deleteItem(page: Page, name: string) {
  await test.step(
    `Delete ${name}`,
    async () => {
      await inventory(page).remove(name).click();
      await deleteDialog(page).confirm.click();
    },
    { box: true },
  );
}

/**
 * Manage lists: its sections by name, e.g. "Categorias", an entry's buttons and rename field, and the notice that an
 * entry in use can't be deleted.
 * @param page The test's page.
 * @returns The dialog's elements.
 */
export function manageLists(page: Page) {
  const { root, close, closeText } = dialog(page, "Gerenciar listas");
  const section = (name: string) => root.getByRole("region", { name });
  const inUse = page.getByRole("dialog", { name: "Não é possível excluir" });
  return {
    root,
    close,
    closeText,
    section,
    remove: (name: string, entry: string) => section(name).getByRole("button", { name: `Excluir ${entry}` }),
    rename: (name: string, entry: string) => section(name).getByRole("button", { name: `Renomear ${entry}` }),
    newName: (entry: string) => root.getByLabel(`Novo nome de “${entry}”`),
    inUse,
    showItems: inUse.getByRole("button", { name: "Ver itens" }),
  };
}

/**
 * The Filtros menu, or on a phone the "Filtrar e ordenar" sheet: a field by name (the desktop's select, or the sheet's
 * row that opens its options, named with its choice), the desktop's chips, the sheet's segments, "Ordenar por",
 * "Limpar" and the button that applies ("Aplicar", or "Ver n itens").
 * @param page The test's page.
 * @returns The menu's elements.
 */
export function filtersMenu(page: Page) {
  const root = page.getByRole("dialog", { name: /^(Filtros do estoque|Filtrar e ordenar)$/ });
  return {
    root,
    field: (name: string) => root.getByRole("combobox", { name }).or(root.getByRole("button", { name: new RegExp(`^${name} `) })),
    chip: (name: string) => root.getByRole("button", { name }),
    segment: (group: string, name: string) => root.getByRole("radiogroup", { name: group }).getByRole("radio", { name }),
    sort: root.getByRole("button", { name: /^Ordenar por / }),
    clear: root.getByRole("button", { name: "Limpar", exact: true }),
    apply: root.getByRole("button", { name: /^(Aplicar|Ver \d+ ite(m|ns))$/ }),
  };
}

/**
 * The CSV import: the file field, the preview's rows and the button that imports.
 * @param page The test's page.
 * @returns The dialog's elements.
 */
export function importDialog(page: Page) {
  const root = page.getByRole("dialog", { name: "Importar Peças" });
  return {
    root,
    file: root.getByLabel("Arquivo CSV"),
    template: root.getByRole("button", { name: "Baixar modelo" }),
    rows: root.getByTestId("inventory.import-items-dialog.preview.row"),
    submit: (count: number) => root.getByRole("button", { name: `Importar ${count} itens` }),
  };
}
