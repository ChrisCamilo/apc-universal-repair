import {
  allCodes,
  capitalizeFirst,
  codeKey,
  colorText,
  findOption,
  formatPrice,
  generationLabel,
  generationText,
  ITEM_CHECK_FIELDS,
  ITEM_DESCRIPTION_MAX,
  MAX_PRICE_CENTS,
  MAX_QUANTITY,
  NOT_APPLICABLE,
  optionKey,
  POSITION_NAMES,
  readGeneration,
  searchKey,
  SIDE_NAMES,
  UNIVERSAL_BRAND,
  VEHICLE_VERSION_MAX,
  vehicleKey,
  vehicleLabel,
  type CheckField,
  type Item,
  type ItemBrand,
  type ItemCreate,
  type ItemVehicle,
  type ItemVehicleCreate,
  type POSITIONS,
  type SIDES,
} from "./items.ts";
import { catalog, compareNames, DEFAULT_LOCALE, formatNumber, perLocale, type Locale } from "../platform/locale/locale.ts";
import { findEntry, type ItemLists } from "./lists.ts";
import { photoCount } from "./photos.ts";

// The item form shared by web and mobile, for creating and editing an inventory item: what the item's brands share
// (name, category, the vehicles it fits, each a vehicle brand with its model or any model, and optionally its
// generation, typed as "85/90" or "1985-1990" (see readGeneration), and its version, position, side, minimum
// stock, the vehicle maker's original codes, typed as chips, and, optionally, the part's material and a short
// description of up to 30 characters: a
// code added with Enter or a comma, or several pasted at once, once each) and a section for each brand that makes the part (part
// brand, code, quantity, unit price, color, location), as typed, the unit price always formatted in reais ("R$
// 1.234,56"), a dot and a comma meaning the same; the message of each field that can't be saved, the body sent to the
// API with the writing rule applied, and the options the comboboxes offer, taken from the lists the API keeps.
// Category, part brands, vehicle brands and vehicle models must be in their lists, where the form creates new names; a
// vehicle appears once in an item, and Universal (any vehicle) alone; a
// part brand and a code appear once in an item, original or a brand's, and a code nowhere else in stock. The same form shows an item's
// details for reading, each field written out as text, and fills in a new item as a copy of one, without its codes or
// its stock. A brand's photos may also be copies of other items' photos, found by code in the photo picker (see
// photoSources and pickPhoto).

/** A new brand's section: every field blank. */
export const EMPTY_BRAND_FORM: ItemBrandForm = { partBrand: "", code: "", quantity: "", price: "", color: "", location: "" };
/** A new vehicle's line: its brand and model blank, and no generation or version. */
export const EMPTY_VEHICLE_FORM: ItemVehicleForm = { vehicleBrand: "", vehicleModel: "" };
/** The empty form of a new item: every field blank, position and side on N/A, one blank vehicle and one blank brand. */
export const EMPTY_ITEM_FORM: ItemForm = {
  name: "",
  category: "",
  vehicles: [EMPTY_VEHICLE_FORM],
  position: NOT_APPLICABLE,
  side: NOT_APPLICABLE,
  minQuantity: "",
  originalCodes: [],
  brands: [EMPTY_BRAND_FORM],
};
/** Label of each field of a brand's section, in the order the form shows them. */
export const BRAND_FIELD_LABELS = catalog<Record<BrandField, string>>(
  { partBrand: "Marca da peça", code: "Código da peça", quantity: "Quantidade", price: "Valor unitário (R$)", color: "Cor", location: "Local" },
  { partBrand: "Part brand", code: "Part code", quantity: "Quantity", price: "Unit price (R$)", color: "Color", location: "Location" },
);
/** Label of each field the item's brands share, in the order the form shows them. */
export const ITEM_FIELD_LABELS = catalog<Record<ItemField, string>>(
  { name: "Nome", category: "Categoria", position: "Posição", side: "Lado", minQuantity: "Quantidade mínima" },
  { name: "Name", category: "Category", position: "Position", side: "Side", minQuantity: "Minimum quantity" },
);
/** Label of each optional note of the item, in the order the details show them. */
export const ITEM_NOTE_LABELS = catalog<Record<NoteField, string>>(
  { description: "Descrição curta", material: "Material" },
  { description: "Short description", material: "Material" },
);
/** The positions as a phone's form chooses them, in full words: not applicable, front, rear or both. */
export const POSITION_CHOICES = catalog<{ value: (typeof POSITIONS)[number]; label: string }[]>(
  [
    { value: NOT_APPLICABLE, label: NOT_APPLICABLE },
    { value: "D", label: "Dianteira" },
    { value: "T", label: "Traseira" },
    { value: "Ambos", label: "Ambas" },
  ],
  [
    { value: NOT_APPLICABLE, label: NOT_APPLICABLE },
    { value: "D", label: "Front" },
    { value: "T", label: "Rear" },
    { value: "Ambos", label: "Both" },
  ],
);
/** The sides as a phone's form chooses them, in full words: not applicable, left, right or both. */
export const SIDE_CHOICES = catalog<{ value: (typeof SIDES)[number]; label: string }[]>(
  [
    { value: NOT_APPLICABLE, label: NOT_APPLICABLE },
    { value: "LE", label: "Esquerdo" },
    { value: "LD", label: "Direito" },
    { value: "Ambos", label: "Ambos" },
  ],
  [
    { value: NOT_APPLICABLE, label: NOT_APPLICABLE },
    { value: "LE", label: "Left" },
    { value: "LD", label: "Right" },
    { value: "Ambos", label: "Both" },
  ],
);
/** Label of each field of a vehicle's line. */
export const VEHICLE_FIELD_LABELS = catalog<Record<VehicleField, string>>(
  { vehicleBrand: "Marca do veículo", vehicleModel: "Modelo do veículo", generation: "Geração", version: "Versão" },
  { vehicleBrand: "Vehicle brand", vehicleModel: "Vehicle model", generation: "Generation", version: "Version" },
);
/** Label of the item's vehicles, in the form and the details. */
export const VEHICLES_LABEL = catalog("Veículos", "Vehicles");
/** What splits codes typed or pasted at once: commas, semicolons and line breaks. */
const CODE_SEPARATORS = /[,;\r\n]/;
/** Message under each field that can't be saved as it is. */
export const ITEM_FORM_MESSAGES = perLocale((locale) =>
  catalog(
    {
      code: "Informe o código da peça.",
      codeRepeated: "Esse código já está em outra marca deste item.",
      name: "Informe o nome do item.",
      category: "Informe a categoria.",
      categoryNotListed: "Categoria não cadastrada. Escolha “+ Criar categoria” na lista.",
      partBrand: "Informe a marca da peça.",
      partBrandNotListed: "Marca de peça não cadastrada. Escolha “+ Criar marca” na lista.",
      partBrandRepeated: "Essa marca já está neste item.",
      originalCodeInBrand: "Esse código já está numa marca deste item.",
      vehicleBrand: "Informe a marca do veículo.",
      vehicleBrandNotListed: "Marca de veículo não cadastrada. Escolha “+ Criar marca” na lista.",
      vehicleModelNotListed: "Modelo não cadastrado para essa marca. Escolha “+ Criar modelo” na lista.",
      vehicleRepeated: "Esse veículo já está neste item.",
      generationInvalid: "Use os anos da geração, como 85/90 ou 1985-1990.",
      versionTooLong: `Use no máximo ${VEHICLE_VERSION_MAX} caracteres.`,
      versionNeedsGeneration: "Informe a geração antes da versão.",
      universalAlone: "Universal serve em qualquer veículo: deixe só ele na lista.",
      quantityInvalid: "Use um número inteiro, de 0 em diante.",
      quantityTooHigh: `Informe no máximo ${formatNumber(MAX_QUANTITY, locale)}.`,
      price: "Informe o valor unitário.",
      priceInvalid: "Informe um valor maior que zero, como 89,90.",
      priceTooHigh: `Informe no máximo ${formatPrice(MAX_PRICE_CENTS, locale).replace(/\s/, " ")}.`,
      descriptionTooLong: `Use no máximo ${ITEM_DESCRIPTION_MAX} caracteres.`,
    },
    {
      code: "Enter the part code.",
      codeRepeated: "This code is already on another brand of this item.",
      name: "Enter the item's name.",
      category: "Enter the category.",
      categoryNotListed: "Category not on the list. Choose “+ Create category” in the list.",
      partBrand: "Enter the part brand.",
      partBrandNotListed: "Part brand not on the list. Choose “+ Create brand” in the list.",
      partBrandRepeated: "This brand is already on this item.",
      originalCodeInBrand: "This code is already on a brand of this item.",
      vehicleBrand: "Enter the vehicle brand.",
      vehicleBrandNotListed: "Vehicle brand not on the list. Choose “+ Create brand” in the list.",
      vehicleModelNotListed: "Model not on the list for this brand. Choose “+ Create model” in the list.",
      vehicleRepeated: "This vehicle is already on this item.",
      generationInvalid: "Use the generation's years, such as 85/90 or 1985-1990.",
      versionTooLong: `Use ${VEHICLE_VERSION_MAX} characters at most.`,
      versionNeedsGeneration: "Enter the generation before the version.",
      universalAlone: "Universal fits any vehicle: leave it alone on the list.",
      quantityInvalid: "Use a whole number, from 0 up.",
      quantityTooHigh: `Enter ${formatNumber(MAX_QUANTITY, locale)} at most.`,
      price: "Enter the unit price.",
      priceInvalid: "Enter a price above zero, such as 89,90.",
      priceTooHigh: `Enter ${formatPrice(MAX_PRICE_CENTS, locale)} at most.`,
      descriptionTooLong: `Use ${ITEM_DESCRIPTION_MAX} characters at most.`,
    },
  )[locale],
);
/** The info toast of an edit saved with nothing changed, which isn't sent. */
export const ITEM_UNCHANGED_MESSAGE = catalog("Nenhuma alteração para salvar.", "Nothing changed to save.");
/** Label of the item's original codes, in the form and the details. */
export const ORIGINAL_CODES_LABEL = catalog("Códigos originais", "Original codes");
/**
 * What the photo picker says: the button under a brand's photos that opens it (also its title), its search, what it
 * says before a search, when nothing is found and when more was found than it lists, and its Cancelar.
 */
