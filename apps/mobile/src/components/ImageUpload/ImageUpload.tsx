import { useState } from 'react';
import { Image, Pressable, Text as NativeText, View } from 'react-native';
import { cameraIcon, closeIcon, ICON_SIZES, imageIcon, type IconShape } from '@apc/tokens/icons';
import { takePhotos, type PhotoFile } from '@apc/domain/photos';
import { scales } from '@apc/tokens/theme';
import { Button } from '../Button/Button';
import { Icon } from '../Icon/Icon';
import { tourTarget } from '../Tour/tourTargets';
import { useStyles } from './ImageUpload.styles';
import { useLocale } from '../../app/locale';
import { openAppSettings } from '../../app/localNetwork';
import { PHONE_TEXTS } from '../../app/phoneTexts';
import { useTheme } from '../../app/theme';
import { Label, Text } from '../Typography/Typography';
import { COMPONENT_TEXTS } from '@apc/domain/app-texts';

// The photo field of the item form, the same as the web on a phone. Photos show as thumbnails, the first one marked
// as the cover, each with an × to remove it. The label says how many fit, and under the photos Tirar foto opens the
// owner's camera and Galeria the owner's photo picker, which may return several photos at once; both disappear once
// the limit is reached. Only JPG, PNG and WebP up to 3 MB are taken: photos that break the rule or go past the limit
// are left out, and a message names each one and says why. When the camera or the picker gives no photo for another
// reason than a cancel (see PhotoSourceError), the message says why instead, and offers Android's settings when the
// camera is blocked for the app. Read-only, as in the item details, it only shows the photos, or says there are none:
// no ×, no buttons.

export type PickedPhoto = PhotoFile & { url: string };
/**
 * Why the camera or the picker gave no photo, other than a cancel: the camera's permission refused this time or for
 * good, or the camera or the gallery that didn't open.
 */
export type PhotoProblem = 'cameraBlocked' | 'cameraDenied' | 'cameraFailed' | 'galleryFailed';
/**
 * A photo the field holds: one already saved has only its URL; one just picked also has its file; one of another item,
 * to be copied, also has that photo's id.
 */
export type UploadPhoto = { url: string; file?: PickedPhoto; copyOf?: string };
type ImageUploadProps = {
  label: string;
  photos: readonly UploadPhoto[];
  onPhotosChange: (photos: UploadPhoto[]) => void;
  /** Most photos the field holds, e.g. ITEM_PHOTO_LIMIT. */
  limit: number;
  /**
   * Opens the phone's photo picker and resolves with the photos chosen, none when the user cancels; rejects with a
   * PhotoSourceError when it doesn't open.
   */
  onPick: () => Promise<PickedPhoto[]>;
  /**
   * Opens the phone's camera and resolves with the photo taken, none when the user cancels; rejects with a
   * PhotoSourceError when the camera isn't allowed or doesn't open.
   */
  onTake: () => Promise<PickedPhoto[]>;
  /** Only shows the photos; nothing can be added or removed. */
  readOnly?: boolean;
  /** Marks the first photo's × for a tutorial to point at, by name (see tourTarget). */
  tour?: string;
};

/** What the camera or the picker rejects with when it gives no photo for another reason than a cancel. */
export class PhotoSourceError extends Error {
  /**
   * @param problem Why no photo came.
   */
  constructor(readonly problem: PhotoProblem) {
    super(`No photo: ${problem}`);
  }
}

