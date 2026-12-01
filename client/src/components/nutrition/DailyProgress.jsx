import React from 'react';
import { fmtInt, fmt1 } from '../../lib/format';

const TARGETS = [
  { key: 'calories', total: 'totalCalories', label: 'Calories', unit: 'kcal', fmt: fmtInt },
  { key: 'protein', total: 'totalProtein', label: 'Protein', unit: 'g', fmt: fmt1 },
  { key: 'carbs', total: 'totalCarbs', label: 'Carbs', unit: 'g', fmt: fmt1 },
  { key: 'fat', total: 'totalFat', label: 'Fat', unit: 'g', fmt: fmt1 },
];

function status(eaten, goal, unit, fmt) {
  if (!goal) return 'No goal set';
  const diff = goal - eaten;
  if (Math.abs(diff) < 0.05) return 'Goal reached';
  return diff > 0 ? `${fmt(diff)} ${unit} left` : `Over by ${fmt(-diff)} ${unit}`;
}

/** Eaten vs goal for calories and each macro. `goals` = { calories, protein, carbs, fat }. */
export default function DailyProgress({ totals, goals }) {
  return (
    <section className="nt-progress" aria-label="Today's progress">
      {TARGETS.map(({ key, total, label, unit, fmt }) => {
        const eaten = Number(totals?.[total]) || 0;
        const goal = Number(goals?.[key]) || 0;
        const pct = goal ? Math.min(100, Math.round((eaten / goal) * 100)) : 0;
        const over = goal > 0 && eaten - goal >= 0.05;
        return (
          <div
            key={key}
            role="group"
            aria-label={label}
            className={`nt-progress-item nt-${key}${key === 'calories' ? ' nt-progress-main' : ''}${over ? ' is-over' : ''}`}
          >
            <div className="nt-progress-head">
              <span className="nt-progress-label">{label}</span>
              <span className="nt-progress-numbers">
                <strong>{fmt(eaten)}</strong>
                {goal > 0 && <span className="nt-muted"> of {fmt(goal)} {unit}</span>}
              </span>
            </div>
            <div
              className="nt-bar"
              role="progressbar"
              aria-label={`${label} progress`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
            >
              <div className="nt-bar-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="nt-progress-status">{status(eaten, goal, unit, fmt)}</div>
          </div>
        );
      })}
    </section>
  );
}
