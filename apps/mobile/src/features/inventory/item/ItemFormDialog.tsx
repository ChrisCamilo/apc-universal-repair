import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { EMPTY_CATALOG, vehicleSuggestions, type Catalog } from '@apc/domain/catalog';
import { copyIcon, pencilIcon, plusIcon } from '@apc/tokens/icons';
import { checkLabel, confirmedItem, itemChecks } from '@apc/domain/item-checks';
import { capitalizeFirst, colorText, MAX_QUANTITY, type CheckField, type Item } from '@apc/domain/items';
import {
  BRAND_FIELD_LABELS,
  codeTakenError,
  colorInput,
  descriptionInput,
  editedForm,
  EMPTY_BRAND_FORM,
  EMPTY_ITEM_FORM,
  hasFormErrors,
  ITEM_FIELD_LABELS,
  ITEM_NOTE_LABELS,
  ITEM_UNCHANGED_MESSAGE,
  itemFormBody,
  itemFormChanged,
  itemFormErrors,
  itemFormOf,
  itemFormOptions,
  ORIGINAL_CODES_LABEL,
  originalCodeMessages,
  PHOTO_PICKER,
  POSITION_CHOICES,
  PRICE_PLACEHOLDER,
  priceMask,
  quantityInput,
  SIDE_CHOICES,
  type BrandField,
  type ItemBrandFormErrors,
  type ItemField,
  type ItemForm,
  type ItemFormErrors,
  type NoteField,
} from '@apc/domain/item-form';
import { ITEM_LIST_TEXTS, type ItemListKind, type ItemLists } from '@apc/domain/lists';
import { copiedPhotos, ITEM_PHOTO_LIMIT, photoParts, photosChanged } from '@apc/domain/photos';
import { confirmOperation, itemOperations, type QueuedOperation } from '@apc/domain/sync-queue';
import { heldPhotos } from '../../sync/photoCache';
import { apiUrl } from '../../../app/api';
import { newId } from '../../../app/ids';
import { Button } from '../../../components/Button';
import { Combobox } from '../../../components/Combobox';
import { Dialog } from '../../../components/Dialog';
import { ImageUpload, type UploadPhoto } from '../../../components/ImageUpload';
import { Segmented } from '../../../components/Segmented';
import { Stepper } from '../../../components/Stepper';
import { TextField } from '../../../components/TextField';
import { useToast } from '../../../components/Toast';
import { Heading, Label } from '../../../components/Typography';
import { tourTarget } from '../../../components/Tour';
import { CodeListField } from './CodeListField';
import { DeleteItemDialog } from './DeleteItemDialog';
import { ItemDetails, RemoveItemButton } from './ItemDetails';
import { useStyles } from './ItemFormDialog.styles';
import { enqueue } from '../../sync/inventoryCopy';
import { pickPhotos, takePhoto } from '../photos/photos';
import { photosOperation } from '../../sync/queuedPhotos';
import { DuplicateItemDialog } from './DuplicateItemDialog';
import { PhotoPickerDialog } from '../photos/PhotoPickerDialog';
import type { CreateListEntry } from '../lists/useItemLists';
import { VehiclesField } from './VehiclesField';
import { useLocale } from '../../../app/locale';
import { COMMON_TEXTS } from '@apc/domain/app-texts';
import { INVENTORY_SCREEN_TEXTS } from '@apc/domain/inventory-texts';
import type { Locale } from '@apc/domain/locale';

