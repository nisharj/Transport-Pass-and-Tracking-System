# Loop – Testing Guide

## 1. Automated Static Checks & Builds

Run from `D:\Works\app\Loop`:

```powershell
node -v
npm -v
npm ci
npm run lint
npx tsc --noEmit
npx expo export --platform web --output-dir .expo/desktop-preview
```

### Automated Backend Tests (Spring Boot + PostgreSQL)
Run from `D:\Works\app\Loop\backend`:

```powershell
.\mvnw.cmd test
```

Tests run against real PostgreSQL via `EmbeddedPostgres` (`2.1.0`) when `LOOP_TEST_DB_URL` is unset, validating all Flyway migrations (`V1`–`V4`), Hibernate `ddl-auto: validate`, registration/duplicate/login, OTP expiry/reuse/cooldown/attempts, refresh rotation/reuse/logout, web cookie + CSRF protection, RBAC/agency isolation, Phase 3 agency/admin operations & approved search, rate limiting, and prod SMS safe failure (`PostgresTestcontainersTest` runs when Docker Desktop is running).

### Automated Unit Tests (Node Test Runner)

```powershell
node --test tests/phase0-phase1.test.mjs tests/phase2-auth.test.mjs tests/phase3-operations.test.mjs
```

### Headless Edge Desktop & Mobile Browser Check
Run against the exported web bundle (`.expo/desktop-preview`) with Microsoft Edge headless CDP:

```powershell
node tests/verify-web-phase1.cjs
node tests/verify-web-phase2.cjs
node tests/verify-web-phase3.cjs
```

---

## 2. Starting & Manually Testing Phase 2 (Windows PowerShell)

1. **PostgreSQL Setup (pick one):**
   - **Option A — Local PostgreSQL 18 service (`localhost:5432`):** Create database `loop_db` and user `loop_user` matching `backend\.env`, then ensure service `postgresql-x64-18` is running.
   - **Option B — Docker Compose:** Copy `backend\.env.example` to `backend\.env` and run `docker compose -f backend\docker-compose.yml up -d`.
2. **Start Spring Boot Backend (`dev` profile):**
   ```powershell
   Copy-Item backend\.env.example backend\.env -Force
   # Update DB_PASSWORD and optionally enable LOOP_OTP_DEV_EXPOSE_HINT=true / LOOP_DEV_ADMIN_ENABLED=true in backend\.env
   .\backend\start-dev.ps1
   ```
   Verify health: `Invoke-RestMethod http://localhost:8080/actuator/health` and Swagger UI at `http://localhost:8080/swagger-ui.html`.
3. **Start Expo Frontend:**
   - **Web:** `npm run web` (`http://localhost:8081`)
   - **Android Emulator:** set `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:8080` in `.env`, then `npm run android`
   - **Physical Device (LAN):** set `EXPO_PUBLIC_API_BASE_URL=http://<YOUR_PC_LAN_IP>:8080` and add `http://<YOUR_PC_LAN_IP>:8081` to `LOOP_CORS_ALLOWED_ORIGINS` before `npm start`
4. **Verify Phase 2 Auth Flows:**
   - Phone OTP on `/login` → **Continue with Phone** → check backend console `[DEV OTP]` log (or dev hint if enabled) → enter OTP → lands on `/choose` signed in cleanly, persists on web reload (`HttpOnly` cookie + `XSRF-TOKEN`) and native restart (`expo-secure-store`).
   - Portal `/sign-in` → register a passenger (`PASSENGER` → `/choose`), register a travel agency (`AGENCY` → `/agency` showing `PENDING`), sign in as dev admin (`ADMIN` → `/admin` metrics). Confirm passenger screens show zero agency/admin actions and unauthenticated `/agency`/`/admin` visits redirect to `/login`.

### 2.1 Run the App
- **Web (Desktop & Narrow Mobile Viewport):**
  ```powershell
  npm run web
  ```
