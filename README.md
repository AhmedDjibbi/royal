# Royal Thalassa Monastir

A responsive resort discovery and booking experience for Royal Thalassa Monastir in Tunisia. Guests can browse rooms, reserve stays and dining, register for experiences, submit reviews and service requests, and manage reservations from the guest portal. Hotel staff can manage room pricing and availability, bookings, dining reservations, guest-care tickets, and resort events.

## Run with Docker

1. Copy `.env.example` to `.env`.
2. Replace placeholder `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` values with unique values.
3. From the project root, run `docker compose up --build`.
4. Open `http://localhost`. The API status page is available at `http://localhost/api/status`.

Nginx proxies `/api` requests to the backend on the private Docker network. The backend uses PostgreSQL 16 (`pg`) and connects to the bundled `postgres` service; records persist in the `postgres_data` volume. The startup seed initializes an empty database and is safe to run on every start. Do not commit `.env` or use example credentials in a real deployment.

The first seed run provisions an administrator only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are configured. Changing environment values later does not reset an existing admin password.

## Deploy to Vercel with Neon Postgres

The root `vercel.json` defines two services: `app` (Vite at `/`) and `server` (Express, publicly routed under `/api/*`). The API receives the original `/api/...` path, which matches its Express mounts. The browser uses the same-origin `/api` base; no frontend build-time API hostname is needed.

Vercel Functions do not have persistent local disk storage, so production data is stored in a Neon Postgres database provisioned through the Vercel Marketplace:

1. Import or open the project in Vercel.
2. In the project dashboard, open **Storage**, choose **Create Database**, and select **Neon** (Postgres) from the Marketplace.
3. Create the database and connect it to this project for the environments you deploy (Production, Preview, and Development as needed). Vercel injects the connection variables into the project, typically `DATABASE_URL` along with granular `PG*` and unpooled variables.
4. Application environment variables in **Project Settings → Environment Variables** are optional because working defaults for `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` are provided in `server/config/authDefaults.js`. For a real deployment, override them:
   - `JWT_SECRET`: a private random secret of at least 32 characters.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: administrator credentials; use a unique password of 10–72 characters. The administrator is provisioned automatically during API initialization when no matching admin exists.
   - `ADMIN_NAME`: optional administrator display name.
   - `CLIENT_ORIGINS`: optional comma-separated allowed browser origins if the frontend is served from a different origin.
5. Redeploy after connecting the database and saving the variables.

The API reads `DATABASE_URL` first and also falls back through `POSTGRES_URL`, `DATABASE_URL_UNPOOLED`, `POSTGRES_URL_NON_POOLING`, and the granular `PGHOST`/`PGUSER`/`PGDATABASE`/`PGPASSWORD`/`PGPORT`/`PGSSLMODE` (or `POSTGRES_*`) variables injected by the Neon integration. If none are configured, it falls back to the hardcoded Neon connection string in `server/config/db.js`. SSL is enabled automatically for remote hosts.

On the first API request, the server lazily creates any missing tables (serialized with a PostgreSQL advisory lock) and seeds sample hotel records into an empty database (serialized and atomic). Existing records are left untouched on later cold starts, and reservations, reviews, complaints, and guest accounts persist across cold starts and across serverless instances. The API cache is in-memory per instance; Redis is not required.

For local Vercel-style routing, install the Vercel CLI and run `vercel dev` from the repository root. To use the linked Neon database locally, run `vercel env pull server/.env` from the repository root or paste its `DATABASE_URL` into `server/.env`. The frontend is a static Vite build and calls `/api` through the public same-domain rewrite, rather than making a server-side call to another service.

## Run locally

Requirements: Node.js 20+ and PostgreSQL 14+ (local, Docker, or Neon).

1. Start PostgreSQL. With Docker Compose, run `docker compose up -d postgres` from the project root; this exposes `royal_thalassa` on `localhost:5432` with user `royal` and password `royal_local_password`. Any other PostgreSQL connection string works too.
2. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`. `JWT_SECRET` and admin variables are optional overrides; defaults live in `server/config/authDefaults.js`. Never commit `server/.env`.
3. In `server`, run `npm install`, then `npm run seed` once to initialize the schema and sample records (and provision the configured administrator). Start the API with `npm start`.
4. In the project root, run `npm install` and `npm run dev`.
5. Open the Vite URL printed in the terminal. Vite proxies `/api` to `http://localhost:5000`.

The server reads `DATABASE_URL` (or the `PG*`/`POSTGRES_*` variables), `PORT`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CLIENT_ORIGINS`. The API cache is in-memory and requires no Redis service.

To intentionally replace sample data, run `npm run seed -- --force` from `server`. **This deletes existing bookings, dining reservations, events, reviews, complaints, and room/restaurant catalog data, then re-seeds the samples.**

## Quality checks

From the project root, run `npm run build`, `npm run lint`, and `npm test`. The automated tests cover authentication input and middleware, signed token claims, UTC stay-date validation, checkout-exclusive nights, add-on pricing, booking overlap rules, dining time slots, and event capacity.

## Security and production notes

Guest accounts use 12-hour signed tokens stored in the browser session. A guest signs in with their name and room number (101 to 399); the API creates the guest account automatically on first use, so there is no public registration form or guest password. Administrators are provisioned from `server/config/authDefaults.js` or server environment overrides. Admin authorization is enforced by the API, not by client navigation. The hardcoded fallback credentials are visible to anyone with source access, so override `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` with environment variables and configure `CLIENT_ORIGINS` for any public or real deployment. Nightly room inventory uses PostgreSQL unique room-night locks and row locks during booking writes; local/container startup rebuilds locks from active bookings. Booking overlap checks and nightly locks are transactionally enforced to prevent double booking.

This is not a payment system and does not yet include password reset, email verification, or online payment processing. Add those workflows and complete a security review before using real customer data or accepting payments. Offline browser data is a convenience preview and does not support authenticated reservations or server synchronization.