export function ImageUpload({ label, photos, onPhotosChange, limit, onPick, onTake, readOnly = false, tour }: ImageUploadProps) {
  const { colors } = useTheme();
  const { locale } = useLocale();
  const texts = COMPONENT_TEXTS[locale].imageUpload;
  const photoTexts = PHONE_TEXTS[locale].photos;
  const { styles, ids } = useStyles();
  const [problems, setProblems] = useState<string[]>([]);
  // Why the camera or the picker last gave no photo, said in place of the problems until one of them opens; a blocked
  // camera also offers Android's settings.
  const [failed, setFailed] = useState<PhotoProblem | null>(null);
  const said = failed ? [photoTexts[failed]] : problems;
  const left = limit - photos.length;

  /**
   * Opens the picker or the camera, takes the photos that pass the rules and fit, and says which were left out and why,
   * or why none came.
   * @param open Opens the picker or the camera.
   */
  const add = async (open: () => Promise<PickedPhoto[]>) => {
    let picked: PickedPhoto[];
    try {
      picked = await open();
    } catch (error) {
      if (!(error instanceof PhotoSourceError)) {
        throw error;
      }
      setProblems([]);
      setFailed(error.problem);
      return;
    }
    setFailed(null);
    if (picked.length === 0) {
      return;
    }
    const { accepted, problems: leftOut } = takePhotos(picked, photos.length, limit, locale);
    setProblems(leftOut);
    if (accepted.length > 0) {
      onPhotosChange([...photos, ...accepted.map((file) => ({ url: file.url, file }))]);
    }
  };

  /**
   * A button that opens the camera or the picker.
   * @param text What it says, its name too.
   * @param icon Its icon.
   * @param open Opens the camera or the picker.
   */
  const picker = (text: string, icon: IconShape[], open: () => Promise<PickedPhoto[]>) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => add(open)}
      style={({ pressed }) => [styles.picker, pressed && styles.pickerPressed]}
      testID={ids.picker}
    >
      {({ pressed }) => (
        <>
          <Icon icon={icon} size={ICON_SIZES.thumbnail} color={pressed ? colors.accent : colors.text} />
          <NativeText style={[styles.pickerText, pressed && styles.pickerTextPressed]} testID={ids.pickerText}>
            {text}
          </NativeText>
        </>
      )}
    </Pressable>
  );

  /** Removes a photo and clears the message. */
  const remove = (index: number) => {
    setProblems([]);
    setFailed(null);
    onPhotosChange(photos.filter((_, i) => i !== index));
  };

  return (
    <View accessibilityLabel={label} style={styles.field} testID={ids.field}>
      <Label>{readOnly ? label : `${label} · ${texts.upTo(limit)}`}</Label>
      <View style={styles.body} testID={ids.body}>
        {photos.length > 0 && (
          <View style={styles.photos} testID={ids.photos}>
            {photos.map((photo, index) => (
              <View key={photo.url} style={styles.photo} testID={ids.photo}>
                <Image
                  source={{ uri: photo.url }}
                  resizeMode="cover"
                  accessibilityLabel={texts.photo(index + 1, index === 0)}
                  style={styles.image}
                  testID={ids.image}
                />
                {index === 0 && (
                  <View style={styles.cover} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden testID={ids.cover}>
                    <NativeText style={styles.coverText} testID={ids.coverText}>
                      capa
                    </NativeText>
                  </View>
                )}
                {!readOnly && (
                  <Pressable
                    ref={tour && index === 0 ? tourTarget(tour) : undefined}
                    accessibilityRole="button"
                    accessibilityLabel={texts.remove(index + 1)}
                    hitSlop={scales.space.s2}
                    onPress={() => remove(index)}
                    style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
                    testID={ids.remove}
                  >
                    {({ pressed }) => <Icon icon={closeIcon} size={ICON_SIZES.mark} color={pressed ? colors.onDanger : colors.text} />}
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}
        {readOnly && photos.length === 0 && <Text tone="muted">{texts.none}</Text>}
        {!readOnly && left > 0 && (
          <View style={styles.pickers} testID={ids.pickers}>
            {picker(texts.camera, cameraIcon, onTake)}
            {picker(texts.gallery, imageIcon, onPick)}
          </View>
        )}
        {said.length > 0 && (
          <View accessibilityLiveRegion="polite" style={styles.problems} testID={ids.problems}>
            {said.map((problem) => (
              <NativeText key={problem} style={styles.problem} testID={ids.problem}>
                {problem}
              </NativeText>
            ))}
            {failed === 'cameraBlocked' && (
              <Button variant="secondary" size="sm" onPress={openAppSettings}>
                {photoTexts.settings}
              </Button>
            )}
          </View>
        )}
      </View>
    </View>
  );
}