export const PHOTO_PICKER = catalog(
  {
    open: "Usar fotos de outra peça",
    search: "Código da peça",
    hint: "Digite o código de uma peça com fotos.",
    none: "Nenhuma peça com fotos tem esse código.",
    more: (count: number) => `Digite mais do código para ver ${count === 1 ? "a outra" : `as outras ${count}`}.`,
    cancel: "Cancelar",
    picked: (picked: number, room: string, one: boolean) => `${picked} de ${room} ${one ? "escolhida" : "escolhidas"}`,
    full: (count: string) => `${count}: desmarque uma para trocar.`,
    use: (photos: string) => `Usar ${photos}`,
    useNone: "Usar fotos",
  },
  {
    open: "Use photos of another part",
    search: "Part code",
    hint: "Type the code of a part with photos.",
    none: "No part with photos has this code.",
    more: (count) => `Type more of the code to see ${count === 1 ? "the other one" : `the other ${count}`}.`,
    cancel: "Cancel",
    picked: (picked, room) => `${picked} of ${room} chosen`,
    full: (count) => `${count}: uncheck one to swap it.`,
    use: (photos) => `Use ${photos}`,
    useNone: "Use photos",
  },
);
/** What the item's details write for what doesn't apply or wasn't given, and what a code another item uses says. */
export const ITEM_FORM_TEXTS = catalog(
  {
    notApplicable: "Não se aplica",
    notGiven: "Não informado",
    none: "Nenhum",
    location: (location: string) => `Local ${location}`,
    noLocation: "Sem local",
    anyModel: (vehicleBrand: string) => `${vehicleBrand} (qualquer modelo)`,
    codeTaken: (name: string) => `Código já usado em “${name}”.`,
    itemGone: (name: string) => `O item “${name}” foi excluído em outro dispositivo e não foi salvo.`,
  },
  {
    notApplicable: "Doesn't apply",
    notGiven: "Not given",
    none: "None",
    location: (location) => `Location ${location}`,
    noLocation: "No location",
    anyModel: (vehicleBrand) => `${vehicleBrand} (any model)`,
    codeTaken: (name) => `Code already used in “${name}”.`,
    itemGone: (name) => `The item “${name}” was deleted on another device and wasn't saved.`,
  },
);
/** The most items the photo picker lists for a search; a longer code finds the others. */
export const PHOTO_SOURCES_LIMIT = 8;
/** What the empty price field shows. */
export const PRICE_PLACEHOLDER = "R$ 0,00";

