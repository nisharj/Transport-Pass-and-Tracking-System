# Loop – Implementation Plan (Phases 0–7)

Primary Requirements Source: `Loop_Team_Build_Guide_v2.pdf`

---

## Phase Overview

| Phase | Name | Goal | Status |
|---|---|---|---|
| **Phase 0** | Project Audit & Stabilization | Baseline audit, disable unverified UPI auto-confirmation, remove leaked personal UPI/LAN endpoints, fix critical wallet/store/location edge bugs | Completed |
| **Phase 1** | New Homepage & Navigation | Shared chooser `/choose`, separate Local Buses (`/home`) vs Bus Booking (`/intercity`), clean `DesktopNav` & Tamil/English localization | Completed |
| **Phase 2** | Backend & Authentication | Separate `backend/` Spring Boot + PostgreSQL module, Flyway migrations, JWT access/refresh auth, RBAC (`PASSENGER`, `AGENCY`, `ADMIN`), entities | Completed |
| **Phase 3** | Agency & Admin Dashboards | Agency fleet/driver/seat-layout/route/trip forms, Admin approval workflow (`Pending` → `Approved`/`Rejected`/`Correction Required`/`Suspended`), agency isolation, approved public search | Implemented & Automated Tests Passed |
| **Phase 4** | Advanced Seat Booking | Remove 6-seat cap, atomic group seat holds (`TripSeat`/`SeatHold`), concurrency locking, configurable female-adjacent seat policy | Pending |
| **Phase 5** | Payment, Wallet & Ticketing | Server-side fare calculation, payment order & verification, idempotency keys, PNR/QR verification, cancellation & refunds, Coimbatore→Ooty test | Pending |
| **Phase 6** | Bus Simulation & Notifications | Demo-only operational trip simulation, configurable clock & 5-minute overdue delay detection, WebSocket/STOMP + persistent EN/TA notifications | Pending |
| **Phase 7** | GPS, Testing & Release Readiness | Real vehicle/agency GPS ingestion, stale detection, full automated/E2E suite, staging migration & deployment checklist | Pending |

---

## Detailed Task Breakdown

### Phase 0 – Project Audit & Stabilization
- **P0-01**: Run baseline checks (`git status`, `git branch`, `git log -5 --oneline`, `node -v`, `npm -v`, `npm ci`, `npm run lint`, `npx tsc --noEmit`, web export & Edge responsive audit).
- **P0-02**: Remove unverified `AppState` UPI return auto-confirmation in `app/bookings.tsx` and `app/intercity/checkout.tsx`.
- **P0-03**: Disable unverified external UPI deep-link payment launches during development via `featureAvailability.payments.unverifiedUpi` (`EXPO_PUBLIC_ENABLE_UNVERIFIED_UPI=false`) across `app/bookings.tsx`, `app/intercity/checkout.tsx`, `app/search.tsx`, and `app/wallet.tsx`.
- **P0-04**: Replace hardcoded LAN IP `http://172.50.9.61:8080` and personal UPI `knanthinik2006@oksbi` with environment-driven configuration (`.env.example`, `utils/api.ts`, `utils/walletStore.ts`, `app/home.tsx`, `app/wallet.tsx`) and add request timeouts in `apiFetch`.
- **P0-05**: Fix atomic wallet-to-booking persistence in `utils/walletStore.ts`, `app/bus/[id].tsx`, and `app/search.tsx`, and prevent duplicate cancellation refund credits in `bookingStore.cancelBooking`.
- **P0-06**: Fix `isWithinCity` GPS-denied fallback (`utils/places.ts`), route deduplication (`app/home.tsx`), `hydrated` state on direct ticket deep link reload (`app/intercity/ticket/[pnr].tsx`), inert buttons (`wallet.tsx`, `bookings.tsx`, `trips.tsx`, `search.tsx`), and lint warning (`components/ui/icon-symbol.tsx`).

