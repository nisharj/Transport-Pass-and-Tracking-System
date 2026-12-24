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

- Provide root `.env.example` and `backend/.env.example` with non-sensitive placeholders.
- `.gitignore` excludes `.env`, `.env*.local`, `backend/.env`, `backend/target/`, and `backend/.mvn/wrapper/maven-wrapper.jar`; never commit secrets, API keys, keystores, or real passenger data.
- Production (`SPRING_PROFILES_ACTIVE=prod`) disables Swagger/OpenAPI, disables `dev-admin`, forces `dev-expose-hint=false`, and fails fast if `JWT_SECRET` is under 32 bytes or SMS credentials are missing.

---

## 3. Authentication & Security Controls Implemented (Phase 2)

- **JWT & Rotating Refresh Tokens (`JwtService`, `AuthService`):** Short-lived signed HS256 JWT access tokens (`900s` default) kept strictly in client memory + opaque SHA-256 hashed rotating refresh tokens (`604800s` default) with token family revocation upon reuse detection.
- **Platform-Appropriate Storage & Web CSRF (`utils/session.ts`, `utils/api.ts`, `AuthService`):**
  - **Native (`ios`/`android`):** Refresh tokens stored exclusively in `expo-secure-store` (never plain `AsyncStorage`).
  - **Web:** Refresh token stays exclusively inside an `HttpOnly` cookie (`loop_refresh_token`, path `/api/v1/auth`) paired with a JS-readable `XSRF-TOKEN` cookie verified via `X-XSRF-TOKEN` header on cookie refresh and logout.
- **RBAC, Password Hashing & Ownership (`SecurityConfig`, `OwnershipGuard`):** BCrypt cost 12, server-enforced `PASSENGER` role on public registration, `@PreAuthorize("hasRole('AGENCY')")`, `@PreAuthorize("hasRole('ADMIN')")`, `@ownershipGuard.isAgencyMember(...)`, and agency-managed drivers without standalone login credentials.
- **Rate Limiting & OTP Safety (`AuthRateLimiter`, `DevOtpProvider`, `ProdSmsOtpProvider`):** Sliding-window limits on auth/OTP requests (`429`), OTP expiry/cooldown/single-use/max-attempts, dev OTP isolated to `@Profile("dev")`, and zero OTP logging or exposure in `prod`.
- **Planned Controls (Phases 3–7):** Transactional seat locking & female-adjacent privacy guards (Phase 4), idempotent server fare calculation & payment webhook verification (Phase 5), and strict `dev`-only simulation isolation (Phase 6).