/** A field of a brand's section. */
export type BrandField = Exclude<keyof ItemBrandForm, "id" | "check">;
/** A field of the form, the item's, a brand's or a vehicle's, as the tutorial and the details name them. */
export type FormField = ItemField | BrandField | VehicleField;
/** A brand's section as typed: on an edit, with the id of the brand it is, and its fields to check, if it has any. */
export type ItemBrandForm = {
  id?: string;
  partBrand: string;
  code: string;
  quantity: string;
  price: string;
  color: string;
  location: string;
  check?: CheckField[];
};
/** The message of each field of a brand's section that can't be saved; a field without one is fine. */
export type ItemBrandFormErrors = Partial<Record<"partBrand" | "code" | "quantity" | "price", string>>;
/** A field the item's brands share, written as one text or chosen; the optional notes are apart (see NoteField). */
export type ItemField = Exclude<keyof ItemForm, "brands" | "originalCodes" | "vehicles" | NoteField>;
/**
 * The item form as typed: every field as text, except position and side, which are chosen, the original codes, a
 * list, and its vehicles and brands.
 */
export type ItemForm = {
  name: string;
  category: string;
  vehicles: ItemVehicleForm[];
  position: (typeof POSITIONS)[number];
  side: (typeof SIDES)[number];
  minQuantity: string;
  /** The vehicle maker's original codes, uppercase, each once. */
  originalCodes: string[];
  /** What the part is made of; empty or left out for none. */
  material?: string;
  /** A short note that tells the part apart, up to ITEM_DESCRIPTION_MAX characters; empty or left out for none. */
  description?: string;
  brands: ItemBrandForm[];
};
/**
 * The message of each field that can't be saved, the item's, each original code's and each brand's, in their order; a
 * field without one is fine.
 */
export type ItemFormErrors = Partial<Record<"name" | "category" | "minQuantity" | "description", string>> & {
  vehicles?: ItemVehicleFormErrors[];
  originalCodes?: (string | undefined)[];
  brands?: ItemBrandFormErrors[];
};
/**
 * A vehicle's line as typed: its brand, its model, empty for any model of the brand, and its generation and version,
 * empty or left out when not given.
 */
export type ItemVehicleForm = { vehicleBrand: string; vehicleModel: string; generation?: string; version?: string };
/** The message of each field of a vehicle's line that can't be saved; a field without one is fine. */
export type ItemVehicleFormErrors = Partial<Record<VehicleField, string>>;
/** The options of the item form's comboboxes, from the lists, and its color, from the brands in stock. */
export type ItemFormOptions = { categories: string[]; partBrands: string[]; vehicleBrands: string[]; colors: string[] };

/**
 * Adds codes to a list of codes, uppercase and trimmed, leaving out the empty ones and those the list already has, as
 * the search compares codes (see codeKey), so "cb-4500" is "CB4500".
 * @param held The list's codes.
 * @param typed The codes to add, e.g. from splitCodes.
 * @returns The list with the new codes at its end.
 */
export function addCodes(held: readonly string[], typed: readonly string[]): string[] {
  const codes = [...held];
  for (const code of typed.map((each) => each.trim().toUpperCase())) {
    if (codeKey(code) && !codes.some((other) => codeKey(other) === codeKey(code))) {
      codes.push(code);
    }
  }
  return codes;
}

/** An optional note of the item: its material or its short description. */
export type NoteField = "material" | "description";
/** A field of a vehicle's line. */
export type VehicleField = keyof ItemVehicleForm;

/**
 * Writes out each field of a brand for an item's details, read-only: what doesn't apply or wasn't filled in is said
 * in words, and the unit price in reais.
 * @param brand The brand.
 * @param locale The language.
 * @returns The text of each field of a brand's section.
 */
export function brandDetailTexts(brand: ItemBrand, locale: Locale): Record<BrandField, string> {
  const texts = ITEM_FORM_TEXTS[locale];
  return {
    partBrand: brand.partBrand,
    code: brand.code,
    quantity: String(brand.quantity),
    price: formatPrice(brand.unitPriceCents, locale),
    color: brand.color === NOT_APPLICABLE ? texts.notApplicable : brand.color,
    location: brand.location ?? texts.notGiven,
  };
}

/**
 * Words where a brand is kept, for its card in a phone's details.
 * @param brand The brand.
 * @param locale The language.
 * @returns E.g. "Local E-1 · Preto", the color left out when it doesn't apply, or "Sem local" when it has none.
 */
export function brandPlaceText(brand: Pick<ItemBrand, "location" | "color">, locale: Locale): string {
  const texts = ITEM_FORM_TEXTS[locale];
  const place = brand.location ? texts.location(brand.location) : texts.noLocation;
  return brand.color === NOT_APPLICABLE ? place : `${place} · ${brand.color}`;
}

/**
 * Changes a field of a vehicle's line, clearing what waits on it once it is emptied: a model's generation and version,
 * a generation's version, as the fields open one after the other (a brand opens the model, a model the generation and
 * a generation the version).
 * @param vehicle The line as typed.
 * @param field The field changed.
 * @param value Its new value.
 * @returns The line with the new value.
 */
export function changedVehicle(vehicle: ItemVehicleForm, field: VehicleField, value: string): ItemVehicleForm {
  const next = { ...vehicle, [field]: value };
  if (field === "vehicleModel" && !value.trim()) {
    return { ...next, generation: "", version: "" };
  }
  return field === "generation" && !value.trim() ? { ...next, version: "" } : next;
}

/**
 * Checks a part code against the other items' codes, their brands' and their original ones, as it is typed: the
 * message when another item uses it, compared as the search compares codes (see codeKey), so "cb4500" is "CB-4500";
 * nothing when it is free or still empty.
 * @param code The code as typed.
 * @param items Every item in stock.
 * @param locale The language.
 * @param editingId The id of the item being edited, which may keep its own codes.
 * @returns E.g. "Código já usado em “Filtro de óleo”.", or undefined.
 */
export function codeTakenError(code: string, items: readonly Item[], locale: Locale, editingId?: string): string | undefined {
  const typed = codeKey(code);
  const owner = typed ? items.find((item) => item.id !== editingId && allCodes(item).some((held) => codeKey(held) === typed)) : undefined;
  return owner && codeTakenMessage(owner.name, locale);
}

