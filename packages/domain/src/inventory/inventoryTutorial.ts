import { catalog, type Locale } from "../platform/locale/locale.ts";
import type { FilterValues } from "../platform/query/listQuery.ts";
import { EMPTY_ITEM_FILTERS } from "./itemFilters.ts";
import { formValue, itemFormOf, parsePrice, withFormValues, type FormField, type ItemForm } from "./itemForm.ts";
import { matchesSearch, optionKey, type Item } from "./items.ts";

// The Inventory tutorial, shared by web and mobile: a guided tour in three parts that creates a test item, finds it
// with the search and the filters, edits it (to a low, then an out-of-stock row) and deletes it. Each platform
// describes its screen (what is open, the items, the search and filters, where each part of the screen is) and the
// actions "Fazer por mim" takes; the steps here say when each one is done, where to go back when the user leaves
// one, and what to do for them. The test item is opened from its row, into its details (a click on an item of one
// brand opens them), and edited from there. Each part is a tutorial of its own (INVENTORY_TUTORIALS, listed by
// @apc/domain/tutorials), run alone from the user menu's Tutoriais, each starting where the one before it leaves the test
// item, or on through the next ones: by itself the first time, from the first part, ending on "Pronto!".
// The test item has one brand and one vehicle, so its fields are named flat: the item's, its brand's or its vehicle's.
// On a phone (the web below `card:`, and the app) the steps name what the phone layout shows: the round +, the funnel,
// the choices in full words and "Ver itens", the filters leaving out the category, whose row the card covers; and as
// its cards have no pencil or trash, the second edit and the delete point at the test item's card, then at Editar or
// Excluir item in its details.

/** The fields of each filling step of part 1. */
const FILL_FIELDS: Record<"identity" | "stock", FormField[]> = {
  identity: ["code", "name", "category", "partBrand", "vehicleBrand", "vehicleModel"],
  stock: ["quantity", "minQuantity", "position", "side", "color", "location", "price"],
};
/** The tutorials the tour is made of, one per part, in order: part 1 is "inventory-add". */
export const INVENTORY_TUTORIALS = ["inventory-add", "inventory-search", "inventory-edit"] as const;
/** Names of the tutorial's parts, for the card header. */
export const INVENTORY_TUTORIAL_PARTS = catalog<readonly string[]>(
  ["Cadastrar um item", "Procurar e filtrar", "Editar e excluir"],
  ["Add an item", "Search and filter", "Edit and delete"],
);
/**
 * Where localStorage (web) and AsyncStorage (mobile) used to tell the tutorial was shown on the device. It is now kept
 * on the user (SessionUser.inventoryTutorialSeen), and the apps remove this old key.
 */
