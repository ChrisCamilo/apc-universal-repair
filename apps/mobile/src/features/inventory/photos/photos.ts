import { PermissionsAndroid, Platform } from 'react-native';
import { launchCamera, launchImageLibrary, type ImagePickerResponse, type PhotoQuality } from 'react-native-image-picker';
import { apiFetch } from '@apc/domain/auth';
import { itemSchema, type Item, type ItemBrand } from '@apc/domain/items';
import {
  ITEM_PHOTO_LIMIT,
  PHOTO_MAX_DIMENSION,
  PHOTO_PARTS,
  PHOTO_QUALITY,
  photoParts,
  photosChanged,
} from '@apc/domain/photos';
import { apiUrl } from '../../../app/api';
import { PhotoSourceError, type PhotoProblem, type PickedPhoto, type UploadPhoto } from '../../../components/ImageUpload';

// The item photos on the phone: the photo library to pick them from, and the camera to take one with, which hand them
// over already reduced to PHOTO_MAX_DIMENSION at PHOTO_QUALITY, so less is sent and a photo over 3 MB can still be
// taken. The app declares the camera's permission for the QR code (ConnectScreen.tsx), and with it declared
// react-native-image-picker opens the camera only once it is granted, so the camera asks for it first: a phone paired
// by typing the codes in was never asked. A permission refused, or a camera or library that doesn't open, rejects with
// a PhotoSourceError, which the photo field shows; a cancel only gives no photo.
// Then saving the photos of an item's brand as a photo field or the viewer holds them, the same as the web: the saved
// ones kept by their id, the ones of another item copied by their id, as a duplicated item's are, and the new files
// sent, all in one request, in their order, and nothing sent when the photos didn't change.

/** How the library and the camera hand a photo over: reduced to PHOTO_MAX_DIMENSION at PHOTO_QUALITY. */
const REDUCED = {
  mediaType: 'photo',
  maxWidth: PHOTO_MAX_DIMENSION,
  maxHeight: PHOTO_MAX_DIMENSION,
  quality: (PHOTO_QUALITY / 100) as PhotoQuality,
} as const;

/**
 * Asks for the camera's permission on Android, unless the app has it.
 * @throws PhotoSourceError "cameraDenied" when refused, "cameraBlocked" when refused for good, so only Android's
 * settings give it back.
 */
async function askCamera(): Promise<void> {
  const { CAMERA } = PermissionsAndroid.PERMISSIONS;
  if (Platform.OS !== 'android' || (await PermissionsAndroid.check(CAMERA))) {
    return;
  }
  const status = await PermissionsAndroid.request(CAMERA);
  if (status !== PermissionsAndroid.RESULTS.GRANTED) {
    throw new PhotoSourceError(status === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'cameraBlocked' : 'cameraDenied');
  }
}

/**
 * Opens the phone's photo library to pick up to ITEM_PHOTO_LIMIT photos, reduced to PHOTO_MAX_DIMENSION.
 * @returns The photos chosen, as reduced, with what the photo rules check; none when the user cancels.
 * @throws PhotoSourceError "galleryFailed" when the library doesn't open.
 */
export async function pickPhotos(): Promise<PickedPhoto[]> {
  return pickedOf(await launchImageLibrary({ ...REDUCED, selectionLimit: ITEM_PHOTO_LIMIT }), 'galleryFailed');
}

/**
 * Reads the photos the library or the camera handed over.
 * @param result What it answered.
 * @param failed The problem an answer with an error is.
 * @returns The photos, with what the photo rules check; none when the user canceled.
 * @throws PhotoSourceError when it answered an error.
 */
function pickedOf(result: ImagePickerResponse, failed: PhotoProblem): PickedPhoto[] {
  if (result.errorCode) {
    throw new PhotoSourceError(failed);
  }
  return (result.assets ?? []).flatMap((asset) =>
    asset.uri ? [{ url: asset.uri, name: asset.fileName ?? 'foto', type: asset.type ?? '', size: asset.fileSize ?? 0 }] : [],
  );
}

/**
 * Opens the phone's camera to take a photo, reduced to PHOTO_MAX_DIMENSION, kept out of the phone's gallery, once
 * the camera's permission is granted.
 * @returns The photo taken, as reduced, with what the photo rules check; none when the user cancels.
 * @throws PhotoSourceError when the permission is refused or the camera doesn't open.
 */
export async function takePhoto(): Promise<PickedPhoto[]> {
  await askCamera();
  return pickedOf(await launchCamera({ ...REDUCED, saveToPhotos: false }), 'cameraFailed');
}

/**
 * Saves the photos of an item's brand when they changed.
 * @param item The item as saved.
 * @param brand Its brand, with its saved photos.
 * @param photos The photos the brand should have, in order.
 * @returns The item with its photos as the API saved them (the same item when nothing changed), or null when the
 * photos couldn't be saved.
 */
export async function savePhotos(item: Item, brand: ItemBrand, photos: readonly UploadPhoto[]): Promise<Item | null> {
  const parts = photoParts(photos, brand.photos, apiUrl());
  if (!photosChanged(parts, brand.photos)) {
    return item;
  }
  const body = new FormData();
  for (const part of parts) {
    if ('keep' in part) {
      body.append(PHOTO_PARTS.keep, part.keep);
    } else if ('copy' in part) {
      body.append(PHOTO_PARTS.copy, part.copy);
    } else {
      // React Native's FormData sends a file given by where it is on the phone.
      body.append(PHOTO_PARTS.file, { uri: part.file.url, name: part.file.name, type: part.file.type } as unknown as Blob);
    }
  }
  const response = await apiFetch(`${apiUrl()}/items/${item.id}/brands/${brand.id}/photos`, { method: 'PUT', body }).catch(() => null);
  return response?.ok ? itemSchema.parse(await response.json()) : null;
}