/**
 * Says a part code is already used, naming the item that uses it.
 * @param name The other item's name.
 * @param locale The language.
 * @returns E.g. "Código já usado em “Filtro de óleo”."
 */
export function codeTakenMessage(name: string, locale: Locale): string {
  return ITEM_FORM_TEXTS[locale].codeTaken(name);
}

/**
 * Reads a change to a field of codes typed as chips: each code a comma, a semicolon or a line break ends joins the
 * list (see addCodes), and what is typed after the last one stays in the field to go on typing; a paste of several
 * codes adds them all.
 * @param held The list's codes.
 * @param text What the field held before the change.
 * @param typed The field's text after the change.
 * @returns The list's codes, and what the field keeps.
 */
export function codesInput(held: readonly string[], text: string, typed: string): { codes: string[]; text: string } {
  if (!CODE_SEPARATORS.test(typed)) {
    return { codes: [...held], text: typed };
  }
  const parts = typed.split(CODE_SEPARATORS);
  // More than one character came in at once: a paste, whose last code is whole too.
  const pasted = typed.length > text.length + 1;
  const rest = pasted ? "" : parts.pop()!;
  return { codes: addCodes(held, parts), text: rest.trimStart() };
}

/**
 * Reads a brand's color as it is saved: in uppercase (see colorText), with the accents of a color already in stock
 * when it is the same but for them ("bordo" is "BORDÔ" when the stock has it).
 * @param typed The color as typed.
 * @param colors The colors already in stock.
 * @returns The color, trimmed and uppercase, or empty when none was typed.
 */
export function colorInput(typed: string, colors: readonly string[]): string {
  return typed.trim() ? colorText(findOption(colors, typed) ?? typed.trim()) : "";
}

/**
 * Keeps one of each value, ignoring case and accents (the first spelling found), sorted.
 * @param values Values, possibly repeated.
 * @returns The distinct values in alphabetical order.
 */
export function distinct(values: readonly string[]): string[] {
  const seen = new Map<string, string>();
  for (const value of values) {
    if (!seen.has(searchKey(value))) {
      seen.set(searchKey(value), value);
    }
  }
  return [...seen.values()].sort(compareNames);
}

/**
 * Fills in a new item's form as a copy of an item: every field and brand in its order, but no codes, since each one is
 * unique in stock, and every quantity at 0, so the stock isn't counted twice. What is copied and still to check stays so.
 * @param item The item to copy.
 * @returns The form of the copy, its brands new ones.
 */
export function duplicateForm(item: Item): ItemForm {
  const form = itemFormOf(item);
  return {
    ...form,
    originalCodes: [],
    brands: form.brands.map(({ partBrand, price, color, location, check }) => ({
      partBrand,
      code: "",
      quantity: "0",
      price,
      color,
      location,
      ...(check && { check: check.filter((field) => field !== "code" && field !== "quantity") }),
    })),
  };
}

/**
 * Takes a change of the form as typed: a field to check whose value changed counts as confirmed, the item's own ones
 * (ITEM_CHECK_FIELDS) on every brand of it.
 * @param before The form before the change; each brand the change leaves alone is the same object.
 * @param after The form after it.
 * @returns The form, without the marks of the fields that changed.
 */
export function editedForm(before: ItemForm, after: ItemForm): ItemForm {
  const own = ITEM_CHECK_FIELDS.filter((field) => formText(before, field) !== formText(after, field));
  const brands = after.brands.map((brand, index) => {
    const held = before.brands.includes(brand) ? brand : before.brands[index];
    const check = brand.check?.filter((field) => !own.includes(field) && (isItemCheck(field) || brand[field] === held?.[field]));
    return check && check.length < brand.check!.length ? { ...brand, check } : brand;
  });
  return brands.some((brand, index) => brand !== after.brands[index]) ? { ...after, brands } : after;
}

/**
 * Reads a field to check of the item's own from the form.
 * @param form The form as typed.
 * @param field The field.
 * @returns Its text, empty for none.
 */
function formText(form: ItemForm, field: CheckField): string {
  return field === "name" ? form.name : (form.description ?? "");
}

/**
 * Tells whether a field to check is the item's own, not a brand's.
 * @param field The field.
 * @returns True for the name and the description.
 */
function isItemCheck(field: CheckField): field is "name" | "description" {
  return ITEM_CHECK_FIELDS.includes(field);
}

/**
 * Reads a field of the form: the item's, or its first brand's or first vehicle's, as the tutorial names them.
 * @param form The form as typed.
 * @param field The field.
 * @returns Its value as typed.
 */
export function formValue(form: ItemForm, field: FormField): string {
  if (field in BRAND_FIELD_LABELS[DEFAULT_LOCALE]) {
    return form.brands[0][field as BrandField];
  }
  return field in VEHICLE_FIELD_LABELS[DEFAULT_LOCALE] ? (form.vehicles[0][field as VehicleField] ?? "") : form[field as ItemField];
}

/**
 * Writes a vehicle's generation for its field: after its number in the Catalog when it has one ("G1 - "), with its
 * years' last two digits ("85/90"), or with their four when the two would be read back as other years.
 * @param vehicle The vehicle's first and last year, and its generation's number.
 * @returns E.g. "G1 - 85/90", "85/90", "19/atual", or "" without a generation.
 */
export function generationInput(vehicle: Pick<ItemVehicle, "firstYear" | "lastYear"> & { generationNumber?: number | null }): string {
  const years = { firstYear: vehicle.firstYear, lastYear: vehicle.lastYear };
  const short = generationLabel(years);
  const read = readGeneration(short);
  const written = read && read.firstYear === vehicle.firstYear && read.lastYear === (vehicle.lastYear ?? null) ? short : generationText(years);
  return vehicle.generationNumber && written ? `G${vehicle.generationNumber} - ${written}` : written;
}

/**
 * Tells whether a form's messages keep it from being saved.
 * @param errors The messages, from itemFormErrors.
 * @returns True when a field of the item or of a brand has one.
 */
export function hasFormErrors(errors: ItemFormErrors): boolean {
  const { brands = [], vehicles = [], originalCodes = [], ...item } = errors;
  return (
    Object.values(item).some(Boolean) ||
    originalCodes.some(Boolean) ||
    [...vehicles, ...brands].some((line) => Object.values(line).some(Boolean))
  );
}

