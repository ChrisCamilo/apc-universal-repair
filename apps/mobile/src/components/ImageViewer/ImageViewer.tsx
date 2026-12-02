import { useState } from 'react';
import { Animated, Image, Modal, Pressable, Text as NativeText, View, useWindowDimensions } from 'react-native';
import { chevronIcon, ICON_SIZES, imageIcon } from '@apc/tokens/icons';
import { photoCount, takePhotos } from '@apc/domain/photos';
import { scales } from '@apc/tokens/theme';
import { Button } from '../Button/Button';
import { CloseButton } from '../CloseButton/CloseButton';
import { Dialog } from '../Dialog/Dialog';
import { Icon } from '../Icon/Icon';
import { PhotoSourceError, type PhotoProblem, type PickedPhoto, type UploadPhoto } from '../ImageUpload/ImageUpload';
import { FRAME_MAX_SHARE, useStyles, viewerBox } from './ImageViewer.styles';
import { useOverlayMotion } from '../../app/motion';
import { useLocale, useMessages } from '../../app/locale';
import { PHONE_TEXTS } from '../../app/phoneTexts';
import { useTheme } from '../../app/theme';
import { ToastProvider, useToast } from '../Toast/Toast';
import { Heading, NumericReadout, Text } from '../Typography/Typography';
import { COMMON_TEXTS, COMPONENT_TEXTS } from '@apc/domain/app-texts';

// A large view of an item's photos, the same as the web: one photo at a time, as large as the screen allows
// and never cropped, under the item's name and code. With more than one photo, arrows over the photo move
// through them, wrapping around, the item's short description shows under the photo when it has one, also when it has no photo yet, and dots under
// it show which one is on screen and jump to a photo. It closes
// on the ×, on the back button and on a tap outside. "Remover esta foto" asks first, naming the item and
// warning when the photo is the cover; the next photo takes its place. "Trocar esta foto" replaces the one on
// screen and "Adicionar foto" shows while there is room, both through the owner's picker and with the
// ImageUpload rules and messages, which also say when the picker doesn't open. The owner may save each change as it happens: when it says the change couldn't be
// saved, the toast says so instead of confirming it. Toasts show inside the viewer, above the rest of the app. It
// opens and closes as a Dialog does.

type ImageViewerProps = {
  open: boolean;
  /** Called on the ×, on the back button and on a tap outside; the owner closes the viewer by setting `open` to false. */
  onClose: () => void;
  /** Item name, shown above the photo and named in the remove confirmation. */
  name: string;
  /** Item code, shown under the name. */
  code: string;
  /** The item's short description, shown under the photo; none for an item without one. */
  caption?: string;
  photos: readonly UploadPhoto[];
  /** Takes the changed photos; resolving to false says they couldn't be saved. */
  onPhotosChange: (photos: UploadPhoto[]) => void | Promise<boolean>;
  /** Most photos the item holds, e.g. ITEM_PHOTO_LIMIT. */
  limit: number;
  /**
   * Opens the phone's photo picker and resolves with the photos chosen, none when the user cancels; rejects with a
   * PhotoSourceError when it doesn't open.
   */
  onPick: () => Promise<PickedPhoto[]>;
};

export function ImageViewer({ open, onClose, ...rest }: ImageViewerProps) {
  const { styles, ids } = useStyles();
  const motion = useOverlayMotion(open, 'scale');
  const common = useMessages(COMMON_TEXTS);
  return (
    <Modal visible={motion.shown} transparent animationType="none" onRequestClose={onClose}>
      <ToastProvider>
        <Animated.View style={[styles.backdrop, motion.fade]} testID={ids.backdrop}>
          <Pressable accessibilityLabel={common.close} onPress={onClose} style={styles.outside} testID={ids.outside} />
          <ViewerBody onClose={onClose} moved={motion.moved} {...rest} />
        </Animated.View>
      </ToastProvider>
    </Modal>
  );
}

