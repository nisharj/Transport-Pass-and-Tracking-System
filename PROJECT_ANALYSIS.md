# Loop — Transport Pass & Tracking System Analysis

A complete technical overview of the repository at `D:\Transport-Pass-and-Tracking-System`.

---

## 1. Project Overview

**Loop** (`com.anonymous.loop`) is a cross-platform transit companion app designed for **Coimbatore, Tamil Nadu**, built with **Expo**, **React Native**, **Expo Router**, and **TypeScript**.

Core capabilities implemented in this frontend:
- **Bus discovery & route search** (Coimbatore town buses + SETC/TNSTC intercity fallback when a destination is outside a 50 km radius)
- **Live tracking & map visualizations** using Leaflet and MapLibre GL JS inside `WebView` (native) / sandboxed `iframe` (web) with OSRM road routing
- **Digital Twin network dashboard** (simulated live vehicles & city sensor overlay)
- **Trip Planner** (stop autocomplete + itinerary view with predefined routes and distance-based fallback)
- **Digital ticketing, QR codes & Wallet** (in-memory wallet balance, 4-digit PIN protection, UPI deep-linking for Google Pay/UPI apps, QR e-tickets)
- **Women Safety — SOS** (emergency dial `112` / `1091`, location SOS POST request, incident report UI)
- **Localization** (English and Tamil persisted via `AsyncStorage`, with Hindi & Telugu marked as upcoming)
- **Responsive desktop web shell** (dedicated top navigation bar and transit dashboard table when viewport width ≥ 900 px scaled by `fontScale`)

> **Important:** This repository contains **only the frontend client**. No backend server code is included.

---

## 2. Tech Stack & Configuration

| Layer | Technology / Version | Source |
|---|---|---|
| Framework | Expo `~57.0.0`, Expo Router `~57.0.23` | `package.json` |
| UI Runtime | React `19.2.3`, React Native `0.86.3`, React Native Web `~0.21.0` | `package.json` |
| Language | TypeScript `~6.0.3` (`strict: true`, `@/*` path alias) | `package.json`, `tsconfig.json` |
| Maps & WebView | `react-native-webview` `13.16.1`, `react-native-maps` `1.27.2` (installed; maps rendered via Leaflet / MapLibre HTML in WebView/iframe) | `package.json`, `components/map-view*.tsx` |
| Storage | `@react-native-async-storage/async-storage` `2.2.0` (used for language preference) | `utils/i18n.tsx` |
| Location | `expo-location` `~57.0.20` | `app/home.tsx` |
| Graphics / UI | `react-native-svg`, `react-native-qrcode-svg`, `expo-linear-gradient`, `@expo/vector-icons` | `package.json` |
| Build / Experiments | `newArchEnabled: true`, `typedRoutes: true`, `reactCompiler: true`, Android APK `preview` profile | `app.json`, `eas.json` |
| Android UPI Queries | Declares schemes `tez`, `upi`, `phonepe` and packages for GPay, Paytm, PhonePe | `app.json` |

### Scripts (`package.json`)
- `npm start` — `expo start`
- `npm run web` — `expo start --web`
- `npm run android` — `expo run:android`
- `npm run ios` — `expo run:ios` (macOS only)
- `npm run lint` — `expo lint`
- `npm run reset-project` — starter reset script (`scripts/reset-project.js`)

---

## 3. Repository Structure

