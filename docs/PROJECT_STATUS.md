# Loop – Project Status & Progress Tracker

Last Updated: 2026-12-24  
Baseline Commit: `a3b4ec0` (`main`)  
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
- **Baseline `npm ci`:** `0` (`916` packages installed)
- **Baseline `npm run lint`:** `0` (`0` errors, `1` pre-existing warning in `components/ui/icon-symbol.tsx`)
- **Baseline `npx tsc --noEmit`:** `0`
- **Baseline Web Export:** `0` (`20` static routes)
- **Current `npm run lint`:** `0` (`0` errors, `0` warnings)
- **Current `npx tsc --noEmit`:** `0`
- **Current Web Export:** `0` (`21` static routes including `/choose`)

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

## Upcoming Phases (Pending)

| Task ID | Phase | Description | Dependencies | Status |
|---|---|---|---|---|
| **P2-01..P2-06** | Phase 2 | Separate Spring Boot `backend/` module, PostgreSQL + Flyway migrations, 21 domain entities, JWT access/refresh auth, RBAC (`PASSENGER`, `AGENCY`, `ADMIN`), isolated dev auth adapter | Phase 1 approved | `[ ]` Pending |
| **P3-01..P3-06** | Phase 3 | Agency registration, vehicle/seat-layout/driver/route/trip forms, admin approval workflow, strict agency isolation, public approved-only search | P2 | `[ ]` Pending |
| **P4-01..P4-05** | Phase 4 | Remove 6-seat cap, preserve per-seat passenger details, configurable female-adjacent seat policy, transactional `TripSeat`/`SeatHold` locking & expiry | P3 | `[ ]` Pending |
| **P5-01..P5-05** | Phase 5 | Server fare calc, idempotent checkout & test payment gateway verification, ledger & refund integrity, Coimbatore→Ooty E2E server verification | P4 | `[ ]` Pending |
| **P6-01..P6-05** | Phase 6 | Dev-only operational trip simulation, controllable clock, 5-min overdue delay detection, STOMP WebSocket + persistent EN/TA deduplicated alerts | P5 | `[ ]` Pending |
| **P7-01..P7-05** | Phase 7 | Real vehicle/agency GPS ingestion, stale detection, full automated/concurrency/E2E acceptance run, staging migration & release checklist | P6 | `[ ]` Pending |
