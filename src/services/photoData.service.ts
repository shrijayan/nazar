import { File } from 'expo-file-system';

/** The web UI cannot read app files, so photos cross the bridge as data URIs. Cached: each is read once. */
const cache = new Map<string, string>();

export const cachedPhotoData = (uri: string): string | undefined => cache.get(uri);

/** Empty string when the file cannot be read, so a missing photo is not retried on every state push. */
export async function loadPhotoData(uri: string): Promise<string> {
  const known = cache.get(uri);
  if (known !== undefined) return known;
  let data = '';
  try {
    data = `data:image/jpeg;base64,${await new File(uri).base64()}`;
  } catch {
    data = '';
  }
  cache.set(uri, data);
  return data;
}
