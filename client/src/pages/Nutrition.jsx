import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiJson } from '../lib/api';
import { localDateString, nowTimeHHMM } from '../lib/dates';
import useDayLog from '../hooks/useDayLog';
import DayNav from '../components/nutrition/DayNav';
import DailyProgress from '../components/nutrition/DailyProgress';
import AddEntryForm from '../components/nutrition/AddEntryForm';
import EntryTimeline from '../components/nutrition/EntryTimeline';
import FoodLibrary from '../components/nutrition/FoodLibrary';
import NutritionStats from '../components/NutritionStats';
import '../styles/nutrition.css';

const TABS = [
  ['today', 'Today'],
  ['foods', 'My Foods'],
  ['stats', 'Stats'],
];

export default function Nutrition() {
  const { authFetch, user } = useAuth();
  const [tab, setTab] = useState('today');
  const [date, setDate] = useState(() => localDateString());
  const [foods, setFoods] = useState([]);
  const [foodsVersion, setFoodsVersion] = useState(0);
  const day = useDayLog(date);

  // (Re)load saved foods whenever the user changes or a food is added/edited/deleted.
  useEffect(() => {
    let cancelled = false;
    apiJson(authFetch, '/api/foods')
      .then((data) => !cancelled && setFoods(data))
      .catch((err) => console.error('Could not load saved foods:', err));
    return () => {
      cancelled = true;
    };
  }, [authFetch, foodsVersion]);
  const loadFoods = useCallback(() => setFoodsVersion((v) => v + 1), []);

  const createFood = async (food) => {
    const saved = await apiJson(authFetch, '/api/foods', { method: 'POST', body: food });
    await loadFoods();
    return saved;
  };
  const updateFood = async (id, food) => {
    await apiJson(authFetch, `/api/foods/${id}`, { method: 'PUT', body: food });
    await loadFoods();
  };
  const deleteFood = async (id) => {
    await apiJson(authFetch, `/api/foods/${id}`, { method: 'DELETE' });
    await loadFoods();
  };
  // "Log now" from My Foods always goes to today at the current time.
  const logFoodNow = async (food) => {
    const today = localDateString();
    await apiJson(authFetch, '/api/logs', {
      method: 'POST',
      body: { food_id: food.id, servings: 1, logged_at: nowTimeHHMM(), date: today },
    });
    if (date === today) await day.reload();
  };

  const goals = {
    calories: user?.calorie_goal,
    protein: user?.protein_goal,
    carbs: user?.carbs_goal,
    fat: user?.fat_goal,
  };

  return (
    <div className="nt-page">
      <header className="nt-header">
        <h1>Nutrition</h1>
        <div className="nt-tabs" role="tablist" aria-label="Nutrition sections">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? 'is-active' : ''}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {tab === 'today' && (
        <div className="nt-today">
          <DayNav date={date} onChange={setDate} />
          {day.error && <p className="nt-error" role="alert">Could not load this day: {day.error}</p>}
          <DailyProgress totals={day.totals} goals={goals} />
          <AddEntryForm key={date} foods={foods} onAdd={day.addEntry} onSaveFood={createFood} />
          {day.loading && day.entries.length === 0 ? (
            <p className="nt-muted" aria-busy="true">Loading…</p>
          ) : (
            <EntryTimeline entries={day.entries} onUpdate={day.updateEntry} onDelete={day.deleteEntry} />
          )}
        </div>
      )}

      {tab === 'foods' && (
        <FoodLibrary
          foods={foods}
          onCreate={createFood}
          onUpdate={updateFood}
          onDelete={deleteFood}
          onLogNow={logFoodNow}
        />
      )}

      {tab === 'stats' && <NutritionStats />}
    </div>
  );
}
