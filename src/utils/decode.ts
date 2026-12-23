import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import jpeg from 'jpeg-js';

import type { RgbaImage } from '../types/pipeline';
import { PipelineError } from './errors';

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Shrinks a photo so its longest side is `maxSide` and returns raw RGBA pixels.
 * The models and the pixel maths both work on this copy.
 */
export async function decodeResized(
  uri: string,
  size: { width: number; height: number },
  maxSide: number
): Promise<{ image: RgbaImage; workUri: string }> {
  const landscape = size.width >= size.height;
  const resize = landscape ? { width: maxSide } : { height: maxSide };
  try {
    const result = await manipulateAsync(uri, [{ resize }], {
      base64: true,
      format: SaveFormat.JPEG,
      compress: 0.92,
    });
    if (!result.base64) throw new Error('no pixel data returned');
    const decoded = jpeg.decode(base64ToBytes(result.base64), { useTArray: true, formatAsRGBA: true });
    return {
      image: { data: decoded.data, width: decoded.width, height: decoded.height },
      workUri: result.uri,
    };
  } catch (cause) {
    throw new PipelineError('PHOTO_DECODE_FAILED', 'Could not read this photo. Try another one.', cause);
  }
}
