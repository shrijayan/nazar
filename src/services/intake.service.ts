import * as ImagePicker from 'expo-image-picker';

import { pipelineConfig } from '../config/pipeline';
import type { PhotoRecord } from '../types/pipeline';
import { decodeResized } from '../utils/decode';
import { differenceHash, sharpnessOf } from '../utils/image';

export type PickedPhoto = {
  readonly uri: string;
  readonly width: number;
  readonly height: number;
  readonly capturedAt: number | null;
};

/** EXIF stores "YYYY:MM:DD HH:MM:SS"; anything else means no usable time. */
function parseExifTime(exif: Record<string, unknown> | null | undefined): number | null {
  const raw = exif?.DateTimeOriginal ?? exif?.DateTime;
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match.map(Number);
  return new Date(y, mo - 1, d, h, mi, s).getTime();
}

const toPicked = (asset: ImagePicker.ImagePickerAsset): PickedPhoto => ({
  uri: asset.uri,
  width: asset.width,
  height: asset.height,
  capturedAt: parseExifTime(asset.exif),
});

/** Lets the user pick one or more meal photos from the library. */
export async function pickFromLibrary(): Promise<PickedPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    orderedSelection: true,
    exif: true,
    quality: 1,
  });
  return result.canceled ? [] : result.assets.map(toPicked);
}

export async function captureWithCamera(): Promise<PickedPhoto[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return [];
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], exif: true, quality: 1 });
  return result.canceled ? [] : result.assets.map(toPicked);
}

/**
 * Android may kill the app while the camera or gallery is open (low memory),
 * and the photo then arrives after a restart instead of to the original call.
 */
export async function recoverPendingPhotos(): Promise<PickedPhoto[]> {
  const result = await ImagePicker.getPendingResultAsync();
  if (!result || !('assets' in result) || result.canceled) return [];
  return result.assets.map(toPicked);
}

/** Step 1: turn a picked file into a record the later steps can measure. */
export async function prepare(photo: PickedPhoto, index: number): Promise<PhotoRecord> {
  const { image, workUri } = await decodeResized(photo.uri, photo, pipelineConfig.intake.workSize);
  const sharpness = sharpnessOf(image);
  return {
    id: `P${index + 1}`,
    uri: photo.uri,
    workUri,
    capturedAt: photo.capturedAt,
    sharpness,
    sharp: sharpness >= pipelineConfig.intake.minSharpness,
    hash: differenceHash(image),
    image,
  };
}
