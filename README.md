# Royal Thalassa Monastir

A responsive resort discovery and booking experience for Royal Thalassa Monastir in Tunisia. Guests can browse rooms, reserve stays and dining, register for experiences, submit reviews and service requests, and manage reservations from the guest portal. Hotel staff can manage room pricing and availability, bookings, dining reservations, guest-care tickets, and resort events.

## Run with Docker

1. Copy `.env.example` to `.env`.
2. Replace placeholder `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` values with unique values.
3. From the project root, run `docker compose up --build`.
4. Open `http://localhost`. The API status page is available at `http://localhost/api/status`.

Nginx proxies `/api` requests to the backend on the private Docker network. The backend uses SQLite through `@libsql/client`, with no separate database server to run. Database records persist in the `sqlite_data` volume at `/app/data/royal-thalassa.db`; the startup seed only initializes an empty database. Do not commit `.env` or use example credentials in a real deployment.

The first seed run provisions an administrator only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are configured. Changing environment values later does not reset an existing admin password.

## Deploy to Vercel (multi-service)

The root `vercel.json` defines two services: `app` (Vite at `/`) and `server` (Express, publicly routed under `/api/*`). The API receives the original `/api/...` path, which matches its Express mounts. The browser uses the same-origin `/api` base; no frontend build-time API hostname is needed. The API is a Vercel Function and initializes SQLite lazily per warm instance.

Vercel Functions do not provide persistent local disk storage, so point the API at a hosted Turso (LibSQL) database. Create a free Turso database and configure these environment variables in Vercel Project Settings for every environment you deploy:

- `TURSO_DATABASE_URL`: the database URL from Turso (for example `libsql://your-database.turso.io`).
- `TURSO_AUTH_TOKEN`: a Turso database auth token.
- `JWT_SECRET`: a private random secret of at least 32 characters.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: set only for first-time administrator provisioning; use a unique password.
- `ADMIN_NAME`: optional administrator display name.

Provision sample records and the initial administrator once by running `npm run seed` from `server` with the same `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and administrator environment values. Do not use `--force` on a database with real data. Without `TURSO_DATABASE_URL`, a Vercel deployment falls back to ephemeral `/tmp` storage so the API still boots, but data will not persist across cold starts or instances. The API cache is in-memory per instance; Redis is not required. Vercel instances do not rebuild nightly locks on each cold start; overlapping dates are still checked against existing bookings and new writes use unique night locks. Docker Compose remains the separate option for running a local SQLite file.

For local Vercel-style routing, install the Vercel CLI and run `vercel dev` from the repository root. Add no binding variable manually: the frontend is a static Vite build and calls `/api` through the public same-domain rewrite, rather than making a server-side call to another service. The Vercel services model does not need an internal service binding for this browser-to-API path.

## Run locally

Requirements: Node.js 20+. No separate database server is needed.

1. Copy `server/.env.example` to `server/.env`; set a unique `JWT_SECRET`. Add `ADMIN_EMAIL` and `ADMIN_PASSWORD` if you need an admin account. Never commit this file.
2. In `server`, run `npm install`, then `npm run seed` once to initialize sample records and provision the configured administrator. Start the API with `npm start`.
3. In the project root, run `npm install` and `npm run dev`.
4. Open the Vite URL printed in the terminal. Vite proxies `/api` to `http://localhost:5000`.

The server reads `SQLITE_PATH`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `PORT`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CLIENT_ORIGINS`. By default it creates a local SQLite file at `server/data/royal-thalassa.db`. When `TURSO_DATABASE_URL` is set, the API and seed script connect to that hosted Turso database instead. The API cache is in-memory and requires no Redis service.

To intentionally replace sample collections, run `npm run seed -- --force` from `server`. **This deletes existing sample data and reservations.**

## Quality checks

From the project root, run `npm run build`, `npm run lint`, and `npm test`. The automated tests cover authentication input and middleware, signed token claims, UTC stay-date validation, checkout-exclusive nights, add-on pricing, booking overlap rules, dining time slots, and event capacity.

## Security and production notes

Guest accounts use 12-hour signed tokens stored in the browser session. A guest signs in with their name and room number (101 to 399); the API creates the guest account automatically on first use, so there is no public registration form or guest password. Administrators are provisioned from server environment variables. Admin authorization is enforced by the API, not by client navigation. Use a strong private signing secret and configure `CLIENT_ORIGINS` for cross-origin deployments. Nightly room inventory uses unique SQLite room-night locks; local/container startup rebuilds these from active bookings and removes abandoned locks.

This is not a payment system and does not yet include password reset, email verification, or online payment processing. Add those workflows and complete a security review before using real customer data or accepting payments. Offline browser data is a convenience preview and does not support authenticated reservations or server synchronization.