- **Mobile (Expo Go / Android Emulator):**
  ```powershell
  npm start
  # or with Android Studio configured:
  npm run android
  ```

### 2.2 Phase 0 Stabilization Verification
1. **Unverified UPI Disabled:**
   - Open `/bookings`, tap **Pay** on an unpaid local ticket, and tap **Pay via Google Pay** → verify the demo-disabled modal opens, no external UPI app launches, and no ticket is confirmed.
   - Repeat on `/search` (Pay modal → **Pay via UPI**) and `/intercity/checkout` (**Pay via Google Pay / UPI**) → verify checkout cannot confirm via app switching.
2. **City Bus Wallet Deduction Creates Booking:**
   - On `/home`, open a local bus (`/bus/1`), tap **Pay ₹10 via Wallet**, enter test PIN `1234` → verify wallet deducts ₹10 (`₹239 → ₹229`) and a matching `Active` booking appears in `/bookings` and persists after reload.
3. **Demo Wallet Coimbatore → Ooty Acceptance Fixture:**
   - On `/wallet`, tap **Reset ₹239** to start cleanly at `₹239` with no test bookings.
   - Open **Bus Booking** (`/intercity`), choose **Coimbatore → Ooty**, select a date **more than 24 hours in the future**, pick **SETC Express**, select one available non-window seat (`₹140`), skip insurance, Flexi-Ticket, and promo codes, enter valid fictional passenger & contact details, and pay via **Loop Wallet** (PIN `1234`).
   - Verify balance is **₹99** and one PNR + QR ticket is issued.
   - Reload/restart the app → verify **₹99** and the booking persist.
   - Cancel the ticket → verify **90% refund (+₹126)** credits **₹225** and status shows **Cancelled**.
   - Reload/restart again → verify **₹225** and **Cancelled** status persist and a second cancellation/credit is impossible.

### 2.3 Phase 1 Homepage & Navigation Verification
1. **Splash & Chooser Entry:**
   - Open `/` → wait ~1 second → verify redirect to `/choose` (Loop home) showing **Local Buses & Routes** and **Bus Booking**.
   - Check `/login` → **Continue as Guest** opens `/choose?guest=true`; **Continue with Phone** → 10 digits → 6 digits OTP opens `/choose`.
   - Confirm Google/Facebook sign-in buttons remain marked **Coming soon** and open the dialog.
2. **Desktop vs Mobile Responsive Layout:**
   - At desktop width (`>= 900px`): top `DesktopNav` shows Loop brand (linking to `/choose`) and Account, while journey nav links (`Local Buses`, `Bus Booking`, `My trips`, `Bookings`, `Wallet`) are hidden on `/choose` and visible on journey pages. The two primary cards sit side by side.
   - At mobile width (`390px`): the two primary cards stack vertically.
3. **Journey Separation & Navigation Back:**
   - From `/choose`, click **Local Buses & Routes** → opens `/home`. Confirm no SETC intercity search result list or intercity shortcuts appear in Quick Actions, Drawer, or Desktop Travel Tools.
   - Deny location access (or leave GPS unavailable) on `/home`, type/select **Chennai** or **Ooty** in **To** → verify the **Outside City Limit** notice explains local town buses operate only within Coimbatore and offers **Loop Home** (`/choose`) and **Clear**.
   - Return via the Loop brand, **Loop Home** chip/crumb, drawer, or browser Back.
   - Open **Bus Booking** (`/intercity`), verify search, results, seats, checkout, and ticket history work, and verify reloading a deep link `/intercity/ticket/<PNR>` stays on the ticket without redirect loops.
4. **English & Tamil Localization:**
   - Switch between **English** and **தமிழ்** on `/choose`, `/login`, and `/home` drawer; confirm Hindi & Telugu show **On the way** dialog, zero Tamil text clipping on desktop & mobile, and language choice persists across reload/restart.
5. **Passenger Boundary Check:**
   - Verify no fleet, driver, vehicle approval, or admin moderation actions appear anywhere in passenger screens.
