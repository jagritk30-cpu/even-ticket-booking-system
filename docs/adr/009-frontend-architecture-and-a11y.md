# ADR-009: React Architecture, State, Validation & Accessibility

## Context

The frontend is a React + TypeScript + Vite + Tailwind CSS SPA providing auth, upcoming events dashboard, search/filtering, ticket booking, My Bookings with cancellation, and Admin event/seat management.

## Decision

1. **Architecture & Routing:**
   - Organize `frontend/src/` by role/concern (`api/`, `context/`, `components/`, `pages/`, `types/`, `utils/`).
   - Use `react-router-dom` with `ProtectedRoute` (requires authenticated user) and `AdminRoute` (requires `user.role === 'admin'`).
   - Routes: `/login`, `/register`, `/` (Upcoming Events Dashboard + Search/Filter), `/bookings` (My Bookings), `/admin` (Admin Management).
2. **Auth & Server State:**
   - `AuthContext` stores the JWT and current user (`localStorage` persistence + clean logout on `401`).
   - `@tanstack/react-query` manages all API fetching, caching, loading/error states, and automatic cache invalidation (e.g., booking or cancelling invalidates `['events']` and `['bookings', 'me']` immediately so seat counts stay accurate).
3. **Form Validation:**
   - `react-hook-form` + `@hookform/resolvers/zod` validates login, registration, booking quantity, and admin event/add-seats forms client-side before submission, while surfacing server `error.message` / `error.details` inline.
4. **Accessibility (WCAG 2.1 AA Basics):**
   - Semantic HTML landmarks (`<header>`, `<nav>`, `<main>`), explicit `<label htmlFor>` associations, `aria-invalid` + `aria-describedby` for field errors, `role="alert"` for async error banners, keyboard-navigable modals (`Escape` closes, focus returns to trigger), visible `focus-visible:` outlines, and clear disabled states (`disabled` + explanatory text) when an event is sold out or already started.

## Justification

Combining TanStack Query with React Hook Form + Zod prevents stale seat-count UI state, eliminates boilerplate fetch/loading flags, and enforces consistent validation and accessibility across all forms.
