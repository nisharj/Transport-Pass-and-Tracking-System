# Loop – Project Status & Progress Tracker

Last Updated: 2026-12-25  
Baseline Commit: `9cc4c8b` (`main`)  
Reference Guide: `Loop_Team_Build_Guide_v2.pdf`

Legend:
- `[ ]` Pending
- `[~]` In Progress
- `[x]` Completed and Verified
- `[!]` Blocked

---

## Environment & Baseline Snapshot

- **Node.js:** `v20.19.6` *(Guide p. 2 recommends Node `22.13.x` or later; current environment runs `v20.19.6` cleanly for Expo 57 lint/tsc/export, upgrade recommended before production/CI)*
- **npm:** `11.6.4`
- **Java / Maven:** Temurin OpenJDK `25.0.5.1` (`--release 21` target, Spring Boot `3.5.7`), Apache Maven `3.9.11` with Maven Wrapper (`backend/mvnw.cmd`)
- **PostgreSQL / Docker:** Local PostgreSQL `18.6` Windows service (`postgresql-x64-18`) running on `localhost:5432` (credentials configured in `backend/.env`); `EmbeddedPostgres` (`2.1.0`) executes automated backend PostgreSQL tests; Docker CLI `28.4.0` installed (Docker Desktop daemon stopped locally during Phase 2 run)
- **Current `npm run lint`:** `0` (`0` errors, `0` warnings)
- **Current `npx tsc --noEmit`:** `0`
- **Current Web Export:** `0` (`25` static routes including `/choose`, `/sign-in`, `/agency`, `/admin`, `/profile`)
- **Current Backend `.\mvnw.cmd test`:** `0` (`13` tests run against Embedded PostgreSQL, `0` failures, `0` errors; `1` Docker-only Testcontainers test skipped cleanly while Docker Desktop daemon is stopped)

---

## Phase 0 – Project Audit and Stabilization

| Task ID | Phase | Description | Dependencies | Files Modified / Created | Status |
|---|---|---|---|---|---|
| **P0-01** | Phase 0 | Run baseline environment, git, dependency, lint, TypeScript, and web export audit | None | `docs/PROJECT_STATUS.md` | `[x]` Completed and Verified |
| **P0-02** | Phase 0 | Remove unverified `AppState` foreground auto-confirmation of UPI payments | P0-01 | `app/bookings.tsx`, `app/intercity/checkout.tsx` | `[x]` Completed and Verified |
| **P0-03** | Phase 0 | Disable unverified external UPI deep-link launches during development while preserving demo wallet | P0-02 | `utils/feature-availability.ts`, `app/bookings.tsx`, `app/intercity/checkout.tsx`, `app/search.tsx`, `app/wallet.tsx` | `[x]` Completed and Verified |
| **P0-04** | Phase 0 | Replace hardcoded private LAN IP (`172.50.9.61:8080`) & personal UPI ID (`knanthinik2006@oksbi`) with `.env.example` env vars & request timeouts | P0-01 | `.env.example`, `utils/api.ts`, `utils/routes.ts`, `utils/walletStore.ts`, `app/home.tsx`, `app/wallet.tsx` | `[x]` Completed and Verified |
| **P0-05** | Phase 0 | Fix atomic wallet-to-booking commit/rollback (`bus/[id]`, `search`, `checkout`), prevent duplicate refunds, fix inert wallet/trip buttons & hydration mismatches | P0-04 | `utils/walletStore.ts`, `app/bus/[id].tsx`, `app/search.tsx`, `app/wallet.tsx`, `app/bookings.tsx`, `app/trips.tsx`, `components/transit.tsx`, `app/login.tsx` | `[x]` Completed and Verified |
| **P0-06** | Phase 0 | Fix GPS-denied `isWithinCity` check, route deduplication on home focus, ticket reload loading state, and unused ESLint warning | P0-01 | `utils/places.ts`, `app/home.tsx`, `app/intercity/ticket/[pnr].tsx`, `app/bus/live.tsx`, `app/digital-twin.tsx`, `app/otp.tsx`, `components/ui/icon-symbol.tsx` | `[x]` Completed and Verified |