export const INVENTORY_TUTORIAL_STORAGE_KEY = "apc-inventory-tutorial-seen";
/** The title, text and part of each step. */
const STEP_TEXTS = catalog<Record<TutorialStepId, { part?: number; title: string; text: string }>>(
  {
    new: { part: 1, title: "Abra o cadastro", text: "Clique em Novo item para cadastrar uma peça de teste." },
    identity: {
      part: 1,
      title: "Diga que peça é",
      text: "Preencha o código TUTORIAL-001, o nome “Item de teste do tutorial”, a categoria Motor, a marca Bosch e o veículo Volkswagen Gol. Use “+ Criar” para um nome que ainda não existe.",
    },
    stock: {
      part: 1,
      title: "Diga onde e quantas",
      text: "Quantidade 5, mínima 2, posição D, lado LD, cor PRETO, local T-1 e valor 49,90. A foto é opcional.",
    },
    save: { part: 1, title: "Salve o item", text: "Clique em Salvar. O item novo aparece no topo da lista." },
    search: { part: 2, title: "Procure pelo nome", text: "Digite “tutorial” na busca: a lista fica só com o que combina." },
    filters: { part: 2, title: "Abra os filtros", text: "Clique em Filtros para filtrar por mais de um campo de uma vez." },
    filter: {
      part: 2,
      title: "Filtre o estoque",
      text: "Escolha a categoria Motor, a marca da peça Bosch, a posição D e a cor PRETO, e clique em Aplicar.",
    },
    found: { part: 2, title: "Achou", text: "A busca e os filtros juntos deixaram na lista o item de teste." },
    details: { part: 3, title: "Abra o item", text: "Clique na linha do item de teste para ver os detalhes dele." },
    unlock: { part: 3, title: "Libere a edição", text: "Os detalhes só mostram o item. Clique em Editar para liberar os campos." },
    rename: {
      part: 3,
      title: "Mude o nome e a quantidade",
      text: "Mude o nome para “Item de teste do tutorial editado” e a quantidade para 1, abaixo da mínima.",
    },
    "save-low": { part: 3, title: "Salve as alterações", text: "Clique em Salvar alterações." },
    low: { part: 3, title: "Estoque baixo", text: "Na quantidade mínima ou abaixo, a linha fica marcada como estoque baixo." },
    pencil: { part: 3, title: "Edite pelo lápis", text: "Agora clique no lápis: ele abre direto a edição, sem os detalhes." },
    zero: { part: 3, title: "Zere a quantidade", text: "Mude a quantidade para 0 e clique em Salvar alterações." },
    out: { part: 3, title: "Esgotado", text: "Sem nenhuma unidade, a linha fica marcada como esgotada." },
    delete: { part: 3, title: "Exclua o item", text: "Clique na lixeira do item de teste." },
    confirm: { part: 3, title: "Confirme", text: "Clique em Excluir. O item sai do estoque." },
    end: {
      title: "Pronto!",
      text: "Você cadastrou, encontrou, editou e excluiu um item. Para rever este tutorial, abra o menu do usuário.",
    },
  },
  {
    new: { part: 1, title: "Open the form", text: "Click New item to add a test part." },
    identity: {
      part: 1,
      title: "Say which part it is",
      text: "Fill in the code TUTORIAL-001, the name “Item de teste do tutorial”, the category Motor, the brand Bosch and the vehicle Volkswagen Gol. Use “+ Create” for a name that doesn't exist yet.",
    },
    stock: {
      part: 1,
      title: "Say where and how many",
      text: "Quantity 5, minimum 2, position D, side LD, color PRETO, location T-1 and price 49,90. The photo is optional.",
    },
    save: { part: 1, title: "Save the item", text: "Click Save. The new item shows at the top of the list." },
    search: { part: 2, title: "Search by name", text: "Type “tutorial” in the search: the list keeps only what matches." },
    filters: { part: 2, title: "Open the filters", text: "Click Filters to filter by more than one field at once." },
    filter: {
      part: 2,
      title: "Filter the stock",
      text: "Choose the category Motor, the part brand Bosch, the position D and the color PRETO, and click Apply.",
    },
    found: { part: 2, title: "Found it", text: "The search and the filters together left the test item on the list." },
    details: { part: 3, title: "Open the item", text: "Click the test item's row to see its details." },
    unlock: { part: 3, title: "Unlock editing", text: "The details only show the item. Click Edit to unlock the fields." },
    rename: {
      part: 3,
      title: "Change the name and the quantity",
      text: "Change the name to “Item de teste do tutorial editado” and the quantity to 1, below the minimum.",
    },
    "save-low": { part: 3, title: "Save the changes", text: "Click Save changes." },
    low: { part: 3, title: "Low stock", text: "At the minimum quantity or below, the row is marked as low stock." },
    pencil: { part: 3, title: "Edit with the pencil", text: "Now click the pencil: it opens editing straight away, without the details." },
    zero: { part: 3, title: "Zero the quantity", text: "Change the quantity to 0 and click Save changes." },
    out: { part: 3, title: "Out of stock", text: "With no unit left, the row is marked as out of stock." },
    delete: { part: 3, title: "Delete the item", text: "Click the test item's trash can." },
    confirm: { part: 3, title: "Confirm", text: "Click Delete. The item leaves the stock." },
    end: {
      title: "Done!",
      text: "You added, found, edited and deleted an item. To see this tutorial again, open the user menu.",
    },
  },
);