```text
Transport-Pass-and-Tracking-System/
├── app/                         # Expo Router file-based routes
│   ├── _layout.tsx              # Root layout: LanguageProvider, DesktopNav, max-width shell
│   ├── index.tsx                # 950 ms splash screen → redirects to /home?guest=true
│   ├── login.tsx                # Responsive onboarding, auth choices, language selector
│   ├── phone.tsx                # +91 10-digit mobile number entry
│   ├── otp.tsx                  # 6-digit OTP UI with 30 s resend countdown
│   ├── home.tsx                 # Main hub (mobile tabs + desktop dashboard + drawer + SOS)
│   ├── search.tsx               # Bus search results, live ETA tick, payment & QR ticket modals
│   ├── trip-planner.tsx         # From/To journey planner with step-by-step itinerary
│   ├── trips.tsx                # Trip history (All / Upcoming / Completed / Cancelled)
│   ├── bookings.tsx             # E-tickets (Active / Upcoming / Past), QR modal, GPay flow
│   ├── wallet.tsx               # Wallet balance, linked UPI, top-up, PIN setup, transactions
│   ├── digital-twin.tsx         # Simulated city-wide transit & sensor map (Leaflet)
│   └── bus/
│       ├── [id].tsx             # Route detail: 3D MapLibre map, draggable sheet, ₹10 pay
│       └── live.tsx             # Live tracking: Leaflet map, controls, fixed ETA sheet
├── components/
│   ├── transit.tsx              # Brand tokens, Masthead, CityBus SVG, TransitSheet, layout hooks
│   ├── desktop-transit.tsx      # Native stub (returns null)
│   ├── desktop-transit.web.tsx  # Web top nav, SVG network diagram, dashboard table
│   ├── desktop-transit.css      # CSS for desktop web shell
│   ├── map-view.tsx             # Native WebView re-export
│   ├── map-view.web.tsx         # Sandboxed iframe + postMessage command bridge
│   ├── upcoming-feature-modal.tsx # Accessible dialog for unreleased languages/auth
│   └── (template files)         # external-link, haptic-tab, hello-wave, parallax-scroll-view,
│                                # themed-text, themed-view, ui/{collapsible,icon-symbol*}
├── utils/
│   ├── api.ts                   # API_BASE + apiFetch JSON helper
│   ├── routes.ts                # loadRoutes() → GET /api/routes
│   ├── tracking.ts              # Live bus REST helpers + STOMP WebSocket client
│   ├── places.ts                # Backend → Overpass → Nominatim → fallback stop search + SETC
│   ├── walletStore.ts           # Lightweight in-memory stores (walletStore, bookingStore)
│   ├── i18n.tsx                 # LanguageProvider, EN/TA dictionary, Localized* wrappers
│   ├── feature-availability.ts  # Flags for languages & auth + upcoming feature copy
│   ├── busMapHtml.ts            # MapLibre GL JS HTML generator for bus/[id].tsx
│   ├── digitalTwinHtml.ts       # Leaflet HTML generator for digital-twin.tsx
│   └── liveMapHtml.ts           # Unused Leaflet HTML generator (contains Bengaluru coords)
├── constants/theme.ts           # Starter template color/font constants (unused by Loop screens)
├── hooks/                       # Starter template color scheme hooks
├── shared/routes.json           # Currently empty: []
├── assets/images/               # logo.png, bus.png, background.png
├── scripts/reset-project.js     # Default Expo template reset helper
├── app.json, eas.json           # Expo & EAS configuration
├── tsconfig.json, eslint.config.js
└── AGENTS.md, CLAUDE.md, README.md
```

---

## 4. Navigation & Screen Architecture

```mermaid
flowchart TD
    Splash["/ (index.tsx)\n950ms splash"] --> Home["/home?guest=true\n(home.tsx)"]
    Login["/login\n(login.tsx)"] --> Phone["/phone\n(phone.tsx)"]
    Phone --> OTP["/otp\n(otp.tsx)"]
    OTP --> Home
    Login -->|"Guest"| Home

    Home --> Search["/search\n(search.tsx)"]
    Home --> BusDetail["/bus/[id]\n(bus/[id].tsx)"]
    Home --> Live["/bus/live\n(bus/live.tsx)"]
    Home --> Twin["/digital-twin\n(digital-twin.tsx)"]
    Home -->|"Mobile: inline tab state\nDesktop web: route push"| Trips["/trips (trips.tsx)"]
    Home -->|"Mobile: inline tab state\nDesktop web: route push"| Bookings["/bookings (bookings.tsx)"]
    Home -->|"Mobile: inline tab state\nDesktop web: route push"| Wallet["/wallet (wallet.tsx)"]
    Home -->|"Mobile: inline tab state\nDesktop web: route push"| Planner["/trip-planner (trip-planner.tsx)"]
    Search --> BusDetail
```

### Notable Layout Behaviors
- **Initial route:** `app/index.tsx` always redirects straight to `/home?guest=true` after 950 ms (users reach `/login` via the Guest "Login" badge, side drawer, or desktop "Account" button).
- **Mobile vs. Desktop navigation:** In `app/home.tsx`, switching to *My Trips*, *Bookings*, *Wallet*, or *Trip Planner* swaps components **inline** via `activeTab` state on mobile/narrow viewports, and calls `router.push(...)` on desktop web (`useDesktopWeb()`).
- **Side Drawer & Bottom Bar / Rail:** Narrow screens show a bottom navigation bar with 4 tabs + an SOS button; wide native/tablet screens (`width >= 760`) switch to a vertical rail on the side; desktop web (`Platform.OS === 'web' && width >= 900 * fontScale`) uses `DesktopNav` + `DesktopDashboard`.

---

## 5. Key Subsystems