### Phase 0 Acceptance Criteria & Verification
- **Acceptance Criteria:** Returning from background cannot confirm bookings; external UPI triggers are disabled in demo mode; no hardcoded LAN IP or personal UPI ID remains in source or UI; demo wallet `₹239 → ₹140 → ₹99 → +₹126 → ₹225` persists across restarts with no double refund; city bus wallet deduction creates a booking or rolls back; lint and TypeScript pass with zero errors.
- **Test Results:**
  - `npm run lint`: Passed (`0` errors, `0` warnings)
  - `npx tsc --noEmit`: Passed (`0` errors)
  - `node --test tests/phase0-phase1.test.mjs`: `5/5` Phase 0 unit tests passed (API config/timeout, feature flags, denied-GPS city check, legacy UPI scrub + Coimbatore→Ooty fixture across restarts + no double refund, atomic rollback on failure)
  - `node tests/verify-web-phase1.cjs`: Verified `/bookings` UPI disabled modal, `/wallet` shows `₹239` & `demo-merchant@loop.test` without personal UPI, zero runtime exceptions
- **Known Limitations / Remaining Work:**
  - Android device/emulator native `AppState` & UPI intent behavior was verified by code inspection and web E2E; physical Android/iOS runtime verification remains for manual testing.
  - Wallet top-up in `app/wallet.tsx` uses a clearly labelled controlled demo credit until Phase 5 backend payment verification is implemented.

---

## Phase 1 – Homepage and Navigation

| Task ID | Phase | Description | Dependencies | Files Modified / Created | Status |
|---|---|---|---|---|---|
| **P1-01** | Phase 1 | Create `/choose` homepage (`app/choose.tsx`) with Local Buses & Routes (`/home`) and Bus Booking (`/intercity`), side-by-side on desktop/tablet and stacked on mobile, plus keyboard activation | P0-01 | `app/choose.tsx` | `[x]` Completed and Verified |
| **P1-02** | Phase 1 | Update splash screen (`app/index.tsx`), guest flow (`app/login.tsx`), and phone OTP flow (`app/otp.tsx`) with persisted `utils/session.ts` to land on `/choose` while respecting deep links | P1-01 | `app/index.tsx`, `app/login.tsx`, `app/otp.tsx`, `utils/session.ts` | `[x]` Completed and Verified |
| **P1-03** | Phase 1 | Keep `app/home.tsx` and `app/search.tsx` focused on city travel; remove SETC intercity result cards and intercity shortcuts; show Outside City Limit notice with navigation to `/choose` | P1-01, P0-06 | `app/home.tsx`, `app/search.tsx` | `[x]` Completed and Verified |
| **P1-04** | Phase 1 | Update `app/_layout.tsx`, `components/desktop-transit.web.tsx`, and `desktop-transit.css` to hide journey nav on `/choose`, return Loop brand to `/choose`, and audit hardcoded `/home` links | P1-01 | `app/_layout.tsx`, `components/desktop-transit.web.tsx`, `components/desktop-transit.css`, `app/intercity/index.tsx`, `app/intercity/ticket/[pnr].tsx`, `app/trip-planner.tsx`, `app/trips.tsx`, `app/bookings.tsx`, `app/wallet.tsx` | `[x]` Completed and Verified |
| **P1-05** | Phase 1 | Add English & Tamil strings in `utils/i18n.tsx`; ensure no clipped Tamil labels, persisted language across reload, and coming-soon dialogs for Hindi/Telugu/Google/Facebook | P1-01, P1-04 | `utils/i18n.tsx`, `app/choose.tsx`, `components/desktop-transit.web.tsx`, `components/desktop-transit.css` | `[x]` Completed and Verified |

### Phase 1 Acceptance Criteria & Verification
- **Acceptance Criteria:** Splash opens `/choose` unless on a deep link; guest and phone flows open `/choose`; `/choose` stacks on mobile and renders side-by-side on tablet/desktop; `DesktopNav` hides journey links on `/choose` and `∞ Loop` brand returns to `/choose`; `/home` excludes intercity results/shortcuts and explains outside-city limits even when GPS is denied; EN/TA switches work without clipping and persist across restarts; unsupported languages/auth show coming-soon modals; touch, keyboard (`Enter`/`Space`), and browser Back navigation work; passenger screens expose no fleet/admin actions.
- **Test Results:**
  - `npm run lint`: Passed (`0` errors, `0` warnings)
  - `npx tsc --noEmit`: Passed (`0` errors)
  - `node --test tests/phase0-phase1.test.mjs`: `2/2` Phase 1 unit tests passed (`7/7` total across Phase 0 & Phase 1)
  - `npx expo export --platform web --output-dir .expo/desktop-preview`: Passed (`21` static routes)
  - `node tests/verify-web-phase1.cjs`: Passed in headless Edge at `1440x900` (desktop), `900x900` (tablet), and `390x844` (mobile) with `0` runtime/hydration errors; verified splash→`/choose`, hidden journey nav on `/choose`, side-by-side & stacked layouts, keyboard `Enter` navigation, outside-city detection for Chennai, brand & browser Back navigation, Tamil language toggle + reload persistence + zero overflow (`barHeight: 68px` on desktop), Hindi upcoming modal, deep link `/intercity/ticket/LP888999` reload, and guest redirect from `/login`.
