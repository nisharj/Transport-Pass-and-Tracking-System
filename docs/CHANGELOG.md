# Changelog

All notable changes to **Loop – Transport Pass and Tracking System** are documented in this file.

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
