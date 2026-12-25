# Changelog

All notable changes to **Loop – Transport Pass and Tracking System** are documented in this file.

## [Phase 3] – 2026-12-25

### Added
- Flyway migration `V4__phase3_operations_and_audit.sql` adding `review_notes` to `vehicles` and `routes` plus the immutable `admin_audit_logs` table (`AdminAuditLog`, `AdminAuditLogRepository`).
- Agency Operations REST API (`/api/v1/agency/**` in `AgencyOperationsController` / `AgencyOperationsService`) for profile updates & resubmission, vehicle/seat-layout CRUD, agency-managed drivers (no login accounts), ordered routes/stops, trip publishing (blocked unless agency, route, and vehicle are approved and driver is active), bookings, and stats with strict `403` cross-agency ownership isolation.
- Admin Moderation REST API (`/api/v1/admin/**` in `AdminOperationsController` / `AdminOperationsService`) for listing and reviewing approval requests (`approve`, `reject`, `request-corrections`), suspending/reactivating agencies/vehicles/routes, blocking self-approvals, browsing platform entities, and viewing immutable `admin_audit_logs`.
- Public Approved Trip Search API (`GET /api/v1/trips/search`, `GET /api/v1/trips/{tripId}` in `PublicTripController` / `PublicTripService`) returning only approved, non-suspended trips while keeping driver PII and fleet documents private.
- Frontend Phase 3 modules & UI: `utils/operationsApi.ts`, `components/portals/StatusBadge.tsx`, full multi-tab `app/agency.tsx` workspace and `app/admin.tsx` moderation console, `utils/intercity.ts` live trip mapping, explicit `No buses found` vs `Retry` vs explicitly labelled `Load Sample Buses (Demo Mode)` in `app/intercity/results.tsx`, Tamil translations in `utils/i18n.tsx`, `Phase3OperationsAndApprovalIntegrationTest`, `tests/phase3-operations.test.mjs`, and `tests/verify-web-phase3.cjs`.

## [Phase 2] – 2026-12-24

### Added
- Standalone `backend/` Spring Boot `3.5.7` (Java 21 release target) modular monolith organized into `auth`, `user`, `agency`, `vehicle`, `driver`, `route`, `trip`, `booking`, `payment`, `notification`, `security`, `config`, and `common` packages with Maven Wrapper (`mvnw`, `mvnw.cmd`), `docker-compose.yml`, `.env.example`, and `start-dev.ps1`.
- Flyway PostgreSQL migrations `V1__init_auth_and_users.sql`, `V2__init_agency_and_fleet_schema.sql`, and `V3__init_trips_booking_and_ledger_schema.sql` plus full JPA entity mappings across all 23 tables verified under `hibernate.ddl-auto=validate`.
- Authentication & RBAC APIs (`POST /api/v1/auth/register`, `/login`, `/otp/request`, `/otp/verify`, `/refresh`, `/logout`, `GET/PATCH /api/v1/users/me`, `POST /api/v1/agencies/register`, `GET /api/v1/agencies/me`, `GET /api/v1/agencies/{agencyId}`, `GET /api/v1/admin/overview`, `GET /actuator/health`) with OpenAPI/Swagger UI (`dev` only).
- Isolated `DevOtpProvider` (`@Profile("dev")`) and fail-safe `ProdSmsOtpProvider` (`@Profile("!dev")`), sliding-window `AuthRateLimiter`, `@Profile("dev") DevAdminBootstrapRunner`, and `OwnershipGuard` for cross-agency isolation.
- Expo frontend routes & packages: `expo-secure-store` (`~57.0.4`), `app/sign-in.tsx`, `app/agency.tsx`, `app/admin.tsx`, and `app/profile.tsx`, plus `tests/phase2-auth.test.mjs` and `tests/verify-web-phase2.cjs`.
- Backend PostgreSQL test suite (`AbstractPostgresIntegrationTest`, `PostgresMigrationsAndSchemaTest`, `AuthAndSecurityIntegrationTest`, `PhoneAndSecurityUnitTest`, `ProdOtpFailureModeTest`, Docker-guarded `PostgresTestcontainersTest`).