// The form that creates a new item or edits one, the same as the web on a phone, as in the Novo item mockup: the × and
// "Novo item", or the item's name, on top, the content scrolling under it in one column, and "Salvar item", or "Salvar
// alterações", across the bottom. First what the item's brands share (name, category, a short description of up to 30
// characters, cut there as it is typed or pasted and counted from 20 on, the part's material, the vehicles it fits, position
// and side in full words with N/A, the minimum stock as a stepper (see Stepper) and the vehicle maker's original codes,
// typed as chips, each shown with its message when a brand of the item or another item has it; see CodeListField),
// then a raised card for each brand that makes the part, with its photos, taken with the camera or picked from the
// gallery, its part brand and code, then its quantity and price side by side, and its color and location. The
// vehicles are chips, and "Adicionar veículo" opens a new one's brand, model, generation and version, the last two
// offering what the catalog holds for the model (the generations numbered, the versions of the one chosen), checked before it joins them (see VehiclesField); a dashed "Adicionar marca" adds a blank brand, and each brand's "Remover" takes it out while another
// is left. Category, part brands and the vehicles' brands and models are comboboxes of the lists the API keeps, where
// "+ Criar" adds a new name to its list, picks it and says so in a toast; a vehicle's model only lists its brand's
// models, is created under that brand, stays locked until a brand of the list is chosen and clears when the brand
// changes to one without it. A name not in its list can't be saved: the field points to "+ Criar". A code turns uppercase while typing and says at once when another item uses it; a color turns uppercase while typing
// too (see colorInput); the texts start with a
// capital letter when leaving the field and again on save; the quantities take whole numbers only, up to a million,
// and a pasted fraction or text is refused, saying so; and the price always shows in reais, digits filling from the
// cents, a pasted price read with a dot or a comma alike, up to a million (see priceMask). Saving checks the required
// fields, a part brand or code repeated in the item and a code another item uses, then queues the item with its brands
// and each brand's photos when they changed (see @apc/domain/sync-queue), which show in the Inventory at once and go to
// the server as soon as it can be reached, shows a toast and says so: up to 3
// a brand, the first the cover, picked from the phone's library; while a brand has room, "Usar fotos de outra peça" under
// them adds copies of other items' photos, checked in the photo picker (see PhotoPickerDialog). An edit that changes
// nothing isn't queued, and an info toast says so. Opened on an item's
// details, the same dialog shows the item (scrolled to a brand's card when opened on it, as a brand's card in the list
// does), with Editar: nothing can be changed or saved until Editar unlocks the fields in place, no field started on so
// the keyboard doesn't rise, and the bottom turns into Salvar alterações, which saves like the edit form. The details
// may also offer Duplicar, which
// asks whether the copy takes the photos too (see DuplicateItemDialog), over the details since a modal opens over
// another only from inside it, and hands the answer over. The owner may open it with values and photos filled in, as a
// duplicated item's are, and follow what is typed, as the Inventory tutorial does, whose tour points at the name, at the first brand's
// code and quantity, and at the buttons. The details follow the Detalhes mockup, as the web does on a phone (see
// ItemDetails): a ← back to the list in place of the × and Fechar, Duplicar and Editar sharing the bottom, each with its
// icon, and the red round Excluir at the right, which asks to confirm over the details (see DeleteItemDialog), deletes
// the item and hands it over. A field still to check shows in the danger color with "Conferir"; in the details "Conferido"
// beside it confirms it at once, queued as any change, and in the form changing it does, once saved (see item-checks).

type ItemFormDialogProps = {
  open: boolean;
  /** The item to edit; a new item when left out. */
  item?: Item;
  /** Opens on the item's details, read-only until Editar. */
  details?: boolean;
  /** The id of the brand whose section the details open scrolled to, e.g. a brand's card tapped in the list. */
  scrollToBrand?: string;
  /** Every item in stock, for the colors and the code check. */
  items: Item[];
  /** The lists the comboboxes pick from. */
  lists: ItemLists;
  /** The vehicle catalog, for the generations and versions a vehicle's fields offer; none while it isn't loaded. */
  catalog?: Catalog;
  /** Creates a name in one of the lists. */
  onCreateEntry: CreateListEntry;
  onClose: () => void;
  /** Called once the item's change is queued. */
  onSaved: () => void;
  /** Values the form opens with instead of the item's own, e.g. filled in by the tutorial. */
  initialForm?: ItemForm;
  /** Each brand's photos the form opens with instead of the item's own, e.g. a duplicated item's copies. */
  initialPhotos?: UploadPhoto[][];
  /** Called with the item without the mark once a field to check is confirmed in its details. */
  onConfirmed?: (item: Item) => void;
  /** Offers Duplicar in the details, called with the item and whether the copy takes the photos too. */
  onDuplicate?: (item: Item, withPhotos: boolean) => void;
  /** Called with the form as typed and whether it shows the details, on each change, e.g. for the tutorial. */
  onFormChange?: (form: ItemForm, viewing: boolean, photos: readonly UploadPhoto[][]) => void;
  /** Offers Excluir in the details, which asks to confirm and deletes the item; called with it once it is gone. */
  onDeleted?: (item: Item) => void;
  /** Called as Excluir's confirmation opens and closes, e.g. for the tutorial. */
  onRemovingChange?: (removing: boolean) => void;
};

