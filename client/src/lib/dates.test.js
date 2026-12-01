import { describe, it, expect } from 'vitest';
import { localDateString, addDays, nowTimeHHMM, formatTime12, formatDayLabel } from './dates';

// vite.config.js pins tests to TZ=America/New_York so the evening case below is meaningful.
describe('dates (local time, never UTC)', () => {
  it('keeps a late-evening moment on the same local day', () => {
    const lateEvening = new Date(2026, 10, 30, 23, 30); // Nov 30, 11:30 PM local
    expect(lateEvening.toISOString().startsWith('2026-12-01')).toBe(true); // the old UTC bug
    expect(localDateString(lateEvening)).toBe('2026-11-30');
  });

  it('adds days across month, year and leap-day boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09'); // DST change
  });

  it('formats the current time as 24-hour HH:MM', () => {
    expect(nowTimeHHMM(new Date(2026, 10, 30, 7, 5))).toBe('07:05');
    expect(nowTimeHHMM(new Date(2026, 10, 30, 23, 59))).toBe('23:59');
  });

  it('formats HH:MM for display in 12-hour time', () => {
    expect(formatTime12('00:15')).toBe('12:15 AM');
    expect(formatTime12('07:40')).toBe('7:40 AM');
    expect(formatTime12('12:00')).toBe('12:00 PM');
    expect(formatTime12('19:10')).toBe('7:10 PM');
    expect(formatTime12(null)).toBe('');
  });

  it('labels a date string without shifting it a day', () => {
    expect(formatDayLabel('2026-11-30')).toMatch(/Nov 30/);
  });
});