- **Known Limitations / Remaining Work:**
  - Phone OTP remains a Phase 1 UI demonstration (`app/phone.tsx` / `app/otp.tsx`) until Phase 2 backend authentication is built.
  - Native Android/iOS physical device/emulator manual verification pending user testing before proceeding to Phase 2.

---

## Phase 2 – Backend and Authentication

| Task ID | Phase | Description | Dependencies | Files Modified / Created | Status |
|---|---|---|---|---|---|
| **P2-01** | Phase 2 | Scaffold standalone `backend/` Spring Boot 3.5.7 (Java 21 target) modular monolith with Maven Wrapper (`mvnw`, `mvnw.cmd`), Compose, env template, and PowerShell startup script | Phase 1 | `backend/pom.xml`, `backend/mvnw*`, `backend/.mvn/**`, `backend/docker-compose.yml`, `backend/.env.example`, `backend/start-dev.ps1`, `backend/src/main/resources/application*.yml`, `backend/**/LoopBackendApplication.java` | `[x]` Completed and Verified |
| **P2-02** | Phase 2 | Author versioned Flyway PostgreSQL migrations `V1`, `V2`, `V3` and map all 23 relational entities with `hibernate.ddl-auto=validate` | P2-01 | `backend/src/main/resources/db/migration/V1..V3*.sql`, JPA entities in `user/`, `auth/`, `agency/`, `driver/`, `vehicle/`, `route/`, `trip/`, `booking/`, `payment/`, `notification/` | `[x]` Completed and Verified |
| **P2-03** | Phase 2 | Implement JWT access tokens, SHA-256 rotating refresh tokens with reuse-family revocation, web `HttpOnly` cookie + `XSRF-TOKEN` double-submit CSRF protection, rate limiter, BCrypt(12), and `DevAdminBootstrapRunner` (`dev` only) | P2-02 | `security/**`, `config/**`, `common/**`, `auth/AuthService.java`, `auth/AuthRateLimiter.java` | `[x]` Completed and Verified |
| **P2-04** | Phase 2 | Implement replaceable `OtpProvider` with isolated `@Profile("dev") DevOtpProvider` (expiry, cooldown, single-use, attempt cap) and fail-safe `@Profile("!dev") ProdSmsOtpProvider` | P2-03 | `auth/OtpProvider.java`, `auth/DevOtpProvider.java`, `auth/ProdSmsOtpProvider.java` | `[x]` Completed and Verified |
| **P2-05** | Phase 2 | Implement REST & Swagger/OpenAPI endpoints (`/api/v1/auth/**`, `/api/v1/users/me`, `/api/v1/agencies/register`, `/api/v1/agencies/me`, `/api/v1/agencies/{agencyId}`, `/api/v1/admin/overview`, `/actuator/health`) with RBAC & `OwnershipGuard` | P2-04 | `auth/AuthController.java`, `user/UserController.java`, `user/AdminController.java`, `agency/AgencyController.java`, `agency/AgencyService.java`, `user/UserService.java` | `[x]` Completed and Verified |
| **P2-06** | Phase 2 | Integrate Expo frontend auth, `expo-secure-store` (native mobile) + memory/cookie/CSRF transport (web), EN/TA localization, role-scoped `/agency`, `/admin`, `/profile`, `/sign-in`, and live OTP screens while preserving guest & demo wallet isolation | P2-05 | `utils/api.ts`, `utils/session.ts`, `utils/i18n.tsx`, `app/phone.tsx`, `app/otp.tsx`, `app/login.tsx`, `app/sign-in.tsx`, `app/agency.tsx`, `app/admin.tsx`, `app/profile.tsx`, `app/choose.tsx`, `app/home.tsx`, `app/index.tsx`, `app/_layout.tsx`, `components/desktop-transit.web.tsx`, `.env.example`, `.gitignore` | `[x]` Completed and Verified |

