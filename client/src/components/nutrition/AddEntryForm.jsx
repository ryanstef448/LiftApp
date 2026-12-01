import React, { useMemo, useState } from 'react';
import { nowTimeHHMM } from '../../lib/dates';
import { fmtInt, fmt1, toNumber } from '../../lib/format';

const MACRO_FIELDS = [
  { key: 'calories', label: 'Calories', name: 'Calories' },
  { key: 'protein', label: 'Protein (g)', name: 'Protein' },
  { key: 'carbs', label: 'Carbs (g)', name: 'Carbs' },
  { key: 'fat', label: 'Fat (g)', name: 'Fat' },
];
const EMPTY_QUICK = { name: '', calories: '', protein: '', carbs: '', fat: '' };
const MAX_RESULTS = 8;

/**
 * Log something you ate, at any time of day.
 * - "Saved food": search My Foods, pick servings.
 * - "Quick entry": type the macros for one serving; optionally save it to My Foods.
 * onAdd(payload) and onSaveFood(food) return promises; errors are shown inline.
 */
export default function AddEntryForm({ foods, onAdd, onSaveFood, defaultTime }) {
  const [mode, setMode] = useState('saved');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [quick, setQuick] = useState(EMPTY_QUICK);
  const [saveToFoods, setSaveToFoods] = useState(false);
  const [servings, setServings] = useState('1');
  const [time, setTime] = useState(() => defaultTime ?? nowTimeHHMM());
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return foods.filter((f) => !q || f.name.toLowerCase().includes(q)).slice(0, MAX_RESULTS);
  }, [foods, query]);

  const servingsNum = toNumber(servings);
  const preview = mode === 'saved' ? selected : quickAsFood(quick);

  const reset = () => {
    setSelected(null);
    setQuery('');
    setQuick(EMPTY_QUICK);
    setSaveToFoods(false);
    setServings('1');
    setTime(defaultTime ?? nowTimeHHMM());
  };

  const validate = () => {
    if (mode === 'saved' && !selected) return 'Choose a food from your list first.';
    if (mode === 'quick') {
      if (!quick.name.trim()) return 'Name is required.';
      for (const { key, name } of MACRO_FIELDS) {
        const n = toNumber(quick[key]);
        if (!Number.isFinite(n) || n < 0) return `${name} must be a number of 0 or more.`;
      }
    }
    if (!Number.isFinite(servingsNum) || servingsNum <= 0) return 'Servings must be more than 0.';
    if (!/^\d{2}:\d{2}$/.test(time)) return 'Enter the time you ate it.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'saved') {
        await onAdd({ food_id: selected.id, servings: servingsNum, logged_at: time });
      } else {
        const food = { name: quick.name.trim(), ...quickAsFood(quick) };
        if (saveToFoods) {
          const saved = await onSaveFood(food);
          await onAdd({ food_id: saved.id, servings: servingsNum, logged_at: time });
        } else {
          await onAdd({ ...food, servings: servingsNum, logged_at: time });
        }
      }
      reset();
    } catch (err) {
      setError(err.message || 'Could not add the entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setError(null);
  };

  return (
    <form className="nt-card nt-add" onSubmit={handleSubmit} noValidate>
      <div className="nt-add-head">
        <h2 className="nt-card-title">Add food</h2>
        <div className="nt-segmented" role="tablist" aria-label="How to add">
          {[['saved', 'Saved food'], ['quick', 'Quick entry']].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mode === key}
              className={mode === key ? 'is-active' : ''}
              onClick={() => switchMode(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'saved' ? (
        <div className="nt-saved">
          {selected ? (
            <div className="nt-selected">
              <span>
                <strong>{selected.name}</strong>
                <span className="nt-muted"> · per {selected.serving_unit || 'serving'}</span>
              </span>
              <button type="button" className="nt-link" onClick={() => setSelected(null)}>Change</button>
            </div>
          ) : (
            <>
              <label className="nt-field">
                <span>Search my foods</span>
                <input
                  type="search"
                  value={query}
                  placeholder="e.g. chicken"
                  onChange={(e) => setQuery(e.target.value)}
                  autoComplete="off"
                />
              </label>
              {foods.length === 0 ? (
                <p className="nt-muted">No saved foods yet. Use Quick entry and tick “Save to My Foods”.</p>
              ) : matches.length === 0 ? (
                <p className="nt-muted">No saved foods match “{query}”.</p>
              ) : (
                <ul className="nt-food-results">
                  {matches.map((f) => (
                    <li key={f.id}>
                      <button type="button" onClick={() => setSelected(f)}>
                        <span className="nt-food-name">{f.name}</span>
                        <span className="nt-muted">
                          {fmtInt(f.calories)} kcal · {fmt1(f.protein)}P {fmt1(f.carbs)}C {fmt1(f.fat)}F / {f.serving_unit || 'serving'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="nt-quick">
          <label className="nt-field nt-field-wide">
            <span>Name</span>
            <input
              type="text"
              value={quick.name}
              placeholder="e.g. Protein shake"
              onChange={(e) => setQuick({ ...quick, name: e.target.value })}
            />
          </label>
          {MACRO_FIELDS.map(({ key, label }) => (
            <label key={key} className="nt-field">
              <span>{label}</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={quick[key]}
                onChange={(e) => setQuick({ ...quick, [key]: e.target.value })}
              />
            </label>
          ))}
          <label className="nt-check">
            <input type="checkbox" checked={saveToFoods} onChange={(e) => setSaveToFoods(e.target.checked)} />
            <span>Save to My Foods</span>
          </label>
        </div>
      )}

      <div className="nt-add-footer">
        <label className="nt-field nt-field-small">
          <span>Servings</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={servings}
            onChange={(e) => setServings(e.target.value)}
          />
        </label>
        <label className="nt-field nt-field-small">
          <span>Time</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <div className="nt-preview" aria-live="polite">
          {preview && Number.isFinite(servingsNum) && servingsNum > 0 && (
            <>
              <strong>{fmtInt(preview.calories * servingsNum)} kcal</strong>
              <span className="nt-muted">
                {' '}· {fmt1(preview.protein * servingsNum)}P {fmt1(preview.carbs * servingsNum)}C{' '}
                {fmt1(preview.fat * servingsNum)}F
              </span>
            </>
          )}
        </div>
        <button type="submit" className="nt-btn nt-btn-primary" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add to day'}
        </button>
      </div>

      {error && <p className="nt-error" role="alert">{error}</p>}
    </form>
  );
}

// Macros typed into Quick entry as numbers (null if any is missing, so no preview is shown).
function quickAsFood(quick) {
  const values = Object.fromEntries(MACRO_FIELDS.map(({ key }) => [key, toNumber(quick[key])]));
  return Object.values(values).every((n) => Number.isFinite(n)) ? values : null;
}