/**
 * Writes out each field the item's brands share for its details, read-only: what doesn't apply or wasn't filled in
 * is said in words, and the position and side by their full names; the vehicles come from vehiclesText, and each
 * brand's fields from brandDetailTexts.
 * @param item The item.
 * @param locale The language.
 * @returns The text of each field of the item.
 */
export function itemDetailTexts(item: Item, locale: Locale): Record<ItemField, string> {
  const { notApplicable } = ITEM_FORM_TEXTS[locale];
  return {
    name: item.name,
    category: item.category,
    position: item.position === NOT_APPLICABLE ? notApplicable : POSITION_NAMES[locale][item.position],
    side: item.side === NOT_APPLICABLE ? notApplicable : SIDE_NAMES[locale][item.side],
    minQuantity: String(item.minQuantity),
  };
}

/**
 * Lists an item's optional notes for its details, the description first: only those it has, and a description still to
 * check even when there is none, so it can be confirmed.
 * @param item The item.
 * @param locale The language of the labels.
 * @returns Each note's field, label and text, e.g. [{ field: "material", label: "Material", text: "Alumínio" }].
 */
export function itemNoteTexts(item: Pick<Item, "material" | "description" | "brands">, locale: Locale): { field: NoteField; label: string; text: string }[] {
  return (["description", "material"] as const).flatMap((field) => {
    const checked = field === "description" && item.brands.some((brand) => brand.check?.includes(field));
    const text = item[field] ?? (checked ? ITEM_FORM_TEXTS[locale].notGiven : null);
    return text ? [{ field, label: ITEM_NOTE_LABELS[locale][field], text }] : [];
  });
}

/**
 * Words an item's position and side on one line, for a phone's details.
 * @param item The item.
 * @param locale The language.
 * @returns E.g. "Dianteiro · Lado direito", one of them alone when the other doesn't apply, or "Não se aplica".
 */
export function positionSideText(item: Pick<Item, "position" | "side">, locale: Locale): string {
  const parts = [
    ...(item.position === NOT_APPLICABLE ? [] : [POSITION_NAMES[locale][item.position]]),
    ...(item.side === NOT_APPLICABLE ? [] : [SIDE_NAMES[locale][item.side]]),
  ];
  return parts.length > 0 ? parts.join(" · ") : ITEM_FORM_TEXTS[locale].notApplicable;
}

/**
 * Builds the body sent to the API: every text starts with a capital letter, codes and colors are uppercase (see
 * colorInput) and an empty color is N/A, blank quantities are zero, and a blank material or description is sent empty.
 * @param form The form, already checked with itemFormErrors.
 * @param colors The colors already in stock.
 * @returns The create (or full edit) body, each brand kept on an edit with its id.
 */
export function itemFormBody(form: ItemForm, colors: readonly string[]): ItemCreate {
  return {
    name: capitalizeFirst(form.name),
    category: capitalizeFirst(form.category),
    vehicles: form.vehicles.map(vehicleOfForm),
    position: form.position,
    side: form.side,
    minQuantity: Number(form.minQuantity || 0),
    originalCodes: form.originalCodes.map((code) => code.trim().toUpperCase()),
    // Sent empty when left blank, so an edit that clears a note clears it.
    material: form.material?.trim() ? capitalizeFirst(form.material) : "",
    description: form.description?.trim() ? capitalizeFirst(form.description) : "",
    brands: form.brands.map((brand) => ({
      ...(brand.id && { id: brand.id }),
      partBrand: capitalizeFirst(brand.partBrand),
      code: brand.code.trim().toUpperCase(),
      quantity: Number(brand.quantity || 0),
      unitPriceCents: parsePrice(brand.price) ?? 0,
      color: colorInput(brand.color, colors) || NOT_APPLICABLE,
      location: brand.location.trim() ? capitalizeFirst(brand.location) : "",
      ...(brand.check && { check: brand.check }),
    })),
  };
}

/**
 * Tells whether an edit changes the item, comparing what would be sent with what the item holds, so a field only
 * written differently (a name in lowercase, the price as "39,9") is no change.
 * @param form The form as typed.
 * @param item The item being edited.
 * @param colors The colors already in stock.
 * @returns True when saving would change the item or its brands.
 */
export function itemFormChanged(form: ItemForm, item: Item, colors: readonly string[]): boolean {
  return JSON.stringify(itemFormBody(form, colors)) !== JSON.stringify(itemFormBody(itemFormOf(item), colors));
}

/**
 * Checks the form before saving: the name, category, each vehicle's brand and each brand's part brand, code and unit
 * price are required; the category, the brands, the vehicle brands and a vehicle model must be in their lists, a
 * vehicle appears once in the item and Universal alone; a part brand and a code appear
 * once in the item; the quantities can't pass MAX_QUANTITY, the price must be a number above zero and up to
 * MAX_PRICE_CENTS, and a code can't be one another item uses (see codeTakenError); an original code can't be a code
 * of one of the item's brands either (see originalCodeMessages); the description can't pass ITEM_DESCRIPTION_MAX.
 * @param form The form as typed.
 * @param items Every item in stock.
 * @param lists The lists the API keeps.
 * @param locale The language of the messages.
 * @param editingId The id of the item being edited, whose brands may keep their own codes.
 * @returns The message of each field that can't be saved, in form order; without any when the item can be saved.
 */