### Phase 2 Acceptance Criteria & Verification
- **Acceptance Criteria:** `backend/` builds and passes Hibernate `ddl-auto: validate` against real PostgreSQL with Flyway `V1`–`V3`; public passenger registration cannot assign `ADMIN`; duplicate registration returns `409`; OTP enforces expiry, single-use, resend cooldown, and max verification attempts (`prod` fails safely when SMS disabled); refresh token rotation invalidates families on reuse; web refresh/logout enforces `HttpOnly` cookie + `X-XSRF-TOKEN` CSRF protection; native stores refresh tokens solely in `expo-secure-store` (never plain `AsyncStorage`); agency ownership prevents cross-tenant reads; passenger UI hides agency/admin routes; Phase 0/1 regression checks stay green.
- **Test Results:**
  - `backend\.\mvnw.cmd test`: `12` tests run against Embedded PostgreSQL (`0` failures, `0` errors), covering Flyway `V1`–`V3`, Hibernate `validate`, registration/duplicate/login, OTP expiry/reuse/cooldown/attempts, refresh rotation/reuse/logout, web cookie + CSRF, RBAC & agency isolation, rate limiting, prod SMS safe failure, `/actuator/health`, `/v3/api-docs`. `PostgresTestcontainersTest` (`1` test) skipped cleanly because Docker Desktop daemon is stopped locally.
  - `npm run lint`: Passed (`0` errors, `0` warnings)
  - `npx tsc --noEmit`: Passed (`0` errors)
  - `node --test tests/phase0-phase1.test.mjs tests/phase2-auth.test.mjs`: `9/9` passed (`7` Phase 0–1 regression tests + `2` Phase 2 token storage/CSRF/auto-refresh tests)
  - `npx expo export --platform web --output-dir .expo/desktop-preview`: Passed (`25` static routes)
  - `node tests/verify-web-phase1.cjs` & `node tests/verify-web-phase2.cjs`: Passed in headless Edge with `0` runtime/hydration errors
- **Known Limitations / Remaining Work:**
  - Docker-backed `PostgresTestcontainersTest` awaits Docker Desktop running; live `spring-boot:run` against local `postgresql-x64-18` requires configuring `backend/.env` DB credentials once before starting the backend for manual runtime testing.
  - External SMS OTP gateway credentials are pending; `dev` uses `DevOtpProvider` and `prod` fails closed (`503`).
  - Phase 3 agency fleet/route management and admin approval mutations are intentionally deferred until manual verification of Phase 2.

---

## Phase 3 – Agency and Admin Dashboards

