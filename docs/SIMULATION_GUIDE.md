# Loop – Simulation Guide

## 1. Current Client-Side Visual Simulations (Phases 0–2)

The existing frontend renders **simulated** movement and schedules when no backend telemetry is connected (kept intentionally isolated from backend authentication and operational trips until Phases 3–6):
- **City Bus Route Detail (`app/bus/[id].tsx` + `utils/busMapHtml.ts`)**: Fetches real road geometry from OSRM (`router.project-osrm.org`) and smoothly animates a simulated marker along the route.
- **Live Tracking (`app/bus/live.tsx`)**: Displays an animated Leaflet bus marker on OSRM road geometry with simulated stop state.
- **Digital Twin (`app/digital-twin.tsx` + `utils/digitalTwinHtml.ts`)**: Displays 6 simulated vehicles with client-side random drift and simulated sensor cards.
- **Intercity Highway Tracking (`components/intercity/IntercityTrackingModal.tsx`)**: Animates a bus marker along the OSRM route between origin and destination cities.
- **Local Search Countdown (`app/search.tsx`)**: Decrements local ETA values every 5 seconds.

> **Important:** None of these client animations represent real vehicle GPS telemetry or operational trip events.

---

## 2. Planned Operational Simulation System (Phase 6)

After backend authentication, agency/admin workflows, seat locking, and verified payments (Phases 2–5) are complete, Phase 6 will introduce a controlled server-side simulation engine strictly isolated from production and ordinary passenger screens:

- **Authorization & Profile Isolation**: Enabled only under non-production `demo`/`dev` Spring profiles and authorized demo operator/admin accounts.
- **Controls**: Select agency, vehicle, route, and scheduled trip; Start, Pause, Resume, Stop, Reset, adjust playback speed, trigger departure delay, unexpected stop, breakdown, recovery, cancellation, and trip completion.
- **Route-Constrained Movement**: Simulated positions interpolate exclusively along stored `Route` polyline geometry using elapsed simulation clock time (no random drift).
- **Automatic Departure Delay Detection**:
  - Configurable grace period (default 5 minutes, e.g., 10:00 AM IST scheduled → 10:05 AM IST overdue check).
  - Transitions unstarted `SCHEDULED` trips to `DELAYED`, creates a `TripEvent`, dispatches one EN/TA notification per eligible non-cancelled booked passenger plus an agency alert, and deduplicates across retries and scheduler restarts.
  - Allows the agency to submit an optional confirmed delay reason and revised departure time without fabricating reasons automatically.
- **Clear UI Labelling**: All simulated trip feeds and tracking views will display an explicit `Simulated` badge and will never be presented as live GPS.
