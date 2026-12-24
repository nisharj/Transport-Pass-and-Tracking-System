# Loop – System Architecture

## 1. Current Architecture (Frontend Client — Phases 0–1)

Loop currently runs as a cross-platform TypeScript application built on **Expo (`~57.0.0`)**, **React Native (`0.86.3`)**, **React Native Web (`~0.21.0`)**, and **Expo Router (`~57.0.23`)**.

### 1.1 Routing & Navigation Structure

```text
/ (app/index.tsx)                 ──[950ms splash, only when pathname === '/']──▶ /choose
/login (app/login.tsx)            ──[Guest]──────────────────────────────────────▶ /choose?guest=true
/login -> /phone -> /otp          ──[Demo OTP verified]──────────────────────────▶ /choose

/choose (app/choose.tsx)          Loop Home (Two Primary Journeys)
 ├── Local Buses & Routes ──────▶ /home (app/home.tsx)
 │                                 ├── /search (app/search.tsx)
 │                                 ├── /bus/[id] (app/bus/[id].tsx)
 │                                 ├── /bus/live (app/bus/live.tsx)
 │                                 ├── /trip-planner (app/trip-planner.tsx)
 │                                 └── /digital-twin (app/digital-twin.tsx)
 ├── Bus Booking ───────────────▶ /intercity (app/intercity/index.tsx)
 │                                 ├── /intercity/results
 │                                 ├── /intercity/seats/[busId]
 │                                 ├── /intercity/checkout
 │                                 └── /intercity/ticket/[pnr]
 └── Shared Passenger Tools ──────▶ /bookings, /wallet, /trips, /login
```

### 1.2 Responsive Shell & Platform Adaptation
- **Root Layout (`app/_layout.tsx`)**: Wraps the app in `LanguageProvider`, hydrates local stores (`hydrateStores`, `hydrateSession`), renders `DesktopNav` on desktop web (`width >= 900 * fontScale`), hides journey navigation links on `/choose`, and applies safe-area insets on native.
- **Desktop Web (`components/desktop-transit.web.tsx` + `desktop-transit.css`)**: Renders top navigation bar (Loop brand links to `/choose`, journey links hidden on `/choose`), two-column city transit dashboard on `/home`, and desktop-centered layouts across `/choose`, `/intercity/*`, `/bookings`, `/wallet`, and `/trips`.
- **Mobile & Tablet (`app/home.tsx`)**: Bottom navigation bar on phones, side navigation rail on tablets (`width >= 760`), inline tab switching for `My Trips`, `Bookings`, and `Wallet`, and persistent SOS access.

### 1.3 Client State & Persistence
- **`utils/walletStore.ts`**: Manages `walletStore` (balance, PIN, demo UPI config, ledger entries) and `bookingStore` (paid/cancelled tickets) persisted in `AsyncStorage` (`loop.wallet.state`, `loop.wallet.transactions`, `loop.bookings.paid`). Supports atomic `payBookingFromWallet` rollback semantics and idempotent cancellation refunds.
- **`utils/session.ts`**: Manages authenticated sessions and backwards-compatible demo/guest state. Keeps short-lived JWT access tokens strictly in memory (`inMemoryAccessToken`), stores native mobile refresh tokens encrypted via `expo-secure-store`, relies exclusively on `HttpOnly` cookies + `XSRF-TOKEN` (`X-XSRF-TOKEN`) on web, auto-refreshes expired `401` calls via `utils/api.ts`, and preserves offline guest mode cleanly.
- **`app/sign-in.tsx`, `app/agency.tsx`, `app/admin.tsx`, `app/profile.tsx`**: Role-aware portal UI cleanly separated from passenger/guest browsing (`/choose`, `/home`, `/intercity/*`).
- **`utils/i18n.tsx`**: React Context (`LanguageProvider`) persisting `en` / `ta` language choice under `loop.language` and exposing `LocalizedText`, `LocalizedTextInput`, `LocalizedAlert`, and `translate()`.
- **`utils/intercity.ts`**: Deterministic mock intercity schedule & seat generator, recent search storage (`loop.intercity.recent`), checkout draft persistence (`loop.intercity.draft`), promo validator, and cancellation refund slab calculator.

### 1.4 Maps & External Services
- **`components/map-view.tsx` / `map-view.web.tsx`**: Native `WebView` vs sandboxed web `<iframe sandbox="allow-scripts">` with `postMessage` command bridge.
- **Third-Party Public APIs**: Overpass API & Nominatim (stop discovery/geocoding when backend is absent), OSRM public router (road geometry), OpenStreetMap tiles, MapLibre GL JS 4.7.1, Leaflet 1.9.4.
- **Backend Client (`utils/api.ts`, `utils/routes.ts`, `utils/tracking.ts`)**: Reads `EXPO_PUBLIC_API_BASE_URL` (default `http://localhost:8080`) with `AbortController` timeouts (`EXPO_PUBLIC_API_TIMEOUT_MS`, default `2500ms`) so missing backends fail fast to local fallbacks without hanging UI spinners.

---

## 2. Backend Modular Monolith Architecture (`backend/`)

The backend lives in a standalone `backend/` module using Spring Boot `3.5.7`, Java 21 compilation target, PostgreSQL + Flyway, Spring Security, and Springdoc OpenAPI (`com.loop.backend`):

```text
Expo Client (Mobile + Web)
   │  REST (HTTPS/HTTP + JWT Bearer; Native: SecureStore Refresh; Web: HttpOnly Cookie + X-XSRF-TOKEN)
   ▼
Spring Boot 3.5.7 (Java 21 target)
 ├── common/       ApiResponse<T>, ApiError, GlobalExceptionHandler, PhoneNormalizer, SensitiveDataRedactor
 ├── config/       LoopProperties, ClockConfig, OpenApiConfig, DevAdminBootstrapRunner (@Profile("dev"))
 ├── security/     JwtService, JwtAuthenticationFilter, LoopUserDetailsService, OwnershipGuard, SecurityConfig
 ├── auth/         AuthController, AuthService, AuthRateLimiter, RefreshToken, OtpChallenge, DevOtpProvider, ProdSmsOtpProvider
 ├── user/         UserController, AdminController, UserService, User, Role
 ├── agency/       AgencyController, AgencyService, Agency, AgencyMember, ApprovalRequest
 └── domain stubs  driver/, vehicle/, route/, trip/, booking/, payment/, notification/ (JPA mappings for V2–V3 schema)
```

Real-time WebSocket/STOMP (`/ws/websocket`), agency fleet CRUD, seat holds, payments, and simulation engines remain cleanly separated for Phases 3–7.
