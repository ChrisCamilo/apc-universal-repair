import assert from "node:assert/strict";
import { test } from "node:test";
import { checkNames, confirmedItem, itemChecks, rowChecks, statusFilters } from "./itemChecks.ts";
import { EMPTY_ITEM_FILTERS, listItems } from "./itemFilters.ts";
import { editedForm, duplicateForm, itemFormBody, itemFormChanged, itemFormOf } from "./itemForm.ts";
import { itemCreateSchema, itemSchema, type Item } from "./items.ts";
import { testItem } from "./testItems.ts";

// The fields of an item still to check: which ones an item and a brand's row have, how one is confirmed, on its own or
// by changing it in the form, and the chip and the filter that find the items with any.

const A = "00000000-0000-4000-8000-0000000000a1";
const B = "00000000-0000-4000-8000-0000000000b1";
/** A belt of two brands: the first with its code and the item's name to check, the second with its color. */
const BELT: Item = testItem({
  name: "Correia",
  brands: [
    { id: A, partBrand: "Gates", code: "CT-488", color: "N/A", location: "A-2", quantity: 7, unitPriceCents: 100, photos: [], check: ["name", "code"] },
    { id: B, partBrand: "Dayco", code: "94488", color: "PRETO", location: "C-1", quantity: 1, unitPriceCents: 100, photos: [], check: ["color"] },
  ],
});
/** A part with nothing to check. */
const PLUG = testItem({ name: "Vela", code: "BPR6ES" });

// Lists the fields to check of an item of two brands and of each brand's row: the item's name counts for both rows, a
// brand's code only for its own; an item with none has none.
test("Shared: an item's fields to check are its brands', the name's on every row", () => {
  assert.deepEqual(itemChecks(BELT), ["name", "code", "color"]);
  assert.deepEqual(rowChecks({ item: BELT, brand: BELT.brands[0] }), ["name", "code"]);
  assert.deepEqual(rowChecks({ item: BELT, brand: BELT.brands[1] }), ["name", "color"]);
  assert.deepEqual(itemChecks(PLUG), []);
  assert.equal(checkNames(itemChecks(BELT), "pt-BR"), "nome, código, cor");
  assert.equal(checkNames([], "pt-BR"), "");
});

// Confirms a brand's code and checks only its mark goes; then confirms the name from the other brand, which takes it off
// the brand that held it.
test("Shared: a field is confirmed on its brand, the name on every brand", () => {
  const code = confirmedItem(BELT, A, "code");
  assert.deepEqual(code.brands.map((brand) => brand.check), [["name"], ["color"]]);
  assert.deepEqual(confirmedItem(code, B, "name").brands.map((brand) => brand.check), [[], ["color"]]);
  assert.deepEqual(BELT.brands[0].check, ["name", "code"], "the item given stays as it was");
});

// Types over a code to check in the form, then over the name, and takes a brand out, and checks each change confirms
// only its own field, and that a field written again with the same value keeps its mark.
test("Shared: changing a field to check in the form confirms it", () => {
  const form = itemFormOf(BELT);
  const [first, second] = form.brands;
  const coded = editedForm(form, { ...form, brands: [{ ...first, code: "CT-489" }, second] });
  assert.deepEqual(coded.brands.map((brand) => brand.check), [["name"], ["color"]]);
  const named = editedForm(coded, { ...coded, name: "Correia dentada" });
  assert.deepEqual(named.brands.map((brand) => brand.check), [[], ["color"]]);
  assert.deepEqual(editedForm(form, { ...form, brands: [{ ...first, code: first.code }, second] }).brands[0].check, ["name", "code"]);
  assert.deepEqual(editedForm(form, { ...form, brands: [second] }).brands.map((brand) => brand.check), [["color"]]);
  assert.equal(itemFormChanged(form, BELT, []), false);
  assert.equal(itemFormChanged(confirmedForm(form), BELT, []), true, "a mark taken off is a change to save");
  assert.deepEqual(itemFormBody(named, []).brands.map((brand) => brand.check), [[], ["color"]]);
});

/** Takes every mark off a form, leaving its values. */
function confirmedForm(form: ReturnType<typeof itemFormOf>) {
  return { ...form, brands: form.brands.map((brand) => ({ ...brand, check: [] })) };
}

// Duplicates the belt and checks the copy keeps the marks of what it copies, and not the code's, which starts empty.
test("Shared: a duplicated item keeps the marks of the fields it copies", () => {
  assert.deepEqual(duplicateForm(BELT).brands.map((brand) => brand.check), [["name"], ["color"]]);
  assert.equal("check" in duplicateForm(PLUG).brands[0], false);
});

// Lists the stock's chips with an item to check, without one, and with that chip on once the last is confirmed.
test("Shared: the chip of the items to check shows only while there are any", () => {
  const values = (stock: Item[], chosen: "check" | null) => statusFilters(stock, chosen).map(({ value, count }) => `${value} ${count}`);
  assert.deepEqual(values([BELT, PLUG], null), ["low 0", "out 0", "check 1"]);
  assert.deepEqual(values([PLUG], null), ["low 0", "out 0"]);
  assert.deepEqual(values([PLUG], "check"), ["low 0", "out 0", "check 0"]);
});

// Asks the list for the items to check and checks only the belt comes.
test("Shared: the list finds the items with any field to check", () => {
  assert.deepEqual(listItems([BELT, PLUG], { ...EMPTY_ITEM_FILTERS, status: "check" }).items, [BELT]);
});

// Reads an item sent with its fields to check repeated and out of order, one sent with none and one with an unknown
// field, and checks the first is tidied, the second left alone and the third refused; an item answered without the list
// still reads, as from a server of before.
test("Shared: the fields to check are read once each and in order", () => {
  const body = itemFormBody(itemFormOf(PLUG), []);
  const sent = (check: unknown) => itemCreateSchema.safeParse({ ...body, brands: [{ ...body.brands[0], id: undefined, check }] });
  assert.deepEqual(sent(["color", "name", "color"]).data?.brands[0].check, ["name", "color"]);
  assert.equal(sent(undefined).data?.brands[0].check, undefined);
  assert.equal(sent(["price"]).success, false);
  assert.equal(itemSchema.safeParse(PLUG).success, true);
});