### Changed
- `utils/api.ts` and `utils/session.ts`: Connected frontend to backend auth APIs with in-memory JWT access tokens, `expo-secure-store` refresh storage on native, `HttpOnly` cookie + `XSRF-TOKEN`/`X-XSRF-TOKEN` double-submit CSRF protection on web, automatic 401 silent refresh retry, and resilient offline guest fallback.
- `app/phone.tsx`, `app/otp.tsx`, `app/login.tsx`, `app/choose.tsx`, `app/home.tsx`, `app/index.tsx`, `app/_layout.tsx`, `components/desktop-transit.web.tsx`, and `utils/i18n.tsx`: Wired real OTP request/verify, role-based navigation, profile management, real logout revocation, EN/TA portal localization, and strict passenger UI separation.
- `.env.example` & `.gitignore`: Added Web / Android Emulator (`10.0.2.2:8080`) / physical device API guidance and ignored `backend/.env` and `backend/target/`.

## [Phase 0 & Phase 1] – 2026-12-24

### Added
- `app/choose.tsx`: Shared Loop homepage chooser separating **Local Buses & Routes** (`/home`) and **Bus Booking** (`/intercity`) with responsive stacked/side-by-side layout, quick access tiles, EN/TA language bar, upcoming Hindi/Telugu modal, and keyboard (`Enter`/`Space`) web support.
- `utils/session.ts`: Client demo session persistence (`loop.demo.session`) preserving guest vs demo phone sign-in across navigation and reload.
- `.env.example`: Environment variable template for `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_API_TIMEOUT_MS`, `EXPO_PUBLIC_DEMO_MODE`, `EXPO_PUBLIC_ENABLE_UNVERIFIED_UPI`, and `EXPO_PUBLIC_DEMO_UPI_ID`.
- `docs/`: Added `PROJECT_STATUS.md`, `IMPLEMENTATION_PLAN.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `TESTING_GUIDE.md`, `SECURITY.md`, `SIMULATION_GUIDE.md`, and `CHANGELOG.md`.
- `tests/phase0-phase1.test.mjs` and `tests/verify-web-phase1.cjs`: Automated Node unit tests and headless Edge browser E2E verification scripts.

### Changed
- `app/index.tsx`, `app/login.tsx`, `app/otp.tsx`: Updated splash, guest entry, and OTP completion redirects to open `/choose` while preserving deep links.
- `app/_layout.tsx`, `components/desktop-transit.web.tsx`, `components/desktop-transit.css`: Hid journey navigation links on `/choose`, linked the `∞ Loop` brand to `/choose`, removed `Intercity Buses` from local `DesktopDashboard` travel tools, adjusted desktop nav/SVG spacing for Tamil labels, and added a `Loop Home` breadcrumb.
- `app/home.tsx` & `app/search.tsx`: Focused local dashboard strictly on city travel; removed SETC intercity result cards and intercity booking shortcuts; replaced with a clear Outside City Limit explanation banner linking back to `/choose`; added offline intercity city suggestions so outstation destinations are explained even when GPS is denied.
- `app/intercity/index.tsx`, `app/intercity/ticket/[pnr].tsx`, `app/trips.tsx`, `app/trip-planner.tsx`, `app/bus/[id].tsx`, `app/bus/live.tsx`: Audited and updated hardcoded `/home` links and added safe `router.canGoBack()` fallbacks + hydration loading state on ticket deep links.
- `utils/api.ts`, `utils/routes.ts`, `utils/places.ts`, `utils/feature-availability.ts`, `utils/walletStore.ts`: Replaced legacy LAN IP and personal UPI ID with environment-configured defaults, added fetch timeouts, fixed `isWithinCity` fallback when GPS is denied (`0, 0`), added atomic `payBookingFromWallet` with rollback, prevented duplicate refunds in `cancelBooking`, and added `resetDemoFixture()`.
- `components/transit.tsx`: Added `useHydrated()` gating in `useTransitLayout()` and `useDesktopWeb()` to eliminate React web SSR hydration mismatches.
- `utils/i18n.tsx`: Added Tamil translations for chooser, navigation, outside-city guidance, and demo wallet notices.

### Security & Stability Fixes
- Removed `AppState` foreground listeners in `app/bookings.tsx` and `app/intercity/checkout.tsx` that previously confirmed tickets as paid upon returning from an external UPI app without payment verification.
- Disabled unverified external UPI deep-link payment triggers by default (`EXPO_PUBLIC_ENABLE_UNVERIFIED_UPI=false`) across `app/bookings.tsx`, `app/intercity/checkout.tsx`, `app/search.tsx`, and `app/wallet.tsx`.
- Fixed `app/bus/[id].tsx` wallet payment so deducting ₹10 always persists a matching `PaidBooking` record or rolls back on failure.
- Fixed unused `SymbolViewProps` ESLint warning in `components/ui/icon-symbol.tsx` and React Compiler purity/effect lint rules in `app/bus/[id].tsx`, `app/intercity/checkout.tsx`, and `app/digital-twin.tsx`.
