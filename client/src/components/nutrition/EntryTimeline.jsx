import React, { useMemo, useState } from 'react';
import { formatTime12 } from '../../lib/dates';
import { fmtInt, fmt1, toNumber } from '../../lib/format';

/**
 * Everything eaten on a day, in time order, with a running calorie total.
 * onUpdate(id, { servings, logged_at }) and onDelete(id) return promises.
 */
export default function EntryTimeline({ entries, onUpdate, onDelete }) {
  const rows = useMemo(() => {
    const sorted = [...entries].sort(
      (a, b) => (a.logged_at || '').localeCompare(b.logged_at || '') || a.id - b.id,
    );
    return sorted.reduce((acc, e) => {
      const before = acc.length ? acc[acc.length - 1].running : 0;
      acc.push({ entry: e, running: before + (Number(e.calories) || 0) });
      return acc;
    }, []);
  }, [entries]);

  if (rows.length === 0) {
    return (
      <section className="nt-card nt-timeline-empty">
        <p>Nothing logged yet for this day.</p>
        <p className="nt-muted">Add what you eat above; it adds up here as the day goes on.</p>
      </section>
    );
  }

  return (
    <section className="nt-card" aria-label="Food timeline">
      <h2 className="nt-card-title">Timeline</h2>
      <ol className="nt-timeline">
        {rows.map(({ entry, running }) => (
          <TimelineRow key={entry.id} entry={entry} running={running} onUpdate={onUpdate} onDelete={onDelete} />
        ))}
      </ol>
    </section>
  );
}

function TimelineRow({ entry, running, onUpdate, onDelete }) {
  const [mode, setMode] = useState('view'); // 'view' | 'edit' | 'confirm-delete'
  const [servings, setServings] = useState(String(entry.servings));
  const [time, setTime] = useState(entry.logged_at || '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const startEdit = () => {
    setServings(String(entry.servings));
    setTime(entry.logged_at || '');
    setError(null);
    setMode('edit');
  };

  const save = async () => {
    const n = toNumber(servings);
    if (!Number.isFinite(n) || n <= 0) return setError('Servings must be more than 0.');
    if (!/^\d{2}:\d{2}$/.test(time)) return setError('Enter a time.');
    setBusy(true);
    try {
      await onUpdate(entry.id, { servings: n, logged_at: time });
      setMode('view');
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await onDelete(entry.id);
    } catch (err) {
      setError(err.message || 'Could not delete.');
      setBusy(false);
    }
  };

  const servingsLabel = `${fmt1(entry.servings)} ${Number(entry.servings) === 1 ? 'serving' : 'servings'}`;

  return (
    <li className="nt-entry">
      <div className="nt-entry-time">{formatTime12(entry.logged_at)}</div>
      <div className="nt-entry-body">
        <div className="nt-entry-main">
          <h3 className="nt-entry-name">{entry.name}</h3>
          <span className="nt-muted">{servingsLabel}</span>
        </div>
        <div className="nt-entry-macros">
          <span className="nt-kcal">{fmtInt(entry.calories)} kcal</span>
          <span className="nt-chip nt-protein">{fmt1(entry.protein)}g P</span>
          <span className="nt-chip nt-carbs">{fmt1(entry.carbs)}g C</span>
          <span className="nt-chip nt-fat">{fmt1(entry.fat)}g F</span>
        </div>

        {mode === 'edit' && (
          <div className="nt-entry-edit">
            <label className="nt-field nt-field-small">
              <span>Servings</span>
              <input type="number" inputMode="decimal" min="0" step="any" value={servings}
                onChange={(e) => setServings(e.target.value)} />
            </label>
            <label className="nt-field nt-field-small">
              <span>Time</span>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
            <button type="button" className="nt-btn nt-btn-primary" onClick={save} disabled={busy}>Save</button>
            <button type="button" className="nt-btn" onClick={() => setMode('view')} disabled={busy}>Cancel</button>
          </div>
        )}

        {mode === 'confirm-delete' && (
          <div className="nt-entry-confirm">
            <span>Delete this entry?</span>
            <button type="button" className="nt-btn nt-btn-danger" onClick={remove} disabled={busy}>Yes, delete</button>
            <button type="button" className="nt-btn" onClick={() => setMode('view')} disabled={busy}>Keep</button>
          </div>
        )}

        {error && <p className="nt-error" role="alert">{error}</p>}
      </div>

      <div className="nt-entry-side">
        <span className="nt-running" title="Calories so far today">{fmtInt(running)} so far</span>
        {mode === 'view' && (
          <div className="nt-entry-actions">
            <button type="button" className="nt-icon-btn" aria-label={`Edit ${entry.name}`} onClick={startEdit}>
              Edit
            </button>
            <button type="button" className="nt-icon-btn" aria-label={`Delete ${entry.name}`}
              onClick={() => { setError(null); setMode('confirm-delete'); }}>
              Delete
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
