# Transport Pass and Tracking System

A full-stack college transport platform for digital passes, route administration, trip operations, QR boarding and live vehicle tracking.

## Features

- Passenger signup, profile, route selection and pass applications
- Manual payment review with optional private proof uploads
- Opaque QR passes with server-side validation and duplicate-scan protection
- Driver approval, assigned trips, boarding roster and browser GPS sharing
- Route, stop, vehicle, account and trip administration
- Authorized live tracking through HTTP and STOMP WebSockets
- In-app notifications, audit history, date-filtered reports and CSV export

## Stack

- React 19, Vite 7 and Tailwind CSS 4
- Java 21 and Spring Boot 3.5
- Spring Security OAuth2 resource server and Supabase Auth
- PostgreSQL with versioned SQL migrations
- Leaflet with OpenStreetMap tiles
- STOMP WebSockets, QR generation and browser QR scanning
- Playwright, JUnit, MockMvc and PostgreSQL integration tests

## Architecture

```text
React browser
  |-- Supabase Auth
  |-- Spring Boot REST API
  |     |-- PostgreSQL
  |     |-- Supabase Storage
  |     `-- STOMP location updates
  `-- OpenStreetMap tiles
```

Supabase authenticates users. The API validates each JWT and loads the enabled application profile from PostgreSQL before applying role and ownership rules. Business tables live in a private `transport` schema and are accessed through a dedicated runtime database role.

## Prerequisites

- Node.js 22.12 or newer
- JDK 21 or a compatible newer JDK
- Maven 3.9 or newer
- PostgreSQL 15 or newer, or a Supabase project

## Configuration

Copy the frontend example and set only browser-safe values locally.

```powershell
Copy-Item frontend/.env.example frontend/.env.local
```

Frontend variables:

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser publishable key |
| `VITE_API_URL` | API origin. Leave blank for the Vite development proxy |

Backend variables:

| Variable | Purpose |
| --- | --- |
| `DB_URL` | PostgreSQL JDBC URL |
| `DB_USERNAME` | Dedicated runtime database user |
| `DB_PASSWORD` | Runtime database password |
| `SUPABASE_ISSUER` | Supabase Auth issuer ending in `/auth/v1` |
| `SUPABASE_JWKS_URI` | Optional explicit JWKS endpoint |
| `APP_ALLOWED_ORIGINS` | Comma-separated frontend origins |
| `SUPABASE_STORAGE_URL` | Optional Storage API URL ending in `/storage/v1` |
| `SUPABASE_STORAGE_KEY` | Backend-only Storage secret |
| `APP_API_DOCS_ENABLED` | Set to `true` to expose Swagger UI |

Environment files are ignored by Git. Commit only the provided examples. The backend does not load arbitrary
`.env` files itself. On Windows, `scripts/start-backend.ps1` explicitly loads the non-secret values from
`.env.local` (or `.env.example` when the local file is absent), securely prompts for the database password and
Storage secret, and passes them only to the Maven child process.

## Database setup

Apply migrations in order using a database owner:

1. `database/migrations/001_profiles.sql`
2. `database/migrations/002_operations.sql`
3. Create the `transport_runtime` login with a private generated password.
4. `database/migrations/003_runtime_grants.sql`

For Supabase, enable email and password authentication, add the frontend origin to Auth redirect URLs and use an asymmetric signing key. The first administrator must be assigned by a trusted database operator.

```sql
update public.profiles
set role = 'ADMIN'
where id = 'VERIFIED_AUTH_USER_UUID';
```

Optional fictional data is available in `database/seed/demo.sql`. Private uploads use a bucket named `transport-documents` with a 5 MB limit and PDF, JPEG and PNG content types.

## Run locally

Install and start the frontend:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Start the API in another PowerShell terminal. The launcher prompts for both backend secrets without echoing or
storing them:

```powershell
powershell -NoProfile -File scripts/start-backend.ps1
```

To run read-only checks against the hosted database, Auth JWKS and private Storage bucket before starting:

```powershell
powershell -NoProfile -File scripts/start-backend.ps1 -VerifyHosted
```

Use `-VerificationOnly` to run those checks and exit. The public health endpoint is a liveness check; it is not
proof of database connectivity. The hosted verification opens a real JDBC connection and checks the effective
runtime-role privileges.

The frontend is available at `http://localhost:5173`. The API health endpoint is `http://localhost:8080/api/health`.

## Tests

```powershell
npm --prefix frontend run build
npm --prefix frontend exec -- playwright install chromium
npm --prefix frontend test
mvn -f backend/pom.xml clean verify
```

On Windows with PostgreSQL installed, run the complete database workflow against a disposable local cluster:

```powershell
powershell -NoProfile -File scripts/test-postgres.ps1 `
  -PostgresBin 'C:/Program Files/PostgreSQL/18/bin'
```

The integration workflow covers authentication rules, driver approval, application review, payment-gated pass issuance, private attachments, scheduling conflicts, live tracking, WebSocket authorization and concurrent duplicate boarding.

## Docker

Set backend values in process environment variables or an untracked `.env` file, then run:

```powershell
docker compose up --build
```

The Compose service exposes the API on port `8080`. PostgreSQL and Supabase services remain external.

## API documentation

Set `APP_API_DOCS_ENABLED=true`, start the API and open `http://localhost:8080/swagger-ui.html`.

Important endpoints include:

- `GET /api/health`
- `GET/PATCH /api/v1/me`
- `GET /api/v1/routes`
- `POST/GET /api/v1/pass-applications`
- `GET /api/v1/passes/me`
- `POST/GET /api/v1/payments`
- `GET /api/v1/trips`
- `POST /api/v1/trips/{id}/boarding`
- `POST/GET /api/v1/trips/{id}/location`
- `/api/v1/admin/**` for administrative operations
- `/ws` for authenticated STOMP subscriptions

## Security

- JWT signature, issuer, audience, expiry and subject validation
- Database-backed roles and enabled-account checks
- Deny-by-default HTTP and WebSocket authorization
- Parameterized SQL and transaction-level concurrency controls
- SHA-256 QR token hashes with no embedded personal data
- Private file access through short-lived signed URLs
- Active-trip-only GPS ingestion and bounded location history
- Exact CORS origin configuration

Never commit database passwords, service keys, bearer tokens or populated environment files.

The default hosted example uses `sslmode=require`, which encrypts the JDBC connection. For certificate and
hostname verification, download the project CA certificate from Supabase Database Settings and change the JDBC
query to `sslmode=verify-full&sslrootcert=C:/path/to/prod-ca-2021.crt`.