export function itemFormErrors(form: ItemForm, items: readonly Item[], lists: ItemLists, locale: Locale, editingId?: string): ItemFormErrors {
  const messages = ITEM_FORM_MESSAGES[locale];
  const category = listedMessage(form.category, lists.categories, messages.category, messages.categoryNotListed);
  const vehicles = vehicleFormErrors(form.vehicles, lists, locale);
  /** Whether an earlier brand of the form has the same value, compared by a key. */
  const repeated = (index: number, key: (brand: ItemBrandForm) => string) =>
    key(form.brands[index]) !== "" && form.brands.slice(0, index).some((other) => key(other) === key(form.brands[index]));
  const brands = form.brands.map((each, index): ItemBrandFormErrors => {
    const price = parsePrice(each.price);
    const codeTaken = codeTakenError(each.code, items, locale, editingId);
    const partBrand = repeated(index, (other) => optionKey(other.partBrand))
      ? messages.partBrandRepeated
      : listedMessage(each.partBrand, lists.partBrands, messages.partBrand, messages.partBrandNotListed);
    return {
      ...(partBrand && { partBrand }),
      ...(!each.code.trim()
        ? { code: messages.code }
        : repeated(index, (other) => codeKey(other.code))
          ? { code: messages.codeRepeated }
          : codeTaken
            ? { code: codeTaken }
            : {}),
      ...(Number(each.quantity) > MAX_QUANTITY && { quantity: messages.quantityTooHigh }),
      ...(!each.price.trim()
        ? { price: messages.price }
        : price === null || price <= 0
          ? { price: messages.priceInvalid }
          : price > MAX_PRICE_CENTS
            ? { price: messages.priceTooHigh }
            : {}),
    };
  });
  const originalCodes = originalCodeMessages(form, items, locale, editingId);
  return {
    ...(!form.name.trim() && { name: messages.name }),
    ...(category && { category }),
    ...(vehicles.some((each) => Object.keys(each).length > 0) && { vehicles }),
    ...(Number(form.minQuantity) > MAX_QUANTITY && { minQuantity: messages.quantityTooHigh }),
    ...((form.description ?? "").trim().length > ITEM_DESCRIPTION_MAX && { description: messages.descriptionTooLong }),
    ...(originalCodes.some(Boolean) && { originalCodes }),
    ...(brands.some((each) => Object.keys(each).length > 0) && { brands }),
  };
}

/**
 * Fills the form with an item to edit, each brand with its id and its unit price written in reais.
 * @param item The item.
 * @returns The form with its values.
 */
export function itemFormOf(item: Item): ItemForm {
  return {
    name: item.name,
    category: item.category,
    vehicles: item.vehicles.map((vehicle) => ({
      vehicleBrand: vehicle.vehicleBrand,
      vehicleModel: vehicle.vehicleModel ?? "",
      ...(vehicle.firstYear != null && { generation: generationInput(vehicle) }),
      ...(vehicle.version && { version: vehicle.version }),
    })),
    position: item.position,
    side: item.side,
    minQuantity: String(item.minQuantity),
    originalCodes: [...item.originalCodes],
    ...(item.material && { material: item.material }),
    ...(item.description && { description: item.description }),
    brands: item.brands.map((brand) => ({
      id: brand.id,
      partBrand: brand.partBrand,
      code: brand.code,
      quantity: String(brand.quantity),
      price: priceText(brand.unitPriceCents),
      color: brand.color === NOT_APPLICABLE ? "" : brand.color,
      location: brand.location ?? "",
      ...(brand.check && { check: brand.check }),
    })),
  };
}

/**
 * Lists the options of the item form's comboboxes, from the lists, and the colors the brands in stock use.
 * @param items Every item in stock.
 * @param lists The lists the API keeps.
 * @returns Categories, part brands, vehicle brands and colors (without N/A), each sorted.
 */
export function itemFormOptions(items: readonly Item[], lists: ItemLists): ItemFormOptions {
  const names = (entries: ItemLists["categories"]) => distinct(entries.map((entry) => entry.name));
  return {
    categories: names(lists.categories),
    partBrands: names(lists.partBrands),
    vehicleBrands: names(lists.vehicleBrands),
    colors: distinct(items.flatMap((item) => item.brands.map((brand) => brand.color)).filter((color) => color !== NOT_APPLICABLE)),
  };
}

/**
 * The message of a field whose name must be in a list.
 * @param text The name typed.
 * @param entries The list.
 * @param required The message when nothing is typed; none when the field may be empty.
 * @param notListed The message when the list doesn't hold the name.
 * @returns The message, or undefined when the name is fine.
 */
function listedMessage(text: string, entries: ItemLists["categories"], required: string | undefined, notListed: string): string | undefined {
  return !text.trim() ? required : findEntry(entries, text) ? undefined : notListed;
}

/**
 * Says an item open in the form was deleted on another device meanwhile, as saving it finds.
 * @param name The item's name.
 * @param locale The language.
 * @returns E.g. "O item “Farol” foi excluído em outro dispositivo e não foi salvo."
 */
export function itemGoneMessage(name: string, locale: Locale): string {
  return ITEM_FORM_TEXTS[locale].itemGone(name);
}

/**
 * Lists the vehicle models of a vehicle brand, for the form's model combobox.
 * @param lists The lists the API keeps.
 * @param vehicleBrand The chosen vehicle brand, matched ignoring case, accents and extra spaces.
 * @returns Its models, sorted; none while the brand isn't one of the list.
 */
export function modelsOfBrand(lists: ItemLists, vehicleBrand: string): string[] {
  const brand = findEntry(lists.vehicleBrands, vehicleBrand);
  return brand ? distinct(lists.vehicleModels.filter((model) => model.vehicleBrandId === brand.id).map((model) => model.name)) : [];
}

/**
 * Checks each original code of the form, as its chip shows it: the message when one of the item's brands has it, or
 * when another item uses it (see codeTakenError).
 * @param form The form as typed.
 * @param items Every item in stock.
 * @param locale The language.
 * @param editingId The id of the item being edited, which may keep its own codes.
 * @returns The message of each original code, in their order, undefined for a code that is fine.
 */
export function originalCodeMessages(form: ItemForm, items: readonly Item[], locale: Locale, editingId?: string): (string | undefined)[] {
  return form.originalCodes.map((code) =>
    form.brands.some((brand) => codeKey(brand.code) !== "" && codeKey(brand.code) === codeKey(code))
      ? ITEM_FORM_MESSAGES[locale].originalCodeInBrand
      : codeTakenError(code, items, locale, editingId),
  );
}

/**
 * Writes an item's original codes for its details.
 * @param item The item.
 * @param locale The language.
 * @returns E.g. "5U0 698 151, 5U0 698 151 A", or "Nenhum" when it has none.
 */
export function originalCodesText(item: Pick<Item, "originalCodes">, locale: Locale): string {
  return item.originalCodes.length > 0 ? item.originalCodes.join(", ") : ITEM_FORM_TEXTS[locale].none;
}

/**
 * Reads a price as typed, pasted or written in a spreadsheet, a dot and a comma meaning the same: the last one,
 * followed by one or two digits, comes before the cents, and any other one goes between thousands, followed by three
 * digits; an "R$" is optional.
 * @param text The price, e.g. "1.234,56", "1,234.56", "7.50", "89,9", "1.500" or "R$ 12".
 * @returns The price in cents, or null when it isn't a price (e.g. "1,2,3" or "1.23,00").
 */
