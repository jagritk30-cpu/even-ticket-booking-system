import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp, seedTestSession, stubFetch, mockJsonResponse } from './testUtils';

describe('App foundation', () => {
  it('renders application landmarks and brand header', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(mockJsonResponse(200, { events: [] }));
    seedTestSession({ id: 'u1', name: 'Test User', email: 'test@example.com', role: 'user' });

    renderApp('/');

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary/i })).toBeInTheDocument();
  });
});
