import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import AddEntryForm from './AddEntryForm';

const foods = [
  { id: 1, name: 'Chicken Breast (Cooked)', calories: 165, protein: 31, carbs: 0, fat: 3.6, serving_unit: '100g' },
  { id: 2, name: 'Brown Rice (Cooked)', calories: 216, protein: 5, carbs: 45, fat: 1.8, serving_unit: '1 cup' },
];

const setup = (props = {}) => {
  const onAdd = vi.fn().mockResolvedValue({});
  const onSaveFood = vi.fn().mockResolvedValue({ id: 99 });
  render(<AddEntryForm foods={foods} onAdd={onAdd} onSaveFood={onSaveFood} defaultTime="13:45" {...props} />);
  return { onAdd, onSaveFood };
};
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('AddEntryForm: saved foods', () => {
  it('searches saved foods, previews macros, and adds with servings and time', async () => {
    const { onAdd } = setup();
    type('Search my foods', 'rice');
    expect(screen.queryByRole('button', { name: /Chicken/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Brown Rice/ }));

    type('Servings', '1.5');
    type('Time', '12:30');
    expect(screen.getByText(/324 kcal/)).toBeInTheDocument(); // 216 x 1.5
    fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));

    await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ food_id: 2, servings: 1.5, logged_at: '12:30' }));
  });

  it('defaults the time to the provided current time', () => {
    setup();
    expect(screen.getByLabelText('Time')).toHaveValue('13:45');
  });

  it('will not add without a chosen food or with zero servings', async () => {
    const { onAdd } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/choose a food/i);

    fireEvent.click(screen.getByRole('button', { name: /Chicken/ }));
    type('Servings', '0');
    fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/servings/i);
    expect(onAdd).not.toHaveBeenCalled();
  });
});

describe('AddEntryForm: quick entry', () => {
  const fillQuick = (over = {}) => {
    fireEvent.click(screen.getByRole('tab', { name: 'Quick entry' }));
    const v = { Name: 'Protein shake', Calories: '250', 'Protein (g)': '40', 'Carbs (g)': '10', 'Fat (g)': '5', ...over };
    Object.entries(v).forEach(([label, value]) => type(label, value));
  };

  it('logs a one-off entry', async () => {
    const { onAdd, onSaveFood } = setup();
    fillQuick();
    fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));
    await waitFor(() =>
      expect(onAdd).toHaveBeenCalledWith({
        name: 'Protein shake', calories: 250, protein: 40, carbs: 10, fat: 5, servings: 1, logged_at: '13:45',
      }),
    );
    expect(onSaveFood).not.toHaveBeenCalled();
  });

  it.each([
    ['a blank name', { Name: '  ' }, /name/i],
    ['negative calories', { Calories: '-10' }, /calories/i],
    ['missing fat', { 'Fat (g)': '' }, /fat/i],
  ])('rejects %s with an inline message', async (_label, over, message) => {
    const { onAdd } = setup();
    fillQuick(over);
    fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('can also save the entry to My Foods and logs it from the saved food', async () => {
    const { onAdd, onSaveFood } = setup();
    fillQuick();
    type('Servings', '2');
    fireEvent.click(screen.getByLabelText('Save to My Foods'));
    fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));
    await waitFor(() =>
      expect(onSaveFood).toHaveBeenCalledWith({ name: 'Protein shake', calories: 250, protein: 40, carbs: 10, fat: 5 }),
    );
    await waitFor(() => expect(onAdd).toHaveBeenCalledWith({ food_id: 99, servings: 2, logged_at: '13:45' }));
  });

  it('shows a server error instead of an alert box', async () => {
    const onAdd = vi.fn().mockRejectedValue(new Error('calories must be a number of 0 or more'));
    render(<AddEntryForm foods={foods} onAdd={onAdd} onSaveFood={vi.fn()} defaultTime="09:00" />);
    fillQuick();
    fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('calories must be a number of 0 or more');
  });
});
