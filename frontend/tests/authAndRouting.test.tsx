import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockJsonResponse, renderApp, seedTestSession, stubFetch } from './testUtils';

describe('Authentication & Role-Aware Navigation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('redirects unauthenticated users from protected routes to login', async () => {
    renderApp('/bookings');

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('validates login fields client-side and translates 401 server errors', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse(401, {
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
      }),
    );

    renderApp('/login');

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/please enter a valid email address/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
  });

  it('registers a user, redirects to dashboard, and hides admin console from standard users', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch();
    fetchMock
      .mockResolvedValueOnce(
        mockJsonResponse(201, {
          token: 'jwt-user',
          user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' },
        }),
      )
      .mockResolvedValueOnce(mockJsonResponse(200, { events: [] }));

    renderApp('/register');

    await user.type(screen.getByLabelText(/full name/i), 'Alice');
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/^password/i), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin console/i })).not.toBeInTheDocument();
  });

  it('redirects standard users away from /admin and exposes Admin Console to admins', async () => {
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValue(mockJsonResponse(200, { events: [] }));

    seedTestSession({ id: 'u1', name: 'Standard', email: 'user@example.com', role: 'user' });
    renderApp('/admin');

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: /admin console/i })).not.toBeInTheDocument();
    });
  });

  it('renders Admin Console link when signed in as admin and supports sign out + mobile menu', async () => {
    const user = userEvent.setup();
    const fetchMock = stubFetch();
    fetchMock.mockResolvedValueOnce(mockJsonResponse(200, { events: [] }));
    seedTestSession({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'admin' });

    renderApp('/');

    expect(await screen.findByRole('link', { name: /admin console/i })).toBeInTheDocument();

    const menuButton = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getAllByRole('button', { name: /sign out/i })[0]);
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });
});
