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

### Automated Unit Tests (Node Test Runner)
After building/running Phase 1 unit tests:

```powershell
node --test tests/phase0-phase1.test.mjs
```

### Headless Edge Desktop & Mobile Browser Check
Run against the exported web bundle (`.expo/desktop-preview`) with Microsoft Edge headless CDP:

```powershell
node tests/verify-web-phase1.cjs
```

---

## 2. Manual Testing Instructions (Phase 0 & Phase 1)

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