/** What a step says on a phone, where the desktop's words name something the phone layout shows another way. */
const PHONE_TEXTS = catalog<Partial<Record<TutorialStepId, { title?: string; text: string }>>>(
  {
    new: { text: "Toque no + para cadastrar uma peça de teste." },
    identity: {
      text: "Preencha o nome “Item de teste do tutorial”, a categoria Motor, o veículo Volkswagen Gol em Adicionar veículo, a marca Bosch e o código TUTORIAL-001. Use “+ Criar” para um nome que ainda não existe.",
    },
    stock: {
      text: "Quantidade 5, mínima 2, posição Dianteira, lado Direito, cor PRETO, local T-1 e valor 49,90. A foto é opcional.",
    },
    save: { text: "Toque em Salvar item. O item novo aparece no topo da lista." },
    filters: { text: "Toque no funil para filtrar por mais de um campo de uma vez." },
    filter: { text: "Escolha a marca da peça Bosch, a posição Dianteira e a cor PRETO, e toque em Ver itens." },
    details: { text: "Toque no item de teste para ver os detalhes dele." },
    unlock: { text: "Os detalhes só mostram o item. Toque em Editar para liberar os campos." },
    "save-low": { text: "Toque em Salvar alterações." },
    low: { text: "Na quantidade mínima ou abaixo, o item fica marcado como estoque baixo." },
    pencil: { title: "Edite de novo", text: "Toque no item de teste e, nos detalhes, em Editar." },
    zero: { text: "Mude a quantidade para 0 e toque em Salvar alterações." },
    out: { text: "Sem nenhuma unidade, o item fica marcado como esgotado." },
    delete: { text: "Toque no item de teste e, nos detalhes, em Excluir item." },
    confirm: { text: "Toque em Excluir. O item sai do estoque." },
    end: { text: "Você cadastrou, encontrou, editou e excluiu um item. Para rever este tutorial, toque no ⋯ do Estoque." },
  },
  {
    new: { text: "Tap the + to add a test part." },
    identity: {
      text: "Fill in the name “Item de teste do tutorial”, the category Motor, the vehicle Volkswagen Gol under Add vehicle, the brand Bosch and the code TUTORIAL-001. Use “+ Create” for a name that doesn't exist yet.",
    },
    stock: {
      text: "Quantity 5, minimum 2, position Front, side Right, color PRETO, location T-1 and price 49,90. The photo is optional.",
    },
    save: { text: "Tap Save item. The new item shows at the top of the list." },
    filters: { text: "Tap the funnel to filter by more than one field at once." },
    filter: { text: "Choose the part brand Bosch, the position Front and the color PRETO, and tap See items." },
    details: { text: "Tap the test item to see its details." },
    unlock: { text: "The details only show the item. Tap Edit to unlock the fields." },
    "save-low": { text: "Tap Save changes." },
    low: { text: "At the minimum quantity or below, the item is marked as low stock." },
    pencil: { title: "Edit again", text: "Tap the test item and, in the details, Edit." },
    zero: { text: "Change the quantity to 0 and tap Save changes." },
    out: { text: "With no unit left, the item is marked as out of stock." },
    delete: { text: "Tap the test item and, in the details, Delete item." },
    confirm: { text: "Tap Delete. The item leaves the stock." },
    end: { text: "You added, found, edited and deleted an item. To see this tutorial again, tap the Inventory's ⋯." },
  },
);
/** The edits of part 3: a new name, and a quantity under the minimum, for the low-stock row. */
export const TUTORIAL_EDIT = { name: "Item de teste do tutorial editado", quantity: "1" } satisfies Partial<Record<FormField, string>>;
/** The filters part 2 applies, which the test item matches. */
export const TUTORIAL_FILTERS: FilterValues = {
  ...EMPTY_ITEM_FILTERS,
  category: ["Motor"],
  partBrand: ["Bosch"],
  position: ["D"],
  color: ["PRETO"],
};
/**
 * The filters part 2 applies on a phone: the same but the category, whose row the step's card covers at the top of the
 * filter sheet, the card going there to leave "Ver itens" in view.
 */
export const TUTORIAL_PHONE_FILTERS: FilterValues = { ...TUTORIAL_FILTERS, category: [] };
/** The test item, as typed in the form. */
export const TUTORIAL_ITEM: ItemForm = {
  name: "Item de teste do tutorial",
  category: "Motor",
  vehicles: [{ vehicleBrand: "Volkswagen", vehicleModel: "Gol" }],
  minQuantity: "2",
  position: "D",
  side: "LD",
  originalCodes: [],
  brands: [{ partBrand: "Bosch", code: "TUTORIAL-001", quantity: "5", price: "R$ 49,90", color: "PRETO", location: "T-1" }],
};
/** The test item's part code, which tells it apart in the list. */
export const TUTORIAL_CODE = TUTORIAL_ITEM.brands[0].code;
/** The search part 2 types, which finds the test item by its name. */
export const TUTORIAL_SEARCH = "tutorial";
/**
 * A step of the tutorial, in the shape of a guided tour's step (`TourStep` of @apc/ui-spec/tour), so the web and
 * mobile Tour take the steps as they are. `Target` is what the platform points at: an element on the web, a view on
 * mobile.
 */