### Phase 1 – Homepage & Navigation
- **P1-01**: Create `app/choose.tsx` presenting **Local Buses & Routes** (`/home`) and **Bus Booking** (`/intercity`), stacked on mobile and side-by-side on tablet/desktop, plus quick access to Bookings, Wallet, Trips, Account, and EN/TA language switching (with Hindi/Telugu clearly marked as coming soon).
- **P1-02**: Update `app/index.tsx`, `app/login.tsx`, `app/otp.tsx`, and `utils/session.ts` to route post-splash, guest, and verified-demo phone users to `/choose` while preserving deep links and guest access.
- **P1-03**: Focus `app/home.tsx` strictly on city travel; remove SETC intercity result cards and intercity booking shortcuts from Quick Actions, Side Drawer, and `DesktopDashboard`; show a clear Outside City Limit explanation card with navigation back to `/choose`.
- **P1-04**: Update `app/_layout.tsx`, `components/desktop-transit.web.tsx`, and `components/desktop-transit.css` to hide journey navigation on `/choose`, point the `Loop` brand link to `/choose`, and audit all hardcoded `/home` links across screens.
- **P1-05**: Complete English and Tamil translations in `utils/i18n.tsx` for chooser, navigation, outside-city guidance, and demo payment notices; verify zero clipped labels and persisted language across restarts.

### Phase 2 – Backend & Authentication (Next Phase)
- Scaffold `backend/` Maven/Spring Boot 3 + Java 21 + PostgreSQL + Flyway module.
- Implement Flyway baseline migrations (`V1__init_auth_and_fleet.sql`, etc.).
- Implement JWT access/refresh token auth, password/OTP verification (with isolated `dev` profile adapter), and RBAC enforcement (`PASSENGER`, `AGENCY`, `ADMIN`).
- Connect frontend auth & session storage cleanly to backend endpoints while keeping controlled demo mode isolated.

### Phase 3 – Agency & Admin Dashboards
- Build agency APIs & frontend portals for profile, vehicles, seat maps, drivers (no personal driver logins), routes/stops, fares, schedules, bookings, cancellations, and operational updates.
- Build admin review APIs & dashboard for approving/rejecting/requesting corrections/suspending agencies, vehicles, and routes, with audit logs.
- Enforce strict agency tenant isolation and ensure public search only returns approved entities.

### Phase 4 – Advanced Seat Booking
- Remove `MAX_SEATS_PER_BOOKING = 6` and update UI (`app/intercity/seats/[busId].tsx`, `app/intercity/checkout.tsx`) to support arbitrary available seat counts while preserving per-seat passenger details by `seatId` on deselection.
- Model seat adjacency pairs in `VehicleSeat` / layout JSON and enforce configurable female-adjacent seat restriction on backend without exposing passenger identities.
- Implement transactional pessimistic/consistent-ordered seat locking (`TripSeat` + `SeatHold` + scheduled expiry job) preventing double booking and partial group holds.

### Phase 5 – Payment, Wallet & Ticketing
- Implement server-side fare calculation, idempotent checkout orders, provider verification callbacks/webhooks, reconciliation for expired-hold late successes, atomic wallet ledger, PNR/QR generation, and idempotent cancellation refunds.
- Run and verify the Coimbatore → Ooty SETC Express fixture (`₹239 → ₹140 → ₹99 → +₹126 → ₹225`) across restarts and duplicate callback/cancel attempts.

### Phase 6 – Bus Simulation & Notifications
- Implement demo-only simulation controller (`SCHEDULED`, `DELAYED`, `STARTED`, `IN_TRANSIT`, `STOPPED`, `BREAKDOWN`, `RESUMED`, `COMPLETED`, `CANCELLED`), route-geometry-based movement, controllable clock, and 5-minute overdue departure scheduler.
- Implement WebSocket/STOMP live trip event broadcast and idempotent persistent EN/TA passenger & agency notifications.

### Phase 7 – GPS, Testing & Release Readiness
- Connect vehicle/agency GPS ingestion with timestamp validation, stale location detection, scheduled vs unexpected stop distinction, and SOS verification.
- Execute full test matrix (unit, integration, concurrency, RBAC, payments, simulation, responsiveness, EN/TA localization, restart recovery) and staging deployment runbook.