### 5.1 Design System (`components/transit.tsx`)
- Core palette `transit`: `night` (`#102C30`), `blue` (`#006B60`), `ice` (`#DDF5EB`), `paper` (`#F3F6F2`), `ink` (`#122D30`), `muted` (`#506869`), `mint` (`#BDFA78`), `line` (`#D9E5DF`).
- Reusable components: `Masthead` (gradient header with subtle transit-map SVG lines), `CityBus` (vector city bus illustration), `TransitSheet` (keyboard-aware modal sheet).

### 5.2 Localization (`utils/i18n.tsx` & `utils/feature-availability.ts`)
- Supported & active: **English (`en`)** and **Tamil (`ta`)**; persisted under `AsyncStorage` key `loop.language`.
- Marked as upcoming (triggers `UpcomingFeatureModal`): **Hindi (`hi`)**, **Telugu (`te`)**, **Google sign-in**, **Facebook sign-in**.
- Exposes `LocalizedText`, `LocalizedTextInput`, `LocalizedAlert`, and `translate()`, including dynamic unit translation for strings like `"5 min"`, `"10 stops"`, `"2.4 km away"`, and `"3 min ago"`.

### 5.3 Cross-Platform Maps (`components/map-view*.tsx`)
- **Native (`map-view.tsx`):** Re-exports `WebView` from `react-native-webview`.
- **Web (`map-view.web.tsx`):** Renders a sandboxed `<iframe sandbox="allow-scripts" srcDoc={...}>` and injects a `window.addEventListener('message', ...)` bridge allowing `injectJavaScript(...)` calls for `focusBus`, `map.setView`, `map.zoomIn`, `map.zoomOut`, and `map.dragging.enable/disable`.
- **Three map implementations:**
  1. `app/bus/[id].tsx` + `utils/busMapHtml.ts`: **MapLibre GL JS 4.7.1** (3D-pitched dark map, camera-follow lock, dense interpolated animation along OSRM road route with straight-line fallback).
  2. `app/bus/live.tsx`: Inline **Leaflet 1.9.4** HTML (dark-inverted OSM tiles, OSRM road route, animated bus marker).
  3. `app/digital-twin.tsx` + `utils/digitalTwinHtml.ts`: **Leaflet 1.9.4** with 6 randomly drifting vehicles, 4 sensor pins, traffic circle zone, and collapsible monitoring panel.

### 5.4 Backend Integration & External APIs

**Configured backend base URL:** `http://172.50.9.61:8080` (hardcoded in `utils/api.ts`, and duplicated in `app/home.tsx:690`).

| Endpoint / Service | Method / Protocol | Caller | Behavior when backend is absent |
|---|---|---|---|
| `/api/routes` | `GET` | `utils/routes.ts` (`home.tsx`, `search.tsx`) | Returns `[]`; screens fall back to local bus arrays |
| `/api/stops/nearby` | `GET` | `utils/places.ts` | Falls back to Overpass API, then `FALLBACK_STOPS` (25 stops) |
| `/api/stops/search` | `GET` | `utils/places.ts` | Falls back to Overpass API + Nominatim, then local filter |
| `/api/buses/nearby` | `GET` | `utils/tracking.ts` (`home.tsx`) | Returns `[]`; shows `DEFAULT_BUSES` |
| `/api/buses/route/:routeNo` | `GET` | `utils/tracking.ts` | Defined, not currently called by any screen |
| `/api/buses/location` | `POST` | `utils/tracking.ts` | Defined for driver GPS push; not called by any screen |
| `/ws/websocket` | STOMP WebSocket | `utils/tracking.ts` (`subscribeLiveBus`) | Defined for `/topic/live` & `/topic/bus/:routeNo`; not currently wired to any screen |
| `/api/sos` | `POST` | `app/home.tsx:690` | Shows alert: *"Could not confirm delivery"* |

**Third-party public services used directly from the client:**
- OpenStreetMap tiles (`tile.openstreetmap.org`, `{s}.tile.openstreetmap.org`)
- Overpass API (`overpass-api.de/api/interpreter`) for stop discovery/search
- Nominatim (`nominatim.openstreetmap.org`) for place geocoding & search
- OSRM public router (`router.project-osrm.org`) for road-snapped bus route geometry
- CDNs (`cdnjs.cloudflare.com` for Leaflet 1.9.4, `unpkg.com` for MapLibre GL 4.7.1)

### 5.5 State Management (`utils/walletStore.ts`)
Uses two lightweight in-memory pub/sub objects (no Redux/Zustand, **not persisted across restarts**):
- `walletStore`: `balance` (initial `239`), `linkedUpi` (`"knanthinik2006@oksbi"`), `linkedName` (`"Google Pay"`), `pin` (default `"1234"`).
- `bookingStore`: `paid: PaidBooking[]` storing tickets paid during the current session from `search.tsx` or `bookings.tsx`.

