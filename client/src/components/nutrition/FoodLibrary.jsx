import React, { useMemo, useState } from 'react';
import { fmtInt, fmt1, toNumber } from '../../lib/format';

const FIELDS = [
  { key: 'calories', label: 'Calories', name: 'Calories' },
  { key: 'protein', label: 'Protein (g)', name: 'Protein' },
  { key: 'carbs', label: 'Carbs (g)', name: 'Carbs' },
  { key: 'fat', label: 'Fat (g)', name: 'Fat' },
];
const EMPTY = { name: '', serving_unit: '', calories: '', protein: '', carbs: '', fat: '' };

// Returns [food, null] or [null, message].
function parseFood(form) {
  if (!form.name.trim()) return [null, 'Name is required.'];
  const food = { name: form.name.trim(), serving_unit: form.serving_unit.trim() || 'serving' };
  for (const { key, name } of FIELDS) {
    const n = toNumber(form[key]);
    if (!Number.isFinite(n) || n < 0) return [null, `${name} must be a number of 0 or more.`];
    food[key] = n;
  }
  return [food, null];
}

function FoodFields({ form, setForm, idPrefix }) {
  return (
    <div className="nt-food-fields">
      <label className="nt-field nt-field-wide">
        <span>Name</span>
        <input id={`${idPrefix}-name`} type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="nt-field">
        <span>Serving size</span>
        <input type="text" placeholder="e.g. 100g" value={form.serving_unit}
          onChange={(e) => setForm({ ...form, serving_unit: e.target.value })} />
      </label>
      {FIELDS.map(({ key, label }) => (
        <label key={key} className="nt-field">
          <span>{label}</span>
          <input type="number" inputMode="decimal" min="0" step="any" value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        </label>
      ))}
    </div>
  );
}

/** Saved foods: add, edit, delete, and log one to today right now. */
export default function FoodLibrary({ foods, onCreate, onUpdate, onDelete, onLogNow }) {
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return foods.filter((f) => !q || f.name.toLowerCase().includes(q));
  }, [foods, query]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const [food, problem] = parseFood(form);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      await onCreate(food);
      setForm(EMPTY);
      setError(null);
    } catch (err) {
      setError(err.message || 'Could not save the food.');
    } finally {
      setBusy(false);
    }
  };

  const logNow = async (food) => {
    try {
      await onLogNow(food);
      setNotice(`Logged ${food.name} to today.`);
    } catch (err) {
      setNotice(err.message || 'Could not log it.');
    }
  };

  return (
    <div className="nt-library">
      <form className="nt-card" onSubmit={handleCreate} noValidate>
        <h2 className="nt-card-title">Add a food</h2>
        <p className="nt-muted">Enter the numbers for one serving. You can log any number of servings later.</p>
        <FoodFields form={form} setForm={setForm} idPrefix="new-food" />
        <div className="nt-row">
          <button type="submit" className="nt-btn nt-btn-primary" disabled={busy}>Save food</button>
        </div>
        {error && <p className="nt-error" role="alert">{error}</p>}
      </form>

      <section className="nt-card" aria-label="My foods">
        <div className="nt-row nt-row-between">
          <h2 className="nt-card-title">My Foods ({foods.length})</h2>
          <label className="nt-field nt-field-inline">
            <span className="nt-sr-only">Filter my foods</span>
            <input type="search" placeholder="Filter…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>
        {notice && <p className="nt-notice" role="status">{notice}</p>}
        {shown.length === 0 ? (
          <p className="nt-muted">{foods.length === 0 ? 'No saved foods yet.' : 'Nothing matches that filter.'}</p>
        ) : (
          <ul className="nt-food-list">
            {shown.map((f) => (
              <FoodRow key={f.id} food={f} onUpdate={onUpdate} onDelete={onDelete} onLogNow={logNow} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FoodRow({ food, onUpdate, onDelete, onLogNow }) {
  const [mode, setMode] = useState('view'); // 'view' | 'edit' | 'confirm-delete'
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);

  const startEdit = () => {
    setForm({
      name: food.name, serving_unit: food.serving_unit || '',
      calories: String(food.calories), protein: String(food.protein), carbs: String(food.carbs), fat: String(food.fat),
    });
    setError(null);
    setMode('edit');
  };

  const save = async () => {
    const [parsed, problem] = parseFood(form);
    if (problem) return setError(problem);
    try {
      await onUpdate(food.id, parsed);
      setMode('view');
    } catch (err) {
      setError(err.message || 'Could not save.');
    }
  };

  const remove = async () => {
    try {
      await onDelete(food.id);
    } catch (err) {
      setError(err.message || 'Could not delete.');
    }
  };

  return (
    <li className="nt-food-row">
      {mode === 'edit' ? (
        <div className="nt-food-edit">
          <FoodFields form={form} setForm={setForm} idPrefix={`food-${food.id}`} />
          <div className="nt-row">
            <button type="button" className="nt-btn nt-btn-primary" onClick={save}>Save</button>
            <button type="button" className="nt-btn" onClick={() => setMode('view')}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          <div className="nt-food-info">
            <strong>{food.name}</strong>
            <span className="nt-muted">per {food.serving_unit || 'serving'}</span>
          </div>
          <div className="nt-entry-macros">
            <span className="nt-kcal">{fmtInt(food.calories)} kcal</span>
            <span className="nt-chip nt-protein">{fmt1(food.protein)}g P</span>
            <span className="nt-chip nt-carbs">{fmt1(food.carbs)}g C</span>
            <span className="nt-chip nt-fat">{fmt1(food.fat)}g F</span>
          </div>
          {mode === 'confirm-delete' ? (
            <div className="nt-entry-confirm">
              <span>Delete {food.name}?</span>
              <button type="button" className="nt-btn nt-btn-danger" onClick={remove}>Yes, delete</button>
              <button type="button" className="nt-btn" onClick={() => setMode('view')}>Keep</button>
            </div>
          ) : (
            <div className="nt-entry-actions">
              <button type="button" className="nt-btn nt-btn-primary" onClick={() => onLogNow(food)}>Log now</button>
              <button type="button" className="nt-icon-btn" aria-label={`Edit ${food.name}`} onClick={startEdit}>Edit</button>
              <button type="button" className="nt-icon-btn" aria-label={`Delete ${food.name}`}
                onClick={() => setMode('confirm-delete')}>Delete</button>
            </div>
          )}
        </>
      )}
      {error && <p className="nt-error" role="alert">{error}</p>}
    </li>
  );
}
