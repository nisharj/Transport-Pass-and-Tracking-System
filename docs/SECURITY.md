# Loop – Security & Data Integrity Guide

## 1. Phase 0 Critical Fixes Implemented

1. **Removed Unverified UPI Auto-Confirmation (`AppState` Vulnerability)**
   - **Baseline Defect:** Returning to foreground (`AppState === 'active'`) after opening a UPI link in `app/bookings.tsx` or `app/intercity/checkout.tsx` automatically created confirmed tickets and PNRs without verifying whether a payment occurred or succeeded.
   - **Fix:** Removed `AppState` foreground confirmation listeners from both files. Disabled unverified external UPI deep-link checkout flows by default via `EXPO_PUBLIC_ENABLE_UNVERIFIED_UPI=false` (`utils/feature-availability.ts`). Unverified payment options display a clear disabled notice until Phase 5 backend verification is active.
2. **Removed Hardcoded Personal UPI ID & Private LAN Endpoint**
   - **Baseline Defect:** `knanthinik2006@oksbi` was hardcoded in `utils/walletStore.ts` and `app/wallet.tsx`; `http://172.50.9.61:8080` was hardcoded in `utils/api.ts` and `app/home.tsx`.
   - **Fix:** Moved API base URL and demo UPI configuration to environment variables (`EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_DEMO_UPI_ID`) documented in `.env.example`, and guarded `hydrateStores()` against restoring legacy personal UPI values.
3. **Atomic Wallet Deduction & Booking Commit + No Double Refund**
   - **Baseline Defect:** Paying ₹10 on `app/bus/[id].tsx` deducted wallet balance without storing a booking record; `bookingStore.cancelBooking` did not check `status !== 'Cancelled'` before crediting refunds.
   - **Fix:** Introduced `walletStore.payBookingFromWallet()` with rollback if `bookingStore.add()` fails, wired `app/bus/[id].tsx` to persist a matching `PaidBooking`, and enforced `b.status !== 'Cancelled'` in `bookingStore.cancelBooking()`.

---

## 2. Environment & Secret Hygiene

- Provide `.env.example` with non-sensitive defaults (`EXPO_PUBLIC_DEMO_MODE=true`, `EXPO_PUBLIC_ENABLE_UNVERIFIED_UPI=false`).
- `.gitignore` excludes `.env*.local`; never commit `.env`, API keys, keystores, or real passenger data.
- Production builds must never enable `EXPO_PUBLIC_DEMO_MODE` or development auth bypasses.

---

## 3. Planned Security Controls (Phases 2–7)

- **Authentication & RBAC (Phase 2):** Short-lived JWT access tokens + rotating refresh tokens, server-side role checks (`PASSENGER`, `AGENCY`, `ADMIN`), isolated `dev` auth adapter blocked in `prod` Spring profile.
- **Tenant & Resource Isolation (Phase 3):** Every agency endpoint verifies `AgencyMember` ownership against the authenticated user ID. Passengers can only read/cancel their own bookings. Driver records have no standalone login credentials and stay hidden from passenger APIs.
- **Inventory & Payment Integrity (Phases 4–5):** Transactional seat locking, server-side fare computation, idempotency keys on checkout/payment/refund/wallet transactions, provider signature/API verification before ticket issuance, and reconciliation refunds for late payments after hold expiry.
- **Privacy (Phase 4):** Female-adjacent seat restrictions are computed on the server and exposed only as seat eligibility state—never exposing co-passenger names, ages, phone numbers, or identities.
- **Simulation Isolation (Phase 6):** Simulation endpoints and UI controls restricted to `dev`/`demo` profiles and authorized demo users; strictly hidden from production and passenger builds.
