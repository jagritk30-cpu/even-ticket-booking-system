import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App foundation', () => {
  it('renders application header and main landmark', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /event ticket booking system/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
  });
});
