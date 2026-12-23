import { useCallback, useEffect, useMemo, useState } from 'react';

import { loadProfile, saveProfile, targetsFor } from '../services/profile.service';
import type { Profile } from '../types/profile';
import { StoreError } from '../utils/storeError';

type State = { readonly loading: boolean; readonly profile: Profile | null; readonly error: string | null };

const failure = (error: unknown) => (error instanceof StoreError ? error.message : 'Your details could not be saved.');

/** The saved profile and the targets worked out from it; `profile` is null until onboarding is done. */
export function useProfile() {
  const [state, setState] = useState<State>({ loading: true, profile: null, error: null });

  useEffect(() => {
    loadProfile()
      .then((profile) => setState({ loading: false, profile, error: null }))
      // An unreadable file falls back to onboarding instead of blocking the app.
      .catch(() => setState({ loading: false, profile: null, error: null }));
  }, []);

  const save = useCallback(async (profile: Profile): Promise<boolean> => {
    try {
      await saveProfile(profile);
      setState({ loading: false, profile, error: null });
      return true;
    } catch (error) {
      setState((s) => ({ ...s, error: failure(error) }));
      return false;
    }
  }, []);

  const targets = useMemo(() => (state.profile ? targetsFor(state.profile) : null), [state.profile]);
  return { ...state, targets, save };
}
