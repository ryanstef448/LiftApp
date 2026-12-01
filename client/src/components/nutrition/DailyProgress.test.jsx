import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import DailyProgress from './DailyProgress';

const goals = { calories: 2400, protein: 180, carbs: 240, fat: 75 };

describe('DailyProgress', () => {
  it('shows eaten, goal and remaining for each target', () => {
    render(
      <DailyProgress
        totals={{ totalCalories: 1500, totalProtein: 120.5, totalCarbs: 100, totalFat: 40 }}
        goals={goals}
      />,
    );
    const cal = within(screen.getByRole('group', { name: 'Calories' }));
    expect(cal.getByText('1,500')).toBeInTheDocument();
    expect(cal.getByText(/of 2,400 kcal/)).toBeInTheDocument();
    expect(cal.getByText('900 kcal left')).toBeInTheDocument();
    expect(cal.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '63');

    const protein = within(screen.getByRole('group', { name: 'Protein' }));
    expect(protein.getByText('59.5 g left')).toBeInTheDocument();
  });

  it('shows how far over a goal you are and caps the bar at 100%', () => {
    render(
      <DailyProgress
        totals={{ totalCalories: 2650, totalProtein: 180, totalCarbs: 0, totalFat: 80 }}
        goals={goals}
      />,
    );
    const cal = within(screen.getByRole('group', { name: 'Calories' }));
    expect(cal.getByText('Over by 250 kcal')).toBeInTheDocument();
    expect(cal.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByRole('group', { name: 'Calories' })).toHaveClass('is-over');
    expect(within(screen.getByRole('group', { name: 'Protein' })).getByText('Goal reached')).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Fat' })).getByText('Over by 5 g')).toBeInTheDocument();
  });

  it('copes with a missing goal', () => {
    render(<DailyProgress totals={{ totalCalories: 300, totalProtein: 0, totalCarbs: 0, totalFat: 0 }} goals={{}} />);
    expect(within(screen.getByRole('group', { name: 'Calories' })).getByText('No goal set')).toBeInTheDocument();
  });
});
