import React from 'react';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import EntryTimeline from './EntryTimeline';

const entry = (id, logged_at, name, calories, extra = {}) => ({
  id, logged_at, name, calories, protein: 10, carbs: 20, fat: 5, servings: 1, ...extra,
});

const entries = [
  entry(3, '19:10', 'Salmon & potato', 710),
  entry(1, '07:40', 'Oatmeal', 390),
  entry(2, '12:20', 'Chicken & rice', 620, { servings: 2 }),
];

describe('EntryTimeline', () => {
  it('lists entries in time order with a running calorie total', () => {
    render(<EntryTimeline entries={entries} onUpdate={vi.fn()} onDelete={vi.fn()} />);
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => within(li).getByRole('heading').textContent)).toEqual([
      'Oatmeal', 'Chicken & rice', 'Salmon & potato',
    ]);
    expect(within(items[0]).getByText('7:40 AM')).toBeInTheDocument();
    expect(within(items[0]).getByText('390 so far')).toBeInTheDocument();
    expect(within(items[1]).getByText('1,010 so far')).toBeInTheDocument();
    expect(within(items[2]).getByText('1,720 so far')).toBeInTheDocument();
    expect(within(items[1]).getByText(/2 servings/)).toBeInTheDocument();
  });

  it('shows an empty state', () => {
    render(<EntryTimeline entries={[]} onUpdate={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/Nothing logged yet/i)).toBeInTheDocument();
  });

  it('edits servings and time inline', async () => {
    const onUpdate = vi.fn().mockResolvedValue({});
    render(<EntryTimeline entries={entries} onUpdate={onUpdate} onDelete={vi.fn()} />);
    const oatmeal = screen.getAllByRole('listitem')[0];
    fireEvent.click(within(oatmeal).getByRole('button', { name: 'Edit Oatmeal' }));
    fireEvent.change(within(oatmeal).getByLabelText('Servings'), { target: { value: '1.5' } });
    fireEvent.change(within(oatmeal).getByLabelText('Time'), { target: { value: '08:05' } });
    fireEvent.click(within(oatmeal).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith(1, { servings: 1.5, logged_at: '08:05' }));
  });

  it('rejects zero servings when editing', async () => {
    const onUpdate = vi.fn();
    render(<EntryTimeline entries={entries} onUpdate={onUpdate} onDelete={vi.fn()} />);
    const oatmeal = screen.getAllByRole('listitem')[0];
    fireEvent.click(within(oatmeal).getByRole('button', { name: 'Edit Oatmeal' }));
    fireEvent.change(within(oatmeal).getByLabelText('Servings'), { target: { value: '0' } });
    fireEvent.click(within(oatmeal).getByRole('button', { name: 'Save' }));
    expect(await within(oatmeal).findByRole('alert')).toHaveTextContent(/servings/i);
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('asks for confirmation before deleting', async () => {
    const onDelete = vi.fn().mockResolvedValue();
    render(<EntryTimeline entries={entries} onUpdate={vi.fn()} onDelete={onDelete} />);
    const salmon = screen.getAllByRole('listitem')[2];
    fireEvent.click(within(salmon).getByRole('button', { name: 'Delete Salmon & potato' }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(within(salmon).getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(3));
  });
});
