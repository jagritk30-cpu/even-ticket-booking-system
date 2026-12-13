import type { ApiErrorDetail, ApiErrorPayload } from '../types/api';

const TOKEN_STORAGE_KEY = 'event_booking_token';
const USER_STORAGE_KEY = 'event_booking_user';

const FRIENDLY_ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Invalid email or password. Please check your credentials and try again.',
  DUPLICATE_EMAIL: 'An account with this email address already exists.',
  DUPLICATE_EVENT_CODE: 'That event code is already in use. Choose a unique event code.',
  INSUFFICIENT_SEATS: 'Not enough seats remain for the requested ticket quantity.',
  EVENT_ALREADY_STARTED: 'This event has already started and can no longer be booked or cancelled.',
  BOOKING_ALREADY_CANCELLED: 'This booking has already been cancelled.',
  EVENT_HAS_BOOKINGS:
    'This event cannot be deleted because it has existing booking history that must be preserved.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  UNAUTHORIZED: 'Your session has expired or is missing. Please sign in again.',
  INVALID_TOKEN: 'Your session is no longer valid. Please sign in again.',
  RATE_LIMIT_EXCEEDED: 'Too many requests right now. Please wait a moment and try again.',
};

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details?: ApiErrorDetail[]) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function translateApiError(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.details && err.details.length > 0) {
      return err.details.map((d) => d.message).join(' ');
    }
    return err.message || FRIENDLY_ERROR_MESSAGES[err.code] || 'Request failed.';
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'An unexpected error occurred. Please try again.';
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredAuth(token: string, userJson: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, userJson);
}

export function getStoredUserJson(): string | null {
  return localStorage.getItem(USER_STORAGE_KEY);
}

export function clearStoredAuth(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  return (configured || 'http://localhost:4000/api').replace(/\/+$/, '');
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options;
  const headers: Record<string, string> = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the server. Please verify your connection and try again.',
    );
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const payload = parsed as ApiErrorPayload | null;
    const code = payload?.error?.code ?? 'HTTP_ERROR';
    const rawMessage = payload?.error?.message;
    const friendly =
      FRIENDLY_ERROR_MESSAGES[code] ?? rawMessage ?? `Request failed (${response.status})`;
    const details = payload?.error?.details;

    if (response.status === 401 && auth && unauthorizedHandler) {
      unauthorizedHandler();
    }

    throw new ApiClientError(response.status, code, friendly, details);
  }

  return parsed as T;
}
