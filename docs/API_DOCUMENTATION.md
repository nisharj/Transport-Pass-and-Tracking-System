# Loop – API Documentation

## 1. Current Frontend Client Integration (Phase 0–1)

Base URL is configured via `EXPO_PUBLIC_API_BASE_URL` (defaults to `http://localhost:8080` in `.env.example`), with request timeout `EXPO_PUBLIC_API_TIMEOUT_MS` (`2500` ms default).

| Endpoint | Protocol / Method | Client Helper | Current Status |
|---|---|---|---|
| `/api/routes` | REST `GET` | `utils/routes.ts` (`loadRoutes`) | Calls backend with timeout; returns `[]` fallback when offline |
| `/api/stops/nearby` | REST `GET` | `utils/places.ts` (`fetchNearbyBusStops`) | Falls back to Overpass API → 25 static Coimbatore stops |
| `/api/stops/search` | REST `GET` | `utils/places.ts` (`autocompleteBusStop`) | Falls back to Overpass + Nominatim → local stop filter |
| `/api/buses/nearby` | REST `GET` | `utils/tracking.ts` (`fetchLiveBusesNearby`) | Calls backend; home merges fallback defaults |
| `/api/buses/route/{routeNo}` | REST `GET` | `utils/tracking.ts` (`fetchLiveBusesByRoute`) | Helper defined; awaiting Phase 7 wiring |
| `/api/buses/location` | REST `POST` | `utils/tracking.ts` (`pushDriverLocation`) | Helper defined; awaiting Phase 7 wiring |
| `/api/sos` | REST `POST` | `app/home.tsx` | Calls `${API_BASE}/api/sos` with 2.5s timeout; alerts on failure |
| `/api/intercity/buses` | REST `GET` | `utils/intercity.ts` (`searchIntercityBuses`) | Falls back to deterministic mock schedule when backend absent |
| `/api/intercity/buses/{busId}` | REST `GET` | `utils/intercity.ts` (`getIntercityBusById`) | Falls back to deterministic mock bus details |
| `/ws/websocket` | WebSocket / STOMP | `utils/tracking.ts` (`subscribeLiveBus`) | Client stub ready for Phase 6–7 server broker |

---

## 2. Planned Backend REST & STOMP APIs (Phases 2–7)

### Phase 2 – Implemented REST APIs (`backend/`)

All endpoints return `ApiResponse<T>` (`{ success, data, error, timestamp }`). OpenAPI JSON is served at `GET /v3/api-docs` and Swagger UI at `GET /swagger-ui.html` in `dev` profile (disabled in `prod`).

| Endpoint | Method | Access | Behavior |
|---|---|---|---|
| `/actuator/health` | `GET` | Public | Spring Boot health probe (`UP`) |
| `/api/v1/auth/register` | `POST` | Public | Registers `PASSENGER` (ignores client-supplied roles), sets web cookies (`HttpOnly` refresh + `XSRF-TOKEN`) or returns native refresh token |
| `/api/v1/auth/login` | `POST` | Public | Email/phone + password login with rate limiting |
| `/api/v1/auth/otp/request` | `POST` | Public | Issues BCrypt-hashed 6-digit OTP (`DevOtpProvider` in `dev`; fails closed `503` in `prod` if SMS unconfigured) with resend cooldown & rate limit |
| `/api/v1/auth/otp/verify` | `POST` | Public | Single-use, expiry & max-attempts enforced OTP verification issuing JWT + refresh session |
| `/api/v1/auth/refresh` | `POST` | Public (Token/Cookie) | Rotates refresh token; revokes entire token family on reuse; enforces `X-XSRF-TOKEN` == `XSRF-TOKEN` when using web cookie |
| `/api/v1/auth/logout` | `POST` | Public (Token/Cookie/Auth) | Revokes refresh token family and clears auth cookies |
| `/api/v1/users/me` | `GET`, `PATCH` | Authenticated | Reads/updates `fullName`, `gender`, `preferredLanguage` (`en`/`ta`) |
| `/api/v1/agencies/register` | `POST` | Public | Creates `AGENCY` user + `PENDING` agency + `OWNER` membership + `ApprovalRequest` |
| `/api/v1/agencies/me` | `GET` | `ROLE_AGENCY` | Returns authenticated operator's linked agency (`OwnershipGuard`) |
| `/api/v1/agencies/{agencyId}` | `GET` | `ROLE_AGENCY` & Member | Strict agency ownership isolation (`403` for other agencies) |
| `/api/v1/admin/overview` | `GET` | `ROLE_ADMIN` | Platform counts (`totalUsers`, `activeUsers`, `totalAgencies`, `pendingAgencies`, `approvedAgencies`, `pendingApprovalRequests`) |