export function parsePrice(text: string): number | null {
  const typed = text.replace(/R\$/i, "").trim();
  const parts = /^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,](\d{1,2}))?$/.exec(typed);
  if (!parts) {
    return null;
  }
  const [, reais, cents = ""] = parts;
  return Number(reais.replace(/[.,]/g, "")) * 100 + Number(cents.padEnd(2, "0"));
}

/**
 * Writes the photo picker's count and its button: how many photos are checked of the room the brand has, or that it
 * is full, and "Usar n fotos".
 * @param picked How many photos are checked.
 * @param room How many photos the brand still takes.
 * @param locale The language.
 * @returns The count, e.g. "1 de 3 fotos escolhidas" or "3 de 3 fotos escolhidas: desmarque uma para trocar.", and the
 * button, "Usar 1 foto", "Usar 2 fotos", or "Usar fotos" with none checked.
 */
export function photoPickerTexts(picked: number, room: number, locale: Locale): { count: string; use: string } {
  const texts = PHOTO_PICKER[locale];
  const count = texts.picked(picked, photoCount(room, locale), room === 1);
  return {
    count: picked >= room ? texts.full(count) : count,
    use: picked > 0 ? texts.use(photoCount(picked, locale)) : texts.useNone,
  };
}

/**
 * Finds the items whose photos the photo picker offers: the ones with a photo, of any brand, with a code, a brand's or
 * an original one, that holds the search, ignoring separators and case, as the Inventory search finds codes; the ones
 * whose code is the search first. The item being edited is left out.
 * @param items Every item in stock.
 * @param query The code as typed.
 * @param editingId The item being edited, if any.
 * @returns Up to PHOTO_SOURCES_LIMIT items, and how many more were found; none without a code.
 */
export function photoSources(items: readonly Item[], query: string, editingId?: string): { items: Item[]; more: number } {
  const key = codeKey(query);
  if (!key) {
    return { items: [], more: 0 };
  }
  const found = items.filter(
    (item) => item.id !== editingId && item.brands.some((brand) => brand.photos.length > 0) && allCodes(item).some((code) => codeKey(code).includes(key)),
  );
  const exact = (item: Item) => allCodes(item).some((code) => codeKey(code) === key);
  const sorted = [...found.filter(exact), ...found.filter((item) => !exact(item))];
  return { items: sorted.slice(0, PHOTO_SOURCES_LIMIT), more: Math.max(0, sorted.length - PHOTO_SOURCES_LIMIT) };
}

/**
 * Writes a price in cents in the Brazilian format without the currency sign, as the CSV holds it.
 * @param cents Price in cents.
 * @returns E.g. "1.234,56".
 */
export function priceInput(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Reads a change to the price field, which always shows the price formatted in reais. A digit typed or erased shifts
 * the digits, filling from the cents ("750" is "R$ 7,50"), and any other character typed is left out; a paste is read
 * as a price (see parsePrice), so "7.50" and "7,50" are the same. Past MAX_PRICE_CENTS, a digit typed is left out and
 * a paste is refused, saying so, as is a paste that isn't a price; the field keeps what it held.
 * @param held What the field holds, e.g. "R$ 7,50", or empty.
 * @param typed The field's text after the change.
 * @param locale The language of the message.
 * @returns What the field takes, empty for a price of zero, and why the change was refused, if it was.
 */
export function priceMask(held: string, typed: string, locale: Locale): { value: string; message?: string } {
  const text = (cents: number) => (cents ? priceText(cents) : "");
  // One character typed or erased: taking one character out of the longer text gives the shorter.
  const [longer, shorter] = typed.length > held.length ? [typed, held] : [held, typed];
  const oneChar =
    longer.length === shorter.length + 1 && [...longer].some((_, at) => longer.slice(0, at) + longer.slice(at + 1) === shorter);
  if (oneChar) {
    const cents = Number(typed.replace(/\D/g, "") || 0);
    return { value: cents > MAX_PRICE_CENTS ? held : text(cents) };
  }
  if (!typed.trim()) {
    return { value: "" };
  }
  const cents = parsePrice(typed);
  if (cents === null) {
    return { value: held, message: ITEM_FORM_MESSAGES[locale].priceInvalid };
  }
  return cents > MAX_PRICE_CENTS ? { value: held, message: ITEM_FORM_MESSAGES[locale].priceTooHigh } : { value: text(cents) };
}

/**
 * Writes a price in cents for the price field.
 * @param cents Price in cents.
 * @returns E.g. "R$ 1.234,56".
 */
export function priceText(cents: number): string {
  return `R$ ${priceInput(cents)}`;
}

/**
 * Reads a change to the description field, which holds ITEM_DESCRIPTION_MAX characters: a longer text, typed or
 * pasted, is cut there; and says how many it holds once it nears the limit.
 * @param typed The field's text after the change.
 * @returns What the field takes, and its counter, e.g. "24/30", from 20 characters on.
 */
export function descriptionInput(typed: string): { value: string; counter?: string } {
  const value = typed.slice(0, ITEM_DESCRIPTION_MAX);
  return value.length >= ITEM_DESCRIPTION_MAX - 10 ? { value, counter: `${value.length}/${ITEM_DESCRIPTION_MAX}` } : { value };
}

/**
 * Reads a change to a quantity field, which takes whole numbers from 0 up: digits are taken without leading zeros, and
 * a whole number with dots between thousands without its dots ("1.000"); one other character typed is left out, and
 * any other paste (a fraction, a sign, text) is refused with a message, the field keeping what it held.
 * @param held What the field holds, digits only.
 * @param typed The field's text after the change.
 * @param locale The language of the message.
 * @returns What the field takes, and why the change was refused, if it was.
 */
export function quantityInput(held: string, typed: string, locale: Locale): { value: string; message?: string } {
  const text = typed.trim();
  if (/^(\d*|\d{1,3}(\.\d{3})+)$/.test(text)) {
    return { value: text.replace(/\./g, "").replace(/^0+(?=\d)/, "") };
  }
  // One character typed among the digits held, e.g. "12," from "12".
  const oneTyped = typed.length === held.length + 1 && typed.replace(/\D/g, "") === held;
  return oneTyped ? { value: held } : { value: held, message: ITEM_FORM_MESSAGES[locale].quantityInvalid };
}

/**
 * Splits codes typed or pasted at once, at commas, semicolons and line breaks.
 * @param text E.g. "5U0 698 151; 5U0 698 151 A".
 * @returns The codes, trimmed and uppercase, without empty ones, e.g. ["5U0 698 151", "5U0 698 151 A"].
 */
export function splitCodes(text: string): string[] {
  return text
    .split(CODE_SEPARATORS)
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);
}

