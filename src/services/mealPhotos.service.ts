import { Directory, File, Paths } from 'expo-file-system';

/**
 * A meal in the day log carries no photo, so Home would have nothing to show.
 * On save the plate's working photo is copied here, keyed by meal id.
 */
const dir = () => new Directory(Paths.document, 'meal-photos');
// Meal ids contain characters that are awkward in file names.
const fileFor = (mealId: string) => new File(dir(), `${mealId.replace(/[^a-zA-Z0-9_-]/g, '_')}.jpg`);

export async function keepMealPhoto(mealId: string, sourceUri: string): Promise<void> {
  try {
    dir().create({ intermediates: true, idempotent: true });
    const target = fileFor(mealId);
    if (!target.exists) await new File(sourceUri).copy(target);
  } catch {
    // Home falls back to the dish initial.
  }
}

export function mealPhotoUri(mealId: string): string | null {
  try {
    const file = fileFor(mealId);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}
