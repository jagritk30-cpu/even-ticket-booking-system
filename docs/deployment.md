# Deployment Guide

This guide covers deploying the **Event Ticket Booking System** using MongoDB Atlas (database), Render or Railway (Express API), and Vercel or Netlify (React SPA).

> **Note:** All deployment blueprints ([`render.yaml`](../render.yaml), [`frontend/vercel.json`](../frontend/vercel.json), [`frontend/public/_redirects`](../frontend/public/_redirects)) contain zero secrets. Supply real environment values only inside your hosting provider's dashboard.

---

## 1. Database: MongoDB Atlas

1. Create a MongoDB Atlas cluster (M0 free tier or higher). MongoDB Atlas deploys clusters as replica sets by default, which is required for the API's multi-document ACID booking and cancellation transactions.
2. Under **Database Access**, create a dedicated application user with **readWrite** permission on your target database (e.g. `event_booking`).
3. Under **Network Access**, allow your API hosting provider's outbound IPs (or configure private peering/VPC; use `0.0.0.0/0` only if your PaaS uses dynamic outbound IPs and rotate strong credentials).
4. Copy the SRV connection string and append the database name:

   ```text
   mongodb+srv://<db_user>:<db_password>@<cluster-host>/event_booking?retryWrites=true&w=majority
   ```

5. **Initial Admin Account:** The `npm run seed:admin` CLI intentionally refuses to run when `NODE_ENV=production`. For production, provision the first admin deliberately by inserting a user document with `role: "admin"` and a bcrypt-hashed `passwordHash` (`cost >= 10`) via Atlas Data Explorer or a one-time audited admin bootstrap script against your Atlas URI.

---

## 2. Backend API: Render or Railway

### Render (Blueprint included: `render.yaml`)

1. Connect your Git repository in Render and select **New Blueprint Instance** (or create a Web Service manually).
2. Configuration:
   - **Build Command:** `npm ci --include=dev && npm run build --workspace=backend`
   - **Start Command:** `npm start --workspace=backend`
   - **Health Check Path:** `/api/health`
3. Set the required environment variables in Render (never commit secrets):

| Variable         | Required | Example / Notes                                                                |
| :--------------- | :------- | :----------------------------------------------------------------------------- |
| `NODE_ENV`       | Yes      | `production`                                                                   |
| `PORT`           | Yes      | `4000` (or platform-injected `PORT`)                                           |
| `MONGODB_URI`    | Yes      | MongoDB Atlas `mongodb+srv://...` URI                                          |
| `JWT_SECRET`     | Yes      | Cryptographically random string ($\ge 32$ chars)                               |
| `JWT_EXPIRES_IN` | Yes      | `24h`                                                                          |
| `CORS_ORIGIN`    | Yes      | Exact frontend origin, e.g. `https://eventpass.vercel.app` (no trailing slash) |

### Railway (Alternative)

- **Root Directory:** repository root (`.`)
- **Build Command:** `npm ci && npm run build --workspace=backend`
- **Start Command:** `npm start --workspace=backend`
- **Variables:** Same table as above (`PORT` is injected automatically by Railway).

Verify deployment by requesting `GET https://<your-api-domain>/api/health` (`200`, `"database": "connected"`).

---

## 3. Frontend SPA: Vercel or Netlify

### Vercel (`frontend/vercel.json` included)

1. Import the Git repository in Vercel and set **Root Directory** to `frontend` (or run workspace build from repo root).
2. Configuration:
   - **Install Command (from repo root):** `npm ci`
   - **Build Command:** `npm run build` (inside `frontend/`, or `npm run build --workspace=frontend` from root)
   - **Output Directory:** `dist`
3. `frontend/vercel.json` rewrites all client-side routes (`/login`, `/register`, `/bookings`, `/admin`) to `/index.html`.
4. Set environment variable:
   - `VITE_API_BASE_URL=https://<your-api-domain>/api`

### Netlify (`frontend/public/_redirects` included)

- **Base directory:** `frontend` (with `npm ci` at root or workspace install)
- **Build command:** `npm run build`
- **Publish directory:** `frontend/dist`
- **Environment variable:** `VITE_API_BASE_URL=https://<your-api-domain>/api`
- `frontend/public/_redirects` handles SPA client-side route fallbacks (`/* /index.html 200`).

---

## 4. CORS & Post-Deploy Checklist

1. Deploy the backend first so you have its live HTTPS URL (`https://<api-domain>`).
2. Deploy the frontend with `VITE_API_BASE_URL=https://<api-domain>/api`.
3. Update the backend `CORS_ORIGIN` environment variable to match the exact deployed frontend origin (`https://<frontend-domain>`, without a trailing `/`) and redeploy/restart the API service.
4. Test registration, login, event listing, atomic ticket booking, and cancellation end-to-end over HTTPS.

---

## 5. Required Authorizations / Credentials for Live Deployment

Before an agent or CI/CD pipeline can perform a live deployment on your behalf, you must provide:

1. **GitHub remote & repository permissions** (for CI runs and Git-connected PaaS builds).
2. **MongoDB Atlas account / project access** and the resulting `MONGODB_URI` connection string (with DB credentials and allowlisted API egress).
3. **API hosting authorization** (Render or Railway account/CLI token) plus `JWT_SECRET` and `CORS_ORIGIN`.
4. **Frontend hosting authorization** (Vercel or Netlify account/CLI token) plus `VITE_API_BASE_URL`.
