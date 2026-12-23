import { Directory, File, Paths } from 'expo-file-system';

import { StoreError } from '../utils/storeError';

const dir = () => new Directory(Paths.document, 'buddy');
const fileFor = (name: string) => new File(dir(), name);

/** Null when the file has never been written. */
export async function readJson(name: string): Promise<unknown | null> {
  try {
    const file = fileFor(name);
    if (!file.exists) return null;
    return JSON.parse(await file.text()) as unknown;
  } catch (error) {
    throw new StoreError('STORE_READ_FAILED', 'Saved settings could not be read.', error);
  }
}

export async function writeJson(name: string, value: unknown): Promise<void> {
  try {
    dir().create({ intermediates: true, idempotent: true });
    const file = fileFor(name);
    if (!file.exists) file.create();
    await file.write(JSON.stringify(value));
  } catch (error) {
    throw new StoreError('STORE_WRITE_FAILED', 'This could not be saved on this phone.', error);
  }
}