/**
 * Names a brand's section, and its photos, for the screen and screen readers.
 * @param index The brand's place in the form.
 * @param count How many brands the form has.
 * @param locale The language.
 * @returns E.g. "Marca 2", and "Fotos da marca 2"; the photos of an item of one brand are the item's.
 */
function brandNames(index: number, count: number, locale: Locale): { section: string; photos: string } {
  const texts = INVENTORY_SCREEN_TEXTS[locale].form;
  return { section: texts.brand(index + 1), photos: count === 1 ? texts.photos : texts.brandPhotos(index + 1) };
}

export function ItemFormDialog({
  open,
  item,
  details = false,
  scrollToBrand,
  items,
  lists,
  catalog = EMPTY_CATALOG,
  onCreateEntry,
  onClose,
  onSaved,
  onConfirmed,
  initialForm,
  initialPhotos,
  onDuplicate,
  onFormChange,
  onDeleted,
  onRemovingChange,
}: ItemFormDialogProps) {
  const { locale } = useLocale();
  const texts = INVENTORY_SCREEN_TEXTS[locale];
  const common = COMMON_TEXTS[locale];
  const toast = useToast();
  const { styles, ids } = useStyles();
  const [viewing, setViewing] = useState(details && item !== undefined);
  // The content's scroll, and where the brand the details open on sits in it: the fields' top, the brands' top in
  // them and the brand's top in those, each from its own layout.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const brandAt = useRef<{ fields?: number; brands?: number; brand?: number; scrolled?: boolean }>({});
  const [form, setForm] = useState<ItemForm>(() => initialForm ?? (item ? itemFormOf(item) : EMPTY_ITEM_FORM));
  // Each brand's photos, in the order of the form's brands; a brand the form fills in for the item keeps its own.
  const [photos, setPhotos] = useState<UploadPhoto[][]>(
    () => initialPhotos ?? form.brands.map((brand) => heldPhotos(item?.brands.find((held) => held.id === brand.id)?.photos ?? [])),
  );
  const [errors, setErrors] = useState<ItemFormErrors>({});
  const [saving, setSaving] = useState(false);
  // Whether Duplicar's question is open, and Excluir's.
  const [asking, setAsking] = useState(false);
  // The brand whose photos the photo picker adds to, while it is open; each opening starts a new picker.
  const [picker, setPicker] = useState<{ brand: number | null; session: number }>({ brand: null, session: 0 });
  const [removing, setRemoving] = useState(false);
  // How many names are being created; saving waits for them.
  const [creating, setCreating] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const options = itemFormOptions(items, lists);

  /** Changes the form, a field to check that gets another value counting as confirmed. */
  const edit = (next: (typed: ItemForm) => ItemForm) => setForm((typed) => editedForm(typed, next(typed)));
  /** The mark of a field still to check among some, or none. */
  const markOf = (checks: readonly CheckField[] | undefined, field: CheckField) => (checks?.includes(field) ? texts.checks.mark : undefined);

  // Tell the owner what the form holds as it changes.
  useEffect(() => {
    onFormChange?.(form, viewing, photos);
  }, [form, viewing, photos, onFormChange]);

  // Tell the owner whether Excluir's confirmation is open.
  useEffect(() => {
    onRemovingChange?.(open && removing);
  }, [open, removing, onRemovingChange]);

  /**
   * Takes a layout on the way to the brand the details open on and, once all three are in, scrolls to it, once.
   * @param part Which of the fields, the brands and the brand laid out.
   * @param y Its top in its parent.
   */
  const placeBrand = (part: 'fields' | 'brands' | 'brand', y: number) => {
    const at = brandAt.current;
    at[part] = y;
    if (!at.scrolled && at.fields !== undefined && at.brands !== undefined && at.brand !== undefined) {
      at.scrolled = true;
      scroll.current?.scrollTo({ y: at.fields + at.brands + at.brand, animated: false });
    }
  };

  /** Takes a field's new value and drops its message. */
  const change = (field: ItemField, value: string) => {
    edit((typed) => ({ ...typed, [field]: value }));
    setErrors((shown) => ({ ...shown, [field]: undefined }));
  };

  /** Takes a note's new value, the description cut at its limit, and drops its message. */
  const changeNote = (field: NoteField, value: string) => {
    edit((typed) => ({ ...typed, [field]: field === 'description' ? descriptionInput(value).value : value }));
    setErrors((shown) => ({ ...shown, description: undefined }));
  };

  /** Sets the message of a brand's field, or drops it. */
  const brandError = (index: number, field: keyof ItemBrandFormErrors, message: string | undefined) =>
    setErrors((shown) => {
      const brands = [...(shown.brands ?? [])];
      brands[index] = { ...brands[index], [field]: message };
      return { ...shown, brands };
    });

  /** Takes a field of a brand's new value and drops its message. */
  const changeBrand = (index: number, field: BrandField, value: string) => {
    edit((typed) => ({ ...typed, brands: typed.brands.map((brand, at) => (at === index ? { ...brand, [field]: value } : brand)) }));
    if (field !== 'color' && field !== 'location') {
      brandError(index, field, undefined);
    }
  };

  /** Takes a brand's code in uppercase and says at once when another item uses it. */
  const changeCode = (index: number, value: string) => {
    changeBrand(index, 'code', value.toUpperCase());
    brandError(index, 'code', codeTakenError(value, items, locale, item?.id));
  };

  /** Takes a brand's whole quantity, leaving out what isn't one; a paste that isn't one is refused, saying so. */
  const changeQuantity = (index: number, value: string) => {
    const read = quantityInput(form.brands[index].quantity, value, locale);
    changeBrand(index, 'quantity', read.value);
    brandError(index, 'quantity', read.message);
  };

  /** Takes the minimum, a whole quantity, as changeQuantity does a brand's. */
  const changeMinimum = (value: string) => {
    const read = quantityInput(form.minQuantity, value, locale);
    change('minQuantity', read.value);
    setErrors((shown) => ({ ...shown, minQuantity: read.message }));
  };

  /** Takes a brand's price through the BRL mask; a paste that isn't a price, or passes the limit, is refused, saying so. */
  const changePrice = (index: number, value: string) => {
    const read = priceMask(form.brands[index].price, value, locale);
    changeBrand(index, 'price', read.value);
    brandError(index, 'price', read.message);
  };

  /** Adds a blank brand at the end, with no photos. */
  const addBrand = () => {
    setForm((typed) => ({ ...typed, brands: [...typed.brands, EMPTY_BRAND_FORM] }));
    setPhotos((held) => [...held, []]);
  };

  /** Takes a brand out of the form, with its photos and its messages. */
  const removeBrand = (index: number) => {
    setForm((typed) => ({ ...typed, brands: typed.brands.filter((_, at) => at !== index) }));
    setPhotos((held) => held.filter((_, at) => at !== index));
    setErrors((shown) => ({ ...shown, brands: shown.brands?.filter((_, at) => at !== index) }));
  };

  /**
   * Creates a name typed in a combobox in its list, a vehicle model under its line's brand, and fills the field with
   * the name as the list holds it; a toast says it was created, or that it couldn't be, leaving the typed name.
   * @param kind The list.
   * @param fill Fills the field with the name as the list holds it.
   * @param vehicleBrandId The vehicle brand a new vehicle model goes under.
   * @returns What the combobox calls with the typed name.
   */
  const create = (kind: ItemListKind, fill: (name: string) => void, vehicleBrandId?: string) => async (typed: string) => {
    setCreating((count) => count + 1);
    const entry = await onCreateEntry(kind, typed, vehicleBrandId);
    setCreating((count) => count - 1);
    if (!entry) {
      toast.error(ITEM_LIST_TEXTS[locale][kind].createFailed);
      return;
    }
    fill(entry.name);
    toast.success(ITEM_LIST_TEXTS[locale][kind].created(entry.name));
  };

  /** Tells whether any brand's photos differ from what the item holds. */
  const photosEdited = () =>
    form.brands.some((brand, index) => {
      const held = item?.brands.find((each) => each.id === brand.id)?.photos ?? [];
      return photosChanged(photoParts(photos[index], held, apiUrl()), held);
    });

  /**
   * Confirms a field to check of the item in its details: queues it, takes the mark off the form and hands the item
   * over; a toast says so, or that it couldn't be, leaving the mark.
   * @param brandId The brand that holds the mark.
   * @param field The field.
   */
  const confirm = async (brandId: string, field: CheckField) => {
    if (!item) {
      return;
    }
    setConfirming(true);
    try {
      await enqueue([confirmOperation(item, brandId, field, { id: newId(), at: new Date().toISOString() })]);
    } catch {
      toast.error(texts.checks.failed(checkLabel(field, locale)));
      return;
    } finally {
      setConfirming(false);
    }
    setForm((typed) => confirmedItem(typed, brandId, field));
    toast.success(texts.checks.confirmed(checkLabel(field, locale)));
    onConfirmed?.(confirmedItem(item, brandId, field));
  };

  /**
   * Checks the form and queues the item with its brands' photos, or shows what keeps it from being saved; an edit that
   * changes nothing isn't queued, and an info toast says so.
   */
  const save = async () => {
    const found = itemFormErrors(form, items, lists, locale, item?.id);
    setErrors(found);
    if (hasFormErrors(found)) {
      return;
    }
    if (item && !itemFormChanged(form, item, options.colors) && !photosEdited()) {
      toast.info(ITEM_UNCHANGED_MESSAGE[locale]);
      onClose();
      return;
    }
    setSaving(true);
    const { operations, itemId, brandIds, label } = itemOperations(itemFormBody(form, options.colors), item, { newId, at: new Date().toISOString() });
    try {
      const changes: QueuedOperation[] = [...operations];
      for (const [index, brandId] of brandIds.entries()) {
        const held = item?.brands.find((each) => each.id === brandId)?.photos ?? [];
        const photosChange = await photosOperation({ itemId, brandId, label }, held, photos[index]);
        if (photosChange) {
          changes.push(photosChange);
        }
      }
      await enqueue(changes);
    } catch {
      setSaving(false);
      toast.error(texts.form.saveFailed);
      return;
    }
    setSaving(false);
    toast.success(item ? texts.form.saved(label) : texts.form.created(label));
    onSaved();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={viewing ? texts.form.details : item ? item.name : texts.form.new}
      closable={!viewing}
      back={viewing ? texts.form.back : undefined}
      headerAction={
        viewing && onDeleted ? (
          <View ref={tourTarget('form-delete')} collapsable={false}>
            <RemoveItemButton onPress={() => setRemoving(true)} />
          </View>
        ) : undefined
      }
      scrollRef={scroll}
      actions={
        viewing ? (
          <>
            {onDuplicate && (
              <View style={styles.action} testID={ids.action}>
                <Button variant="secondary" icon={copyIcon} align="stretch" onPress={() => setAsking(true)}>
                  {texts.form.duplicate}
                </Button>
              </View>
            )}
            <View ref={tourTarget('form-edit')} collapsable={false} style={styles.action} testID={ids.action}>
              <Button icon={pencilIcon} align="stretch" onPress={() => setViewing(false)}>
                {common.edit}
              </Button>
            </View>
          </>
        ) : (
          <View ref={tourTarget('form-save')} collapsable={false} style={styles.action} testID={ids.action}>
            <Button align="stretch" loading={saving || creating > 0} onPress={save}>
              {item ? texts.form.saveChanges : texts.form.saveItem}
            </Button>
          </View>
        )
      }
    >
      {viewing && item ? (
        <ItemDetails item={item} photos={photos} scrollToBrand={scrollToBrand} onPlaceBrand={placeBrand} onConfirm={confirm} confirming={confirming} />
      ) : (
        <View style={styles.fields} testID={ids.fields}>
          <View ref={tourTarget('form-name')} collapsable={false}>
            <TextField
              label={ITEM_FIELD_LABELS[locale].name}
              placeholder={texts.form.nameExample}
              value={form.name}
              onValueChange={(value) => change('name', value)}
              onBlur={() => change('name', form.name.trim() ? capitalizeFirst(form.name) : form.name)}
              error={errors.name}
              mark={markOf(itemChecks(form), 'name')}
            />
          </View>
          <Combobox
            label={ITEM_FIELD_LABELS[locale].category}
            value={form.category}
            onValueChange={(value) => change('category', value)}
            options={options.categories}
            onCreate={create('categories', (created) => change('category', created))}
            noun={texts.combos.category.noun}
            toggleLabel={texts.combos.category.toggle}
            emptyLabel={texts.combos.category.empty}
            error={errors.category}
          />
          <TextField
            label={ITEM_NOTE_LABELS[locale].description}
            placeholder={texts.form.descriptionExample}
            value={form.description ?? ''}
            onValueChange={(value) => changeNote('description', value)}
            helper={descriptionInput(form.description ?? '').counter}
            error={errors.description}
            mark={markOf(itemChecks(form), 'description')}
          />
          <TextField
            label={ITEM_NOTE_LABELS[locale].material}
            placeholder={texts.form.materialExample}
            value={form.material ?? ''}
            onValueChange={(value) => changeNote('material', value)}
          />
          <VehiclesField
            vehicles={form.vehicles}
            errors={errors.vehicles}
            lists={lists}
            brands={options.vehicleBrands}
            suggest={(vehicle) => vehicleSuggestions(catalog, vehicle)}
            onVehiclesChange={(vehicles) => {
              setForm((typed) => ({ ...typed, vehicles }));
              setErrors((shown) => ({ ...shown, vehicles: undefined }));
            }}
            onCreate={create}
          />
          <View style={styles.choice} testID={ids.choice}>
            <Label>{ITEM_FIELD_LABELS[locale].position}</Label>
            <Segmented
              label={ITEM_FIELD_LABELS[locale].position}
              options={POSITION_CHOICES[locale]}
              fill
              value={form.position}
              onValueChange={(value) => change('position', value)}
            />
          </View>
          <View style={styles.choice} testID={ids.choice}>
            <Label>{ITEM_FIELD_LABELS[locale].side}</Label>
            <Segmented
              label={ITEM_FIELD_LABELS[locale].side}
              options={SIDE_CHOICES[locale]}
              fill
              value={form.side}
              onValueChange={(value) => change('side', value)}
            />
          </View>
          <Stepper
            label={ITEM_FIELD_LABELS[locale].minQuantity}
            value={form.minQuantity}
            onValueChange={changeMinimum}
            max={MAX_QUANTITY}
            error={errors.minQuantity}
            helper={texts.form.minimumHintShort}
          />
          <CodeListField
            label={ORIGINAL_CODES_LABEL[locale]}
            codes={form.originalCodes}
            onCodesChange={(codes) => setForm((typed) => ({ ...typed, originalCodes: codes }))}
            messages={originalCodeMessages(form, items, locale, item?.id)}
            helper={texts.form.codesHintShort}
          />
          <View style={styles.brands} testID={ids.brands}>
            {form.brands.map((brand, index) => {
              const names = brandNames(index, form.brands.length, locale);
              const shown = errors.brands?.[index] ?? {};
              // A brand opened with a field to check has its fields one a line, so a value fits beside its "Conferir".
              const stacked = brand.check !== undefined;
              // The tutorial points at the first brand's code and quantity.
              const tour = (target: 'form-code' | 'form-quantity') => (index === 0 ? tourTarget(target) : undefined);
              return (
                <View key={brand.id ?? `new-${index}`} role="group" accessibilityLabel={names.section} style={styles.brand} testID={ids.brand}>
                  <View style={styles.brandHead} testID={ids.brandHead}>
                    <Heading level={4}>{names.section}</Heading>
                    {form.brands.length > 1 && (
                      <Button variant="secondary" size="sm" label={texts.form.removeNamed(names.section)} onPress={() => removeBrand(index)}>
                        {common.remove}
                      </Button>
                    )}
                  </View>
                  <View ref={index === 0 ? tourTarget('form-photos') : undefined} collapsable={false}>
                    <ImageUpload
                      label={names.photos}
                      photos={photos[index] ?? []}
                      onPhotosChange={(next) => setPhotos((held) => held.map((each, at) => (at === index ? next : each)))}
                      limit={ITEM_PHOTO_LIMIT}
                      onPick={pickPhotos}
                      onTake={takePhoto}
                      tour={index === 0 ? 'photo-remove' : undefined}
                    />
                  </View>
                  {(photos[index]?.length ?? 0) < ITEM_PHOTO_LIMIT && (
                    <View style={styles.pickPhotos} testID={ids.pickPhotos}>
                      <Button
                        variant="secondary"
                        size="sm"
                        label={texts.form.photosFor(PHOTO_PICKER[locale].open, names.section)}
                        onPress={() => setPicker((current) => ({ brand: index, session: current.session + 1 }))}
                      >
                        {PHOTO_PICKER[locale].open}
                      </Button>
                    </View>
                  )}
                  <Combobox
                    label={BRAND_FIELD_LABELS[locale].partBrand}
                    value={brand.partBrand}
                    onValueChange={(value) => changeBrand(index, 'partBrand', value)}
                    options={options.partBrands}
                    onCreate={create('partBrands', (created) => changeBrand(index, 'partBrand', created))}
                    noun={texts.combos.partBrand.noun}
                    toggleLabel={texts.combos.partBrand.toggle}
                    emptyLabel={texts.combos.partBrand.empty}
                    error={shown.partBrand}
                    mark={markOf(brand.check, 'partBrand')}
                  />
                  <View ref={tour('form-code')} collapsable={false}>
                    <TextField
                      label={BRAND_FIELD_LABELS[locale].code}
                      value={brand.code}
                      onValueChange={(value) => changeCode(index, value)}
                      error={shown.code}
                      mark={markOf(brand.check, 'code')}
                    />
                  </View>
                  <View style={[styles.pair, stacked && styles.pairStacked]} testID={ids.pair}>
                    <View ref={tour('form-quantity')} collapsable={false} style={!stacked && styles.half} testID={ids.half}>
                      <TextField
                        label={BRAND_FIELD_LABELS[locale].quantity}
                        kind="number"
                        value={brand.quantity}
                        onValueChange={(value) => changeQuantity(index, value)}
                        error={shown.quantity}
                        mark={markOf(brand.check, 'quantity')}
                      />
                    </View>
                    <View style={!stacked && styles.half} testID={ids.half}>
                      <TextField
                        label={BRAND_FIELD_LABELS[locale].price}
                        kind="number"
                        value={brand.price}
                        onValueChange={(value) => changePrice(index, value)}
                        placeholder={PRICE_PLACEHOLDER}
                        error={shown.price}
                      />
                    </View>
                  </View>
                  <View style={[styles.pair, stacked && styles.pairStacked]} testID={ids.pair}>
                    <View style={!stacked && styles.half} testID={ids.half}>
                      <TextField
                        label={BRAND_FIELD_LABELS[locale].color}
                        placeholder={texts.form.colorPlaceholder}
                        mark={markOf(brand.check, 'color')}
                        value={brand.color}
                        onValueChange={(value) => changeBrand(index, 'color', colorText(value))}
                        onBlur={() => changeBrand(index, 'color', colorInput(brand.color, options.colors))}
                      />
                    </View>
                    <View style={!stacked && styles.half} testID={ids.half}>
                      <TextField
                        label={BRAND_FIELD_LABELS[locale].location}
                        placeholder={texts.form.locationExample}
                        mark={markOf(brand.check, 'location')}
                        value={brand.location}
                        onValueChange={(value) => changeBrand(index, 'location', value)}
                        onBlur={() => changeBrand(index, 'location', brand.location.trim() ? capitalizeFirst(brand.location) : brand.location)}
                      />
                    </View>
                  </View>
                </View>
              );
            })}
            <Button variant="dashed" icon={plusIcon} align="stretch" onPress={addBrand}>
              {texts.form.addBrand}
            </Button>
          </View>
        </View>
      )}
      {item && onDeleted && (
        <DeleteItemDialog
          open={open && removing}
          item={item}
          onClose={() => setRemoving(false)}
          onDeleted={(gone) => {
            setRemoving(false);
            onDeleted(gone);
          }}
        />
      )}
      <PhotoPickerDialog
        key={picker.session}
        open={open && picker.brand !== null}
        onClose={() => setPicker((current) => ({ ...current, brand: null }))}
        items={items}
        editingId={item?.id}
        room={ITEM_PHOTO_LIMIT - (photos[picker.brand ?? 0]?.length ?? 0)}
        onPick={(picked) => {
          setPhotos((held) => held.map((each, at) => (at === picker.brand ? [...each, ...copiedPhotos(picked, apiUrl())] : each)));
          setPicker((current) => ({ ...current, brand: null }));
        }}
      />
      {item && onDuplicate && (
        <DuplicateItemDialog
          open={open && asking}
          name={item.name}
          onClose={() => setAsking(false)}
          onDuplicate={(withPhotos) => {
            setAsking(false);
            onDuplicate(item, withPhotos);
          }}
        />
      )}
    </Dialog>
  );
}