export type TutorialStep<Target> = {
  id: string;
  title: string;
  text: string;
  /** Part the step belongs to, from 1, of INVENTORY_TUTORIAL_PARTS. */
  part?: number;
  /** Finds what the step points at; without a target the card sits in the middle of the screen. */
  target?: () => Target | null;
  /** Tells whether the user did what the step asks, and the tour moves on by itself. */
  done?: () => boolean;
  /** Does the step for the user, behind "Fazer por mim". */
  auto?: () => void;
  /** Names the step to go back to when the user leaves this one, or null to stay. */
  lost?: () => string | null;
};
/** The Inventory tab as the tutorial sees it, read again on every check, and what it does for the user. */
export type TutorialScreen<Target> = {
  /** The item form while it is open: the item it is on (none for a new one), whether it shows the details, and the values typed. */
  form: { item?: Item; viewing: boolean; values: ItemForm } | null;
  /** Every item in stock. */
  items: readonly Item[];
  search: string;
  /** The filters applied. */
  filters: FilterValues;
  /** Whether the Filtros menu is open. */
  filtersOpen: boolean;
  /** The item the delete confirmation asks about, while it is open. */
  removing?: Item;
  /** Whether a change "Fazer por mim" or the user made is still on its way to the list; no step goes back meanwhile. */
  busy: boolean;
  /** Whether the tab has the phone layout, whose cards open the details, with Editar and Excluir item, but have no pencil or trash. */
  phone: boolean;
  /** Finds a part of the screen; the item ones are the test item's. */
  target: (name: TutorialTarget) => Target | null;
  /** Opens the item form on a new item or on an item, its details or the edit, with the values given. */
  openForm: (item: Item | undefined, details: boolean, values?: ItemForm) => void;
  setSearch: (search: string) => void;
  /** Applies filters and closes the Filtros menu. */
  applyFilters: (filters: FilterValues) => void;
  /** Saves values as the form would (a new item, or the item given), then closes the form and loads the list again. */
  saveItem: (item: Item | undefined, values: ItemForm) => void;
  /** Opens the delete confirmation on an item. */
  askDelete: (item: Item) => void;
  /** Deletes an item, then closes the confirmation and loads the list again. */
  deleteItem: (item: Item) => void;
};

/** One of the tutorials the tour is made of. */
export type InventoryTutorialId = (typeof INVENTORY_TUTORIALS)[number];
/** The steps of the tutorial. */
export type TutorialStepId =
  | "new"
  | "identity"
  | "stock"
  | "save"
  | "search"
  | "filters"
  | "filter"
  | "found"
  | "details"
  | "unlock"
  | "rename"
  | "save-low"
  | "low"
  | "pencil"
  | "zero"
  | "out"
  | "delete"
  | "confirm"
  | "end";
/** A part of the screen a step points at; the item ones are the test item's. */
export type TutorialTarget =
  | "new"
  | "form-identity"
  | "form-stock"
  | "form-name"
  | "form-quantity"
  | "form-save"
  | "form-edit"
  | "form-delete"
  | "search"
  | "filters"
  | "filter-panel"
  | "row"
  | "pencil"
  | "trash"
  | "confirm-delete";
/**
 * Tells whether the applied filters hold every value of some filters.
 * @param applied The filters applied.
 * @param wanted The values each filter must hold.
 * @returns True when each wanted value is applied.
 */
export function filtersHave(applied: FilterValues, wanted: FilterValues): boolean {
  return Object.entries(wanted).every(([key, values]) => values.every((value) => (applied[key] ?? []).includes(value)));
}

/**
 * Tells whether the form holds some values as typed, ignoring case, accents and extra spaces, and the price by its
 * value ("49,9" is "49,90").
 * @param form The form as typed.
 * @param values The values it must hold.
 * @returns True when each value matches.
 */
export function formHas(form: ItemForm, values: Partial<Record<FormField, string>>): boolean {
  return (Object.entries(values) as [FormField, string][]).every(([field, value]) =>
    field === "price" ? parsePrice(formValue(form, field)) === parsePrice(value) : optionKey(formValue(form, field)) === optionKey(value),
  );
}