function ViewerBody({
  onClose,
  name,
  code,
  caption,
  photos,
  onPhotosChange,
  limit,
  onPick,
  moved,
}: Omit<ImageViewerProps, 'open'> & { moved: ReturnType<typeof useOverlayMotion>['moved'] }) {
  const { colors } = useTheme();
  const { locale } = useLocale();
  const texts = COMPONENT_TEXTS[locale].imageViewer;
  const common = COMMON_TEXTS[locale];
  const { styles, ids } = useStyles();
  const screen = useWindowDimensions();
  const toast = useToast();
  const [index, setIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  // Why the picker last gave no photo, said in place of the problems until it opens.
  const [failed, setFailed] = useState<PhotoProblem | null>(null);
  const said = failed ? [PHONE_TEXTS[locale].photos[failed]] : problems;
  const count = photos.length;
  // After a removal the index may point past the end; the last photo shows instead.
  const current = Math.min(index, Math.max(0, count - 1));
  const full = count >= limit;

  /** Moves to the previous or the next photo, wrapping around the ends. */
  const step = (delta: number) => setIndex((current + delta + count) % count);

  /** Hands the changed photos over, then confirms the change or says it couldn't be saved. */
  const change = async (next: UploadPhoto[], done: string) => {
    const saved = await onPhotosChange(next);
    if (saved === false) {
      toast.error(texts.saveFailed);
    } else {
      toast.success(done);
    }
  };

  /** Opens the picker and adds the photo chosen, or puts it in place of the one on screen. */
  const choose = async (replace: boolean) => {
    let file: PickedPhoto | undefined;
    try {
      [file] = await onPick();
    } catch (error) {
      if (!(error instanceof PhotoSourceError)) {
        throw error;
      }
      setProblems([]);
      setFailed(error.problem);
      return;
    }
    setFailed(null);
    if (!file) {
      return;
    }
    const { accepted, problems: leftOut } = replace ? takePhotos([file], 0, 1, locale) : takePhotos([file], count, limit, locale);
    setProblems(leftOut);
    if (accepted.length === 0) {
      return;
    }
    const photo = { url: file.url, file };
    if (replace) {
      await change(
        photos.map((p, i) => (i === current ? photo : p)),
        texts.replaced,
      );
    } else {
      setIndex(count);
      await change([...photos, photo], texts.added);
    }
  };

  /** Removes the photo on screen after the confirmation; the next one takes its place. */
  const remove = async () => {
    setConfirming(false);
    setProblems([]);
    setFailed(null);
    await change(
      photos.filter((_, i) => i !== current),
      texts.removed,
    );
  };

  return (
    <Animated.View accessibilityViewIsModal accessibilityLabel={name} style={[styles.window, viewerBox(screen), moved]} testID={ids.window}>
      <View style={styles.body} testID={ids.body}>
        <View style={styles.head} testID={ids.head}>
          <View style={styles.name} testID={ids.name}>
            <Heading level={3}>{name}</Heading>
            <NumericReadout tone="muted">{code}</NumericReadout>
          </View>
          <CloseButton onPress={onClose} />
        </View>
        <View style={styles.stage} testID={ids.stage}>
          <View style={[styles.frame, { maxHeight: screen.height * FRAME_MAX_SHARE }]} testID={ids.frame}>
            {count > 0 ? (
              <Image
                source={{ uri: photos[current].url }}
                resizeMode="contain"
                accessibilityLabel={texts.photo(current + 1, count, name)}
                style={styles.image}
                testID={ids.image}
              />
            ) : (
              <View style={styles.empty} testID={ids.empty}>
                <Icon icon={imageIcon} size={ICON_SIZES.viewer} color={colors.textMuted} />
                <Heading level={4}>{texts.emptyTitle}</Heading>
                <Text size="sm" tone="muted">
                  {texts.emptyHint(photoCount(limit, locale))}
                </Text>
              </View>
            )}
          </View>
          {count > 1 &&
            (['prev', 'next'] as const).map((side) => (
              <Pressable
                key={side}
                accessibilityRole="button"
                accessibilityLabel={side === 'prev' ? texts.previous : texts.next}
                onPress={() => step(side === 'prev' ? -1 : 1)}
                style={({ pressed }) => [styles.round, side === 'prev' ? styles.roundPrev : styles.roundNext, pressed && styles.roundPressed]}
                testID={ids.round}
              >
                {({ pressed }) => (
                  <View style={side === 'prev' && styles.previous} testID={side === 'prev' ? ids.previous : undefined}>
                    <Icon icon={chevronIcon} size={ICON_SIZES.prominent} color={pressed ? colors.accent : colors.text} />
                  </View>
                )}
              </Pressable>
            ))}
        </View>
        {caption && (
          <NativeText style={styles.caption} testID={ids.caption}>
            {caption}
          </NativeText>
        )}
        {count > 1 && (
          <View style={styles.dots} testID={ids.dots}>
            {photos.map((photo, i) => (
              <Pressable
                key={photo.url}
                accessibilityRole="button"
                accessibilityLabel={texts.dot(i + 1)}
                accessibilityState={{ selected: i === current }}
                hitSlop={scales.space.s2}
                onPress={() => setIndex(i)}
                style={[styles.dot, i === current && styles.dotOn]}
                testID={ids.dot}
              />
            ))}
          </View>
        )}
        {said.length > 0 && (
          <View accessibilityLiveRegion="polite" style={styles.problems} testID={ids.problems}>
            {said.map((problem) => (
              <NativeText key={problem} style={styles.problem} testID={ids.problem}>
                {problem}
              </NativeText>
            ))}
          </View>
        )}
        <Text size="sm" tone="muted">
          {full ? texts.full(photoCount(limit, locale)) : texts.room(count, photoCount(limit, locale))}
        </Text>
        <View style={styles.buttons} testID={ids.buttons}>
          {count > 0 && (
            <>
              <Button variant="secondary" size="sm" onPress={() => setConfirming(true)}>
                {texts.remove}
              </Button>
              <Button variant="secondary" size="sm" onPress={() => choose(true)}>
                {texts.replace}
              </Button>
            </>
          )}
          {!full && (
            <Button size="sm" onPress={() => choose(false)}>
              {texts.add}
            </Button>
          )}
        </View>
      </View>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={texts.confirmTitle}
        size="confirm"
        actions={
          <>
            <Button variant="secondary" size="sm" onPress={() => setConfirming(false)}>
              {common.cancel}
            </Button>
            <Button variant="danger" size="sm" onPress={remove}>
              {common.remove}
            </Button>
          </>
        }
      >
        <Text size="sm" tone="muted">
          {texts.confirm(name, code) +
            (current === 0 && count > 1 ? ` ${texts.cover}` : '')}
        </Text>
      </Dialog>
    </Animated.View>
  );
}
