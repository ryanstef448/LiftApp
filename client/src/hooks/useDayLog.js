import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiJson } from '../lib/api';

const EMPTY_TOTALS = { totalCalories: 0, totalProtein: 0, totalCarbs: 0, totalFat: 0 };

/** Entries and totals for one local date, plus add/update/delete that refresh the day. */
export default function useDayLog(date) {
  const { authFetch } = useAuth();
  const [day, setDay] = useState({ entries: [], totals: EMPTY_TOTALS });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      const data = await apiJson(authFetch, `/api/logs?date=${date}`);
      setDay({ entries: data.entries || [], totals: data.totals || EMPTY_TOTALS });
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch, date]);

  useEffect(() => {
    setLoading(true);
    reload();
  }, [reload]);

  const addEntry = useCallback(async (payload) => {
    const created = await apiJson(authFetch, '/api/logs', { method: 'POST', body: { ...payload, date } });
    await reload();
    return created;
  }, [authFetch, date, reload]);

  const updateEntry = useCallback(async (id, patch) => {
    const updated = await apiJson(authFetch, `/api/logs/${id}`, { method: 'PUT', body: patch });
    await reload();
    return updated;
  }, [authFetch, reload]);

  const deleteEntry = useCallback(async (id) => {
    await apiJson(authFetch, `/api/logs/${id}`, { method: 'DELETE' });
    await reload();
  }, [authFetch, reload]);

  return { ...day, loading, error, addEntry, updateEntry, deleteEntry, reload };
}