/**
 * Checks each vehicle's line: its brand is required and must be in the list, and so must its model, under that brand,
 * when it has one; its generation, when typed, must be read as years (see readGeneration) and its version fit
 * VEHICLE_VERSION_MAX; a vehicle appears once, and Universal alone.
 * @param vehicles The vehicles as typed.
 * @param lists The lists the API keeps.
 * @param locale The language of the messages.
 * @returns The message of each line's fields that can't be saved, in the lines' order.
 */
export function vehicleFormErrors(vehicles: readonly ItemVehicleForm[], lists: ItemLists, locale: Locale): ItemVehicleFormErrors[] {
  return vehicles.map((each, index) => {
    const brand = findEntry(lists.vehicleBrands, each.vehicleBrand);
    const universal = vehicles.length > 1 && optionKey(each.vehicleBrand) === optionKey(UNIVERSAL_BRAND);
    const vehicleBrand = universal
      ? ITEM_FORM_MESSAGES[locale].universalAlone
      : listedMessage(each.vehicleBrand, lists.vehicleBrands, ITEM_FORM_MESSAGES[locale].vehicleBrand, ITEM_FORM_MESSAGES[locale].vehicleBrandNotListed);
    // A model is checked within a listed brand; without one, the brand's message says what to do first.
    const brandModels = brand ? lists.vehicleModels.filter((model) => model.vehicleBrandId === brand.id) : [];
    const key = vehicleKey(vehicleOfForm(each));
    const repeated = each.vehicleBrand.trim() !== "" && vehicles.slice(0, index).some((other) => vehicleKey(vehicleOfForm(other)) === key);
    const vehicleModel = repeated
      ? ITEM_FORM_MESSAGES[locale].vehicleRepeated
      : brand && listedMessage(each.vehicleModel, brandModels, undefined, ITEM_FORM_MESSAGES[locale].vehicleModelNotListed);
    const generation = readGeneration(each.generation ?? "") ? undefined : ITEM_FORM_MESSAGES[locale].generationInvalid;
    const typedVersion = (each.version ?? "").trim();
    const version =
      typedVersion.length > VEHICLE_VERSION_MAX
        ? ITEM_FORM_MESSAGES[locale].versionTooLong
        : typedVersion && !(each.generation ?? "").trim()
          ? ITEM_FORM_MESSAGES[locale].versionNeedsGeneration
          : undefined;
    return {
      ...(vehicleBrand && { vehicleBrand }),
      ...(vehicleModel && { vehicleModel }),
      ...(generation && { generation }),
      ...(version && { version }),
    };
  });
}

/**
 * Turns a vehicle's line into the vehicle sent to the API: the names start with a capital letter, the model is empty
 * when not given, the generation is read into its years, and the generation and version are left out when not given
 * (a generation that can't be read too, which vehicleFormErrors refuses first).
 * @param vehicle The vehicle's line as typed.
 * @returns The vehicle as itemCreateSchema takes it.
 */
export function vehicleOfForm(vehicle: ItemVehicleForm): ItemVehicleCreate {
  const generation = readGeneration(vehicle.generation ?? "");
  return {
    vehicleBrand: capitalizeFirst(vehicle.vehicleBrand),
    vehicleModel: vehicle.vehicleModel.trim() ? capitalizeFirst(vehicle.vehicleModel) : "",
    ...(generation?.firstYear != null && generation),
    ...(vehicle.version?.trim() && { version: capitalizeFirst(vehicle.version) }),
  };
}

/**
 * Writes out a vehicle an item fits, as its details list it and the form's chip names it on a phone: its brand and
 * model, then its generation and version when it has them.
 * @param vehicle The vehicle, its model empty or null for any model.
 * @param locale The language.
 * @returns E.g. "Volkswagen Gol G5", "Chevrolet Monza 85/90 1.6 GLX", or "Volkswagen (qualquer modelo)".
 */
export function vehicleText(
  vehicle: Pick<ItemVehicle, "vehicleBrand" | "firstYear" | "lastYear"> & { vehicleModel?: string | null; version?: string | null },
  locale: Locale,
): string {
  const named = vehicle.vehicleModel
    ? vehicleLabel({ vehicleBrand: vehicle.vehicleBrand, vehicleModel: vehicle.vehicleModel })
    : ITEM_FORM_TEXTS[locale].anyModel(vehicle.vehicleBrand);
  return [named, generationLabel(vehicle), vehicle.version].filter(Boolean).join(" ");
}

/**
 * Writes out each vehicle an item fits for its details.
 * @param item The item.
 * @param locale The language.
 * @returns E.g. "Volkswagen Gol G5, Chevrolet Monza 85/90 1.6 GLX, Volkswagen (qualquer modelo)".
 */
export function vehiclesText(item: Pick<Item, "vehicles">, locale: Locale): string {
  return item.vehicles.map((vehicle) => vehicleText(vehicle, locale)).join(", ");
}

/**
 * Writes some fields into a form: the item's, or its first brand's or first vehicle's, as the tutorial names them.
 * @param form The form as typed.
 * @param values The fields to write, e.g. { name: "Junta", quantity: "1" }.
 * @returns A new form with the values.
 */
export function withFormValues(form: ItemForm, values: Partial<Record<FormField, string>>): ItemForm {
  const entries = Object.entries(values) as [FormField, string][];
  /** The values of one kind of field. */
  const of = (labels: object) => Object.fromEntries(entries.filter(([field]) => field in labels));
  const item = Object.fromEntries(
    entries.filter(([field]) => !(field in BRAND_FIELD_LABELS[DEFAULT_LOCALE]) && !(field in VEHICLE_FIELD_LABELS[DEFAULT_LOCALE])),
  );
  const [first, ...others] = form.brands;
  const [vehicle, ...moreVehicles] = form.vehicles;
  return {
    ...form,
    ...item,
    vehicles: [{ ...vehicle, ...of(VEHICLE_FIELD_LABELS[DEFAULT_LOCALE]) }, ...moreVehicles],
    brands: [{ ...first, ...of(BRAND_FIELD_LABELS[DEFAULT_LOCALE]) }, ...others],
  };
}