/**
 * Counts the steps of a part, as the tutorials' list says.
 * @param part The part, from 1.
 * @returns How many steps it has, e.g. 4 for part 1.
 */
export function inventoryTutorialPartSteps(part: number): number {
  return Object.values(STEP_TEXTS["pt-BR"]).filter((step) => step.part === part).length;
}

/**
 * Lists the parts a run of the tour goes through.
 * @param id The tutorial it starts with.
 * @param onward Whether it goes on through the next ones, as the first time.
 * @returns The parts, from 1, e.g. [2] for "inventory-search" alone, or [1, 2, 3] from "inventory-add" onward.
 */
export function inventoryTutorialParts(id: InventoryTutorialId, onward: boolean): number[] {
  const first = INVENTORY_TUTORIALS.indexOf(id) + 1;
  return onward ? INVENTORY_TUTORIALS.slice(first - 1).map((_, index) => first + index) : [first];
}

/**
 * Lists the tutorial's steps for a screen: each with its texts, target, check, the step to go back to and what
 * "Fazer por mim" does. The texts follow the screen's layout as it is when they are listed, and opening the test item
 * offers "Fazer por mim" only once it is in the list.
 * @param screen Reads the screen as it is now.
 * @param locale The language of the texts.
 * @param parts The parts to run, from 1; all of them by default. "Pronto!", which names the whole tour, ends a run of all
 * of them only.
 * @returns The steps in order.
 */
