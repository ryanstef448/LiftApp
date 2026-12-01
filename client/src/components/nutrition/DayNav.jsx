import React from 'react';
import { addDays, formatDayLabel, localDateString } from '../../lib/dates';

/** Previous / next day, a date picker, and a jump back to today. */
export default function DayNav({ date, onChange }) {
  const today = localDateString();
  const isToday = date === today;
  return (
    <nav className="nt-daynav" aria-label="Choose day">
      <button type="button" className="nt-btn" aria-label="Previous day" onClick={() => onChange(addDays(date, -1))}>
        ‹
      </button>
      <div className="nt-daynav-label">
        <strong>{isToday ? 'Today' : formatDayLabel(date)}</strong>
        <input
          type="date"
          aria-label="Pick a date"
          value={date}
          onChange={(e) => e.target.value && onChange(e.target.value)}
        />
      </div>
      <button type="button" className="nt-btn" aria-label="Next day" onClick={() => onChange(addDays(date, 1))}>
        ›
      </button>
      <button type="button" className="nt-btn" onClick={() => onChange(today)} disabled={isToday}>
        Today
      </button>
    </nav>
  );
}
