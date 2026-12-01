import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Nutrition from './Nutrition';

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

const foods = [{ id: 7, name: 'Greek Yogurt 0%', calories: 100, protein: 18, carbs: 6, fat: 0, serving_unit: '1 cup' }];

// A tiny in-memory stand-in for the API, keyed on URL + method like the other client tests.
function fakeServer() {
  const entries = [{ id: 1, date: TODAY, logged_at: '07:40', name: 'Oatmeal', servings: 1, calories: 390, protein: 34, carbs: 45, fat: 6 }];
  let nextId = 2;
  const json = (body, status = 200) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
  const totals = (date) => {
    const day = entries.filter((e) => e.date === date);
    const sum = (k) => day.reduce((s, e) => s + e[k], 0);
    return { totalCalories: sum('calories'), totalProtein: sum('protein'), totalCarbs: sum('carbs'), totalFat: sum('fat') };
  };
  const calls = [];
  const fetchMock = vi.fn((url, opts = {}) => {
    const method = opts.method || 'GET';
    calls.push({ url, method, body: opts.body ? JSON.parse(opts.body) : undefined });
    if (url.startsWith('/api/foods') && method === 'GET') return json(foods);
    if (url.startsWith('/api/logs?') && method === 'GET') {
      const date = new URL(url, 'http://x').searchParams.get('date');
      return json({ date, entries: entries.filter((e) => e.date === date), totals: totals(date) });
    }
    if (url === '/api/logs' && method === 'POST') {
      const b = JSON.parse(opts.body);
      const f = foods.find((x) => x.id === b.food_id);
      const e = { id: nextId++, date: b.date, logged_at: b.logged_at, name: f.name, servings: b.servings,
        calories: f.calories * b.servings, protein: f.protein * b.servings, carbs: f.carbs * b.servings, fat: f.fat * b.servings };
      entries.push(e);
      return json(e, 201);
    }
    return json({});
  });
  return { fetchMock, calls };
}

describe('Nutrition page', () => {
  let server;
  beforeEach(() => {
    server = fakeServer();
    globalThis.fetch = server.fetchMock;
  });

  it('opens on today with progress, the add form and the timeline', async () => {
    render(<Nutrition />);
    expect(screen.getByRole('tab', { name: 'Today', selected: true })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Oatmeal' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Calories' })).toHaveTextContent('390');
    expect(server.calls.find((c) => c.url.startsWith('/api/logs?')).url).toBe(`/api/logs?date=${TODAY}`);
  });

  it('adds a saved food to today and updates the totals and timeline', async () => {
    render(<Nutrition />);
    await screen.findByRole('heading', { name: 'Oatmeal' });
    fireEvent.change(screen.getByLabelText('Search my foods'), { target: { value: 'yog' } });
    fireEvent.click(await screen.findByRole('button', { name: /Greek Yogurt/ }));
    fireEvent.change(screen.getByLabelText('Servings'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Time'), { target: { value: '15:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));

    expect(await screen.findByRole('heading', { name: 'Greek Yogurt 0%' })).toBeInTheDocument();
    const post = server.calls.find((c) => c.method === 'POST');
    expect(post.body).toEqual({ food_id: 7, servings: 2, logged_at: '15:30', date: TODAY });
    await waitFor(() => expect(screen.getByRole('group', { name: 'Calories' })).toHaveTextContent('590'));
    const items = within(screen.getByRole('region', { name: 'Food timeline' })).getAllByRole('listitem');
    expect(within(items[1]).getByText('590 so far')).toBeInTheDocument();
  });

  it('moves between days and back to today', async () => {
    render(<Nutrition />);
    await screen.findByRole('heading', { name: 'Oatmeal' });
    fireEvent.click(screen.getByRole('button', { name: 'Previous day' }));
    expect(await screen.findByText(/Nothing logged yet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(await screen.findByRole('heading', { name: 'Oatmeal' })).toBeInTheDocument();
  });

  it('switches to the My Foods tab', async () => {
    render(<Nutrition />);
    fireEvent.click(screen.getByRole('tab', { name: 'My Foods' }));
    expect(await screen.findByText('Greek Yogurt 0%')).toBeInTheDocument();
  });
});
