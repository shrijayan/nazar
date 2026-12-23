import { useCallback, useEffect, useRef, useState } from 'react';

import { loadLearned, saveLearned, withLearned, withNote } from '../services/learned.service';
import type { PortionAnswer } from '../types/meal';
import type { LearnedItem } from '../types/profile';

/** What Buddy has learned about usual portions: list, add, forget. */
export function useLearned() {
  const [items, setItems] = useState<LearnedItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Mirrors `items` so two quick answers do not overwrite each other's write.
  const latest = useRef<LearnedItem[]>([]);

  useEffect(() => {
    loadLearned()
      .then((loaded) => {
        latest.current = loaded;
        setItems(loaded);
      })
      .catch(() => setError('What Buddy learned could not be read.'));
  }, []);

  const commit = useCallback((next: LearnedItem[]) => {
    latest.current = next;
    setItems(next);
    saveLearned(next)
      .then(() => setError(null))
      .catch(() => setError('That could not be saved on this phone.'));
  }, []);

  const add = useCallback((label: string, choice: PortionAnswer) => commit(withLearned(latest.current, label, choice)), [commit]);
  const addNote = useCallback((key: string, label: string, text: string) => commit(withNote(latest.current, key, label, text)), [commit]);
  const forget = useCallback((id: string) => commit(latest.current.filter((i) => i.id !== id)), [commit]);

  return { items, error, add, addNote, forget };
}
