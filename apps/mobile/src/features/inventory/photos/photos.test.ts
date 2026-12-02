/**
 * @format
 */

import { PermissionsAndroid, Platform } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { pickPhotos, takePhoto } from './photos';
import { PhotoSourceError } from '../../../components/ImageUpload';

// The camera and the photo library the item photos come from: the camera asks for its permission first on Android, as
// react-native-image-picker won't open it otherwise, and a permission refused, or a camera or library that doesn't
// open, rejects with the problem the photo field shows, where a cancel only gives no photo.

const PHOTO = { uri: 'file:///cache/frente.jpg', fileName: 'frente.jpg', type: 'image/jpeg', fileSize: 2048 };

/**
 * Makes the phone an Android whose camera permission the app holds or not, and whose answer to the ask is given.
 * @param held Whether the app holds the permission already.
 * @param answer What the user answers when asked.
 * @returns The stand-in of the ask.
 */
function android(held: boolean, answer: 'granted' | 'denied' | 'never_ask_again' = 'granted') {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(held);
  return jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(answer);
}

/**
 * Reads the problem a call rejects with.
 * @param call The call.
 * @returns The PhotoSourceError's problem, or "resolved" when it didn't reject.
 */
async function problemOf(call: Promise<unknown>): Promise<string> {
  return call.then(
    () => 'resolved',
    (error: unknown) => (error instanceof PhotoSourceError ? error.problem : String(error)),
  );
}

beforeEach(() => {
  jest.mocked(launchCamera).mockClear();
  jest.mocked(launchImageLibrary).mockClear();
});

afterEach(() => jest.restoreAllMocks());

// With the permission held, checks the camera opens without asking and its photo comes back; without it, the
// permission is asked for, and once granted the camera opens.
test('Mobile: Tirar foto asks for the camera permission it lacks, then opens the camera', async () => {
  const held = android(true);
  jest.mocked(launchCamera).mockResolvedValueOnce({ assets: [PHOTO] });
  expect(await takePhoto()).toEqual([{ url: PHOTO.uri, name: 'frente.jpg', type: 'image/jpeg', size: 2048 }]);
  expect(held).not.toHaveBeenCalled();

  jest.restoreAllMocks();
  const ask = android(false, 'granted');
  jest.mocked(launchCamera).mockResolvedValueOnce({ assets: [PHOTO] });
  expect(await takePhoto()).toHaveLength(1);
  expect(ask).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.CAMERA);
  expect(launchCamera).toHaveBeenCalledTimes(2);
});

// Refuses the permission, then refuses it for good, and checks each rejects with its problem and the camera never
// opens, as react-native-image-picker would only answer an error.
test('Mobile: a camera permission refused, or refused for good, rejects without opening the camera', async () => {
  android(false, 'denied');
  expect(await problemOf(takePhoto())).toBe('cameraDenied');
  jest.restoreAllMocks();
  android(false, 'never_ask_again');
  expect(await problemOf(takePhoto())).toBe('cameraBlocked');
  expect(launchCamera).not.toHaveBeenCalled();
});

// Has the camera and the library answer an error, then a cancel, and checks an error rejects with the camera's or the
// gallery's problem while a cancel gives no photo.
test("Mobile: a camera or library that doesn't open rejects, and a cancel gives no photo", async () => {
  android(true);
  jest.mocked(launchCamera).mockResolvedValueOnce({ errorCode: 'camera_unavailable' });
  expect(await problemOf(takePhoto())).toBe('cameraFailed');
  jest.mocked(launchImageLibrary).mockResolvedValueOnce({ errorCode: 'others', errorMessage: 'No activity' });
  expect(await problemOf(pickPhotos())).toBe('galleryFailed');
  expect(await takePhoto()).toEqual([]);
  expect(await pickPhotos()).toEqual([]);
});