### Phase 3 – Implemented Agency, Admin & Public Search APIs
- Agency CRUD (`/api/v1/agency/**`, `ROLE_AGENCY` + strict cross-agency ownership checks):
  - `GET/PUT /api/v1/agency/profile`, `GET /api/v1/agency/approvals`
  - `GET/POST/PUT /api/v1/agency/vehicles` (including `VehicleSeat` layout & paired-seat adjacency)
  - `GET/POST/PUT /api/v1/agency/drivers` (agency-managed records; no user accounts)
  - `GET/POST/PUT /api/v1/agency/routes` (ordered `RouteStop` boarding/dropping points)
  - `GET/POST/PATCH /api/v1/agency/trips` (requires approved agency, vehicle, route, and active driver; materializes `TripSeat`s)
  - `GET /api/v1/agency/bookings`, `GET /api/v1/agency/stats`
- Admin approval & moderation (`/api/v1/admin/**`, `ROLE_ADMIN` + self-approval prevention):
  - `GET /api/v1/admin/approvals`
  - `POST /api/v1/admin/approvals/{approvalId}/approve`
  - `POST /api/v1/admin/approvals/{approvalId}/reject`
  - `POST /api/v1/admin/approvals/{approvalId}/request-corrections`
  - `POST /api/v1/admin/entities/{entityType}/{entityId}/suspend` & `.../reactivate`
  - `GET /api/v1/admin/agencies`, `/vehicles`, `/routes`, `/trips`, `/bookings`, `/users`, `/audit-logs`
- Public approved trip search (`permitAll`, excludes unapproved/suspended records & private driver/document fields):
  - `GET /api/v1/trips/search?from=&to=&date=`
  - `GET /api/v1/trips/{tripId}`

### Phase 4 – Seat Inventory & Holds (`/api/v1/trips/**`, `/api/v1/holds/**`)
- `GET /api/v1/trips/search` — Search only approved & non-suspended trips
- `GET /api/v1/trips/{tripId}/seats` — Live seat map with hold status & female-adjacent restriction indicators (no passenger PII)
- `POST /api/v1/trips/{tripId}/holds` — Atomic group hold with consistent-order pessimistic lock & adjacency check
- `DELETE /api/v1/holds/{holdId}` — Explicit hold release

### Phase 5 – Checkout, Wallet, Tickets & Refunds (`/api/v1/checkout`, `/api/v1/bookings`, `/api/v1/wallet`)
- `POST /api/v1/checkout/orders` — Server fare calc + idempotent payment order creation
- `POST /api/v1/payments/verify` & `POST /api/v1/payments/webhook` — Provider-verified payment confirmation & late-success reconciliation
- `GET /api/v1/bookings`, `GET /api/v1/bookings/{pnr}`, `POST /api/v1/bookings/{pnr}/cancel` — Idempotent cancellation & refund
- `GET /api/v1/tickets/{pnr}/verify` — Conductor QR validation
- `GET /api/v1/wallet`, `GET /api/v1/wallet/transactions`

### Phase 6–7 – Simulation, Real-Time Tracking & Notifications
- Dev-only Simulation (`/api/v1/dev/simulation/**`): start/pause/resume/stop/reset, clock control, trigger overdue delay check, breakdown, recovery, cancellation.
- WebSocket/STOMP topics: `/topic/trips/{tripId}/status`, `/topic/trips/{tripId}/location`, `/user/queue/notifications`.
- Notifications REST: `GET /api/v1/notifications`, `POST /api/v1/notifications/{id}/read`.
- GPS Ingestion: `POST /api/v1/telemetry/gps` (device/agency authenticated, timestamp validated).
