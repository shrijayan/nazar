import { useCallback, useEffect, useState } from 'react';

import { loadHistory } from '../services/history.service';
import type { HistoryDay } from '../types/profile';

/** The last 14 days of the log, re-read whenever the trends view opens. */
export function useHistory(days = 14) {
  const [history, setHistory] = useState<HistoryDay[] | null>(null);

  const refresh = useCallback(async () => {
    setHistory(await loadHistory(days));
  }, [days]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { history, refresh };
}
