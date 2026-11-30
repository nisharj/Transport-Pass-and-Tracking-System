# Local setup

Install Git, Node.js 22.12+ (or compatible newer LTS), JDK 21 and Maven 3.9+. No cloud account is required for this first smoke test.

Terminal 1: `cd backend` then `mvn spring-boot:run`.

Terminal 2: `cd frontend` then `npm install` and `npm run dev`.

Open http://localhost:5173 and click Check backend. Expected: Connected. Direct API: http://localhost:8080/api/health returns status UP.

Tests: `mvn test` in backend; `npm run build` in frontend. Commit the generated package-lock.json after a successful npm install.

Pending: database migrations, Supabase Auth, Spring Security, shadcn components, Docker and CI. The health endpoint checks process availability only. No personal data should be entered yet.