export function inventoryTutorialSteps<Target>(
  screen: () => TutorialScreen<Target>,
  locale: Locale,
  parts: readonly number[] = INVENTORY_TUTORIALS.map((_, index) => index + 1),
): TutorialStep<Target>[] {
  /** The test item, while it is in stock. */
  const testItem = () => screen().items.find(isTestItem);
  /** Whether the form is open on the test item, on the edit when `viewing` is false. */
  const onTestItem = (viewing: boolean) => {
    const { form } = screen();
    return form !== null && isTestItem(form.item) && form.viewing === viewing;
  };
  /** Whether the form is open on a new item. */
  const onNew = () => screen().form !== null && screen().form?.item === undefined;
  /** The values the form holds, or the test item's own. */
  const typed = () => screen().form?.values ?? TUTORIAL_ITEM;
  const edited = () => testItem()?.name === TUTORIAL_EDIT.name && testItem()?.quantity === Number(TUTORIAL_EDIT.quantity);
  const pick = (fields: FormField[]) => Object.fromEntries(fields.map((field) => [field, formValue(TUTORIAL_ITEM, field)]));
  /**
   * Finds what a step of a row's button points at: on a phone, the test item's card, then the details' button once
   * they are open on it; on a wider screen, the row's own button.
   */
  const onPhone = (details: TutorialTarget, row: TutorialTarget) =>
    screen().phone ? screen().target(onTestItem(true) ? details : "row") : screen().target(row);
  /** The filters part 2 asks for. */
  const wanted = () => (screen().phone ? TUTORIAL_PHONE_FILTERS : TUTORIAL_FILTERS);
  /** The test item as the steps are listed: part 3, run alone, starts on one the tab makes, which may not be in the list yet. */
  const made = testItem();
  /** Opens the edit of the test item with some values changed. */
  const editWith = (values: Partial<Record<FormField, string>>) => {
    const item = testItem();
    if (item) {
      screen().openForm(item, false, withFormValues(itemFormOf(item), values));
    }
  };

  const bindings: Record<TutorialStepId, Omit<TutorialStep<Target>, "id" | "title" | "text" | "part">> = {
    new: { target: () => screen().target("new"), done: onNew, auto: () => screen().openForm(undefined, false) },
    identity: {
      target: () => screen().target("form-identity"),
      done: () => onNew() && formHas(typed(), pick(FILL_FIELDS.identity)),
      auto: () => screen().openForm(undefined, false, withFormValues(typed(), pick(FILL_FIELDS.identity))),
      lost: () => (screen().form ? null : "new"),
    },
    stock: {
      target: () => screen().target("form-stock"),
      done: () => onNew() && formHas(typed(), pick(FILL_FIELDS.stock)),
      auto: () => screen().openForm(undefined, false, withFormValues(typed(), pick(FILL_FIELDS.stock))),
      lost: () => (screen().form ? null : "new"),
    },
    save: {
      target: () => screen().target("form-save"),
      done: () => testItem() !== undefined && screen().form === null,
      auto: () => screen().saveItem(undefined, TUTORIAL_ITEM),
      lost: () => (screen().form || testItem() ? null : "new"),
    },
    search: {
      target: () => screen().target("search"),
      done: () => {
        const item = testItem();
        return item !== undefined && screen().search.trim() !== "" && matchesSearch(item, screen().search);
      },
      auto: () => screen().setSearch(TUTORIAL_SEARCH),
    },
    filters: {
      target: () => screen().target("filters"),
      done: () => screen().filtersOpen || filtersHave(screen().filters, wanted()),
      auto: () => screen().applyFilters(wanted()),
    },
    filter: {
      target: () => screen().target("filter-panel"),
      done: () => filtersHave(screen().filters, wanted()),
      auto: () => screen().applyFilters(wanted()),
      lost: () => (screen().filtersOpen ? null : "filters"),
    },
    found: { target: () => screen().target("row") },
    details: {
      target: () => screen().target("row"),
      done: () => onTestItem(true) || onTestItem(false),
      // Offered once the test item is in the list: before, "Fazer por mim" would have nothing to open.
      ...(made && { auto: () => screen().openForm(made, true) }),
    },
    unlock: {
      target: () => screen().target("form-edit"),
      done: () => onTestItem(false),
      auto: () => editWith({}),
      lost: () => (screen().form ? null : "details"),
    },
    rename: {
      target: () => screen().target("form-name"),
      done: () => onTestItem(false) && formHas(typed(), TUTORIAL_EDIT),
      auto: () => editWith(TUTORIAL_EDIT),
      lost: () => (screen().form ? null : "details"),
    },
    "save-low": {
      target: () => screen().target("form-save"),
      done: () => edited() && screen().form === null,
      auto: () => {
        const item = testItem();
        if (item) {
          screen().saveItem(item, withFormValues(itemFormOf(item), TUTORIAL_EDIT));
        }
      },
      lost: () => (screen().form || edited() ? null : "details"),
    },
    low: { target: () => screen().target("row") },
    pencil: { target: () => onPhone("form-edit", "pencil"), done: () => onTestItem(false), auto: () => editWith({}) },
    zero: {
      target: () => screen().target("form-quantity"),
      done: () => testItem()?.quantity === 0 && screen().form === null,
      auto: () => {
        const item = testItem();
        if (item) {
          screen().saveItem(item, withFormValues(itemFormOf(item), { quantity: "0" }));
        }
      },
      lost: () => (screen().form || testItem()?.quantity === 0 ? null : "pencil"),
    },
    out: { target: () => screen().target("row") },
    delete: {
      target: () => onPhone("form-delete", "trash"),
      done: () => isTestItem(screen().removing),
      auto: () => {
        const item = testItem();
        if (item) {
          screen().askDelete(item);
        }
      },
    },
    confirm: {
      target: () => screen().target("confirm-delete"),
      done: () => testItem() === undefined,
      auto: () => {
        const item = testItem();
        if (item) {
          screen().deleteItem(item);
        }
      },
      lost: () => (screen().removing || !testItem() ? null : "delete"),
    },
    end: {},
  };

  const order: TutorialStepId[] = [
    "new",
    "identity",
    "stock",
    "save",
    "search",
    "filters",
    "filter",
    "found",
    "details",
    "unlock",
    "rename",
    "save-low",
    "low",
    "pencil",
    "zero",
    "out",
    "delete",
    "confirm",
    "end",
  ];
  const phone = screen().phone;
  const whole = parts.length === INVENTORY_TUTORIALS.length;
  const run = order.filter((id) => {
    const { part } = STEP_TEXTS[locale][id];
    return part === undefined ? whole : parts.includes(part);
  });
  return run.map((id) => {
    const { lost, ...binding } = bindings[id];
    const texts = { ...STEP_TEXTS[locale][id], ...(phone && PHONE_TEXTS[locale][id]) };
    return { id, ...texts, ...binding, ...(lost && { lost: () => (screen().busy ? null : lost()) }) };
  });
}

/**
 * Tells whether an item is the tutorial's test item, by its part code.
 * @param item An item, maybe none.
 * @returns True for the test item.
 */
export function isTestItem(item: Item | undefined): boolean {
  return item?.brands.some((brand) => brand.code === TUTORIAL_CODE) ?? false;
}