---

## 6. Mocked vs. Live Features

| Feature | Current State |
|---|---|
| Phone / OTP login (`phone.tsx`, `otp.tsx`) | **UI only** — accepts any 10-digit number and any 6-digit OTP; no SMS/auth backend |
| Google / Facebook sign-in | **Disabled** — shows `UpcomingFeatureModal` |
| Hindi / Telugu languages | **Disabled** — shows `UpcomingFeatureModal` |
| Stop discovery & geocoding | **Live** (with backend → Overpass/Nominatim → 25 static Coimbatore stops fallback) |
| Intercity SETC/TNSTC check | **Live distance check** (`> 50 km` via Haversine), **static** `SETC_ROUTES` list (10 routes) |
| Bus lists (`home.tsx`, `search.tsx`) | **Hybrid** — static defaults merged with `GET /api/routes` (and `GET /api/buses/nearby` on Home) |
| Live bus positions on maps | **Simulated** — OSRM road geometry fetched live, but bus movement is client-side animation/random walk |
| ETA countdown in `search.tsx` | **Simulated** — decrements local timers every 5 seconds |
| Trip Planner (`trip-planner.tsx`) | **Static/Heuristic** — 5 hardcoded `ROUTE_PLANS` + generated distance-based estimate |
| Trip history (`trips.tsx`) | **Static** mock arrays (`TRIPS`, `STATS`) |
| E-Tickets & QR (`bookings.tsx`, `search.tsx`) | **Real QR generation** from in-memory booking JSON; no server verification |
| UPI / GPay payment | **Deep-link only** — opens `tez://` / `upi://` / Android `intent://` URL; `bookings.tsx` treats returning from background (`AppState`) as payment success |
| SOS emergency calls & alert | **Live** `tel:112` / `tel:1091` links and `POST /api/sos` request; Incident Report modal only shows a confirmation alert |

---

## 7. Known Gaps & Codebase Quirks

Items verified directly in the source code that are useful to know before extending the project:

1. **Wallet balance display is hardcoded:** `app/wallet.tsx` renders `<Text style={styles.balanceAmount}>₹239</Text>` directly instead of subscribing to `walletStore.balance`. Fare deductions in `search.tsx` and `bus/[id].tsx` won't reflect on the Wallet screen. The "Add ₹X to Wallet", "Claim", "See All", and Wallet quick-action buttons also have no `onPress` handlers.
2. **Duplicate hardcoded backend URL:** `app/home.tsx:690` calls `fetch("http://172.50.9.61:8080/api/sos", ...)` directly instead of importing `API_BASE` from `utils/api.ts`.
3. **Hardcoded personal UPI ID:** `knanthinik2006@oksbi` appears in both `utils/walletStore.ts` and `app/wallet.tsx`.
4. **Unused/unwired modules:**
   - `utils/tracking.ts`: `subscribeLiveBus` (STOMP WebSocket), `fetchLiveBusesByRoute`, and `pushDriverLocation` are not imported anywhere yet.
   - `utils/liveMapHtml.ts`: Unused file containing **Bengaluru** stops (`Silk Board` → `Majestic`) while the rest of the app is Coimbatore; `app/bus/live.tsx` defines its own inline `buildLiveMapHTML`.
   - `shared/routes.json`: Empty array `[]`, unused.
   - Starter template files remain under `components/`, `hooks/`, `constants/theme.ts`, and `scripts/reset-project.js`.
5. **Minor route/data inconsistencies:**
   - `app/home.tsx` merges `loadRoutes()` onto `DEFAULT_BUSES` on every focus without deduplicating by `id` (unlike `search.tsx`, which deduplicates).
   - `app/bus/live.tsx` maps every bus ID (`1`–`13` and `default`) to `JKN_STOPS` and embeds route label `335` inside the SVG marker.
   - `app/bus/[id].tsx` hardcodes `FARE = 10` and tracks `paid` only in local component state (doesn't record the ticket in `bookingStore`).
   - `app/bus/[id].tsx` and `app/bus/live.tsx` rebuild HTML strings on render without `useMemo` (unlike `digital-twin.tsx`).
6. **Outdated agent rule:** `AGENTS.md` (included by `CLAUDE.md`) says to read Expo `v54.0.0` docs, whereas `package.json` actually uses Expo `~57.0.0`.
7. **Default hardcoded PIN:** `walletStore.pin` defaults to `"1234"`.