| Task ID | Phase | Description | Dependencies | Files Modified / Created | Status |
|---|---|---|---|---|---|
| **P3-01** | Phase 3 | Add Flyway `V4` migration (`review_notes`, `admin_audit_logs`), `AdminAuditLog` entity, and Phase 3 repositories | Phase 2 | `backend/src/main/resources/db/migration/V4__phase3_operations_and_audit.sql`, `agency/AdminAuditLog*.java`, `vehicle/*Repository.java`, `route/*Repository.java`, `driver/DriverRepository.java`, `trip/Trip*Repository.java`, `booking/BookingRepository.java` | `[x]` Completed and Verified |
| **P3-02** | Phase 3 | Implement agency operations service & REST endpoints (`/api/v1/agency/**`) for profile resubmission, vehicles/seat maps, agency-managed drivers, routes/stops, trips, bookings, and stats with strict cross-tenant ownership checks | P3-01 | `agency/AgencyOperationsController.java`, `agency/AgencyOperationsService.java`, `agency/dto/**`, `vehicle/VehicleAmenitiesCodec.java` | `[x]` Completed and Verified |
| **P3-03** | Phase 3 | Implement admin moderation service & REST endpoints (`/api/v1/admin/**`) for approve/reject/request-corrections, suspend/reactivate, self-approval blocks, platform listings, and immutable audit logs | P3-01 | `admin/AdminOperationsController.java`, `admin/AdminOperationsService.java`, `admin/dto/**`, `agency/ApprovalPresenter.java` | `[x]` Completed and Verified |
| **P3-04** | Phase 3 | Implement approved-only public trip search (`GET /api/v1/trips/search`, `GET /api/v1/trips/{tripId}`) excluding unapproved/suspended entities and private driver/fleet documents | P3-02, P3-03 | `trip/PublicTripController.java`, `trip/PublicTripService.java`, `trip/dto/PublicTripResponse.java`, `security/SecurityConfig.java` | `[x]` Completed and Verified |
| **P3-05** | Phase 3 | Build Agency and Admin portals (`app/agency.tsx`, `app/admin.tsx`), live intercity search integration (`utils/intercity.ts`), explicit Retry/empty/demo-mode handling in `app/intercity/results.tsx`, and EN/TA translations | P3-02, P3-03, P3-04 | `utils/operationsApi.ts`, `components/portals/StatusBadge.tsx`, `app/agency.tsx`, `app/admin.tsx`, `utils/intercity.ts`, `types/intercity.ts`, `app/intercity/results.tsx`, `app/intercity/seats/[busId].tsx`, `utils/i18n.tsx` | `[x]` Completed and Verified |
| **P3-06** | Phase 3 | Add Phase 3 backend integration tests, Node search/i18n unit tests, and headless Edge offline/retry/demo-mode checks | P3-04, P3-05 | `backend/src/test/java/com/loop/backend/Phase3OperationsAndApprovalIntegrationTest.java`, `PostgresMigrationsAndSchemaTest.java`, `tests/phase3-operations.test.mjs`, `tests/verify-web-phase3.cjs` | `[x]` Completed and Verified |

### Phase 3 Acceptance Criteria & Verification
- **Acceptance Criteria:** Agencies submit vehicles (type, capacity, layout, amenities, docs), agency-managed drivers (no login accounts), and ordered routes/stops as `PENDING`; cross-agency ID access returns `403`; self-approval is blocked (`403`); unapproved agency/vehicle/route cannot publish a trip; admin approve/reject/request-corrections/suspend/reactivate persist reviewer, timestamp, reason, and audit log; agency can edit and resubmit corrected items; public search returns only approved, non-suspended trips without leaking driver PII or fleet documents; empty backend results render `No buses found`, network failures show `Retry`, and sample buses render only when explicitly triggered in Demo Mode.
- **Test Results:**
  - `backend\.\mvnw.cmd test`: `13` tests run against Embedded PostgreSQL (`0` failures, `0` errors), including `Phase3OperationsAndApprovalIntegrationTest` and Flyway `V1`–`V4` validation (`PostgresTestcontainersTest` skipped while Docker daemon is stopped).
  - `npm run lint` & `npx tsc --noEmit`: Passed (`0` errors, `0` warnings).
  - `node --test tests/phase0-phase1.test.mjs tests/phase2-auth.test.mjs tests/phase3-operations.test.mjs`: `11/11` passed.
  - `npx expo export --platform web --output-dir .expo/desktop-preview` & `node tests/verify-web-phase1.cjs`, `verify-web-phase2.cjs`, `verify-web-phase3.cjs`: All passed with `0` runtime exceptions.
- **Known Limitations / Remaining Work:**
  - Seat locking/group holds beyond 6 seats and checkout/wallet server verification remain in Phases 4–5.

---

## Upcoming Phases (Pending)

| Task ID | Phase | Description | Dependencies | Status |
|---|---|---|---|---|
| **P4-01..P4-05** | Phase 4 | Remove 6-seat cap, preserve per-seat passenger details, configurable female-adjacent seat policy, transactional `TripSeat`/`SeatHold` locking & expiry | Phase 3 approved | `[ ]` Pending |
| **P5-01..P5-05** | Phase 5 | Server fare calc, idempotent checkout & test payment gateway verification, ledger & refund integrity, Coimbatore→Ooty E2E server verification | P4 | `[ ]` Pending |
| **P6-01..P6-05** | Phase 6 | Dev-only operational trip simulation, controllable clock, 5-min overdue delay detection, STOMP WebSocket + persistent EN/TA deduplicated alerts | P5 | `[ ]` Pending |
| **P7-01..P7-05** | Phase 7 | Real vehicle/agency GPS ingestion, stale detection, full automated/concurrency/E2E acceptance run, staging migration & release checklist | P6 | `[ ]` Pending |
