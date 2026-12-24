// Bus stop discovery:
// 1. Loop backend (cached OSM data, fast)
// 2. Overpass API direct (if backend unavailable)
// 3. Fallback static stops

import { apiFetch } from "./api";
import { INTERCITY_CITIES, haversineKm, isLikelyIntercityDestination } from "./intercity";

export { INTERCITY_CITIES, haversineKm, isLikelyIntercityDestination };

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org";

export type BusStop = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distance?: number; // metres
  routes?: string[]; // bus route numbers serving this stop
};

export type SETCRoute = {
  id: string;
  routeNo: string;
  from: string;
  to: string;
  duration: string;
  fare: string;
  frequency: string;
  type: "Express" | "Ultra Deluxe" | "Ordinary";
};

// ── Static stops (always available, sorted by distance at runtime) ───────────

export const FALLBACK_STOPS: BusStop[] = [
  { id: "s1",  name: "Gandhipuram Bus Stand",      address: "Gandhipuram, Coimbatore",        lat: 11.0168, lng: 76.9558 },
  { id: "s2",  name: "Ukkadam Bus Terminus",        address: "Ukkadam, Coimbatore",            lat: 10.9897, lng: 76.9629 },
  { id: "s3",  name: "Singanallur Bus Stop",        address: "Singanallur, Coimbatore",        lat: 11.0021, lng: 77.0231 },
  { id: "s4",  name: "Peelamedu Bus Stop",          address: "Peelamedu, Coimbatore",          lat: 11.0274, lng: 77.0278 },
  { id: "s5",  name: "RS Puram Bus Stop",           address: "RS Puram, Coimbatore",           lat: 11.0050, lng: 76.9600 },
  { id: "s6",  name: "Coimbatore Junction",         address: "Railway Station Rd, Coimbatore", lat: 11.0017, lng: 76.9674 },
  { id: "s7",  name: "Saravanampatti Bus Stop",     address: "Saravanampatti, Coimbatore",     lat: 11.0731, lng: 77.0219 },
  { id: "s8",  name: "Vadavalli Bus Stop",          address: "Vadavalli, Coimbatore",          lat: 11.0200, lng: 76.9100 },
  { id: "s9",  name: "Hopes College Bus Stop",      address: "Nava India Rd, Coimbatore",      lat: 11.0120, lng: 76.9480 },
  { id: "s10", name: "Town Hall Bus Stop",          address: "Town Hall Rd, Coimbatore",       lat: 11.0100, lng: 76.9620 },
  { id: "s11", name: "Race Course Bus Stop",        address: "Race Course, Coimbatore",        lat: 11.0080, lng: 76.9540 },
  { id: "s12", name: "Sulur Bus Stop",              address: "Sulur, Coimbatore",              lat: 11.0300, lng: 77.1200 },
  { id: "s13", name: "Kuniyamuthur Bus Stand",      address: "Kuniyamuthur, Coimbatore",       lat: 10.9748, lng: 76.9349 },
  { id: "s14", name: "Podanur Bus Stop",            address: "Podanur, Coimbatore",            lat: 10.9800, lng: 76.9700 },
  { id: "s15", name: "Ganapathy Bus Stop",          address: "Ganapathy, Coimbatore",          lat: 11.0350, lng: 76.9650 },
  { id: "s16", name: "Saibaba Colony Bus Stop",     address: "Saibaba Colony, Coimbatore",     lat: 11.0230, lng: 76.9480 },
  { id: "s17", name: "Papanaickenpalayam Bus Stop", address: "Papanaickenpalayam, Coimbatore", lat: 11.0280, lng: 76.9350 },
  { id: "s18", name: "Avinashi Road Bus Stop",      address: "Avinashi Road, Coimbatore",      lat: 11.0350, lng: 77.0100 },
  { id: "s19", name: "Kalapatti Bus Stop",          address: "Kalapatti, Coimbatore",          lat: 11.0550, lng: 77.0400 },
  { id: "s20", name: "Thudiyalur Bus Stop",         address: "Thudiyalur, Coimbatore",         lat: 11.0600, lng: 76.9800 },
  { id: "s21", name: "Kovaipudur Bus Stop",         address: "Kovaipudur, Coimbatore",         lat: 10.9950, lng: 76.9200 },
  { id: "s22", name: "Ondipudur Bus Stop",          address: "Ondipudur, Coimbatore",          lat: 11.0150, lng: 77.0500 },
  { id: "s23", name: "Kavundampalayam Bus Stop",    address: "Kavundampalayam, Coimbatore",    lat: 11.0450, lng: 76.9550 },
  { id: "s24", name: "Mettupalayam Road Bus Stop",  address: "Mettupalayam Rd, Coimbatore",    lat: 11.0500, lng: 76.9700 },
  { id: "s25", name: "Perur Bus Stop",              address: "Perur, Coimbatore",              lat: 10.9900, lng: 76.9150 },
];

export const SETC_ROUTES: SETCRoute[] = [
  { id: "setc1",  routeNo: "TNSTC 1",  from: "Coimbatore", to: "Chennai",   duration: "8h 30m", fare: "₹450", frequency: "Every 30 min", type: "Ultra Deluxe" },
  { id: "setc2",  routeNo: "TNSTC 2",  from: "Coimbatore", to: "Madurai",   duration: "4h 00m", fare: "₹220", frequency: "Every 1 hr",   type: "Express"      },
  { id: "setc3",  routeNo: "TNSTC 3",  from: "Coimbatore", to: "Trichy",    duration: "3h 30m", fare: "₹190", frequency: "Every 2 hr",   type: "Express"      },
  { id: "setc4",  routeNo: "TNSTC 4",  from: "Coimbatore", to: "Salem",     duration: "2h 30m", fare: "₹140", frequency: "Every 1 hr",   type: "Ordinary"     },
  { id: "setc5",  routeNo: "TNSTC 5",  from: "Coimbatore", to: "Erode",     duration: "1h 30m", fare: "₹90",  frequency: "Every 30 min", type: "Ordinary"     },
  { id: "setc6",  routeNo: "TNSTC 6",  from: "Coimbatore", to: "Tiruppur",  duration: "1h 00m", fare: "₹60",  frequency: "Every 20 min", type: "Ordinary"     },
  { id: "setc7",  routeNo: "TNSTC 7",  from: "Coimbatore", to: "Ooty",      duration: "2h 30m", fare: "₹120", frequency: "Every 1 hr",   type: "Express"      },
  { id: "setc8",  routeNo: "TNSTC 8",  from: "Coimbatore", to: "Pollachi",  duration: "1h 15m", fare: "₹70",  frequency: "Every 30 min", type: "Ordinary"     },
  { id: "setc9",  routeNo: "TNSTC 9",  from: "Coimbatore", to: "Palakkad",  duration: "1h 30m", fare: "₹85",  frequency: "Every 45 min", type: "Ordinary"     },
  { id: "setc10", routeNo: "TNSTC 10", from: "Coimbatore", to: "Bangalore", duration: "5h 00m", fare: "₹320", frequency: "Every 2 hr",   type: "Ultra Deluxe" },
];

// ─────────────────────────────────────────────────────────────────────────────

// Fetch real nearby bus stops — backend first, then Overpass, then fallback
export async function fetchNearbyBusStops(
  lat: number,
  lng: number,
  radiusMetres = 2000
): Promise<BusStop[]> {
  // Fallback stops sorted by real distance from user — always available
  const sortedFallback = FALLBACK_STOPS
    .map((s) => ({ ...s, distance: haversineMetres(lat, lng, s.lat, s.lng) }))
    .sort((a, b) => a.distance - b.distance);

  // Try backend first (cached, fast)
  const backendStops = await apiFetch<BusStop[]>(
    `/api/stops/nearby?lat=${lat}&lng=${lng}&radius=${radiusMetres}`
  );
  if (backendStops && backendStops.length > 0) {
    return mergeDedupe([...backendStops, ...sortedFallback]).slice(0, 15);
  }

  // Fall back to Overpass directly
  try {
    const query = `
      [out:json][timeout:10];
      (
        node["highway"="bus_stop"](around:${radiusMetres},${lat},${lng});
        node["amenity"="bus_station"](around:${radiusMetres},${lat},${lng});
        node["public_transport"="stop_position"]["bus"="yes"](around:${radiusMetres},${lat},${lng});
        node["public_transport"="platform"](around:${radiusMetres},${lat},${lng});
      );
      out body;
    `;
    const res = await fetch(OVERPASS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
    });
    const json = await res.json();
    const overpassStops: BusStop[] = (json.elements ?? [])
      .filter((el: any) => el.lat && el.lon)
      .map((el: any) => {
        const tags = el.tags ?? {};
        return {
          id: String(el.id),
          name: tags.name || tags["name:en"] || tags.ref || "Bus Stop",
          address: tags["addr:full"] || tags.operator || tags.network || "",
          lat: el.lat,
          lng: el.lon,
          distance: haversineMetres(lat, lng, el.lat, el.lon),
          routes: tags["route_ref"] ? tags["route_ref"].split(";").map((r: string) => r.trim()) : [],
        };
      });

    // Always merge with fallback so known stops are never missing
    return mergeDedupe([...overpassStops, ...sortedFallback]).slice(0, 15);
  } catch {
    return sortedFallback.slice(0, 15);
  }
}

// Check if a destination is within ~50km of user (city-level check)

const DEFAULT_CITY_COORDS = { lat: 11.0168, lng: 76.9558 };

// Works worldwide — falls back to Coimbatore city center when GPS is denied
export function isWithinCity(lat: number, lng: number, userLat = 0, userLng = 0): boolean {
  if (lat === 0 && lng === 0) return true;
  const originLat = userLat === 0 && userLng === 0 ? DEFAULT_CITY_COORDS.lat : userLat;
  const originLng = userLat === 0 && userLng === 0 ? DEFAULT_CITY_COORDS.lng : userLng;
  return haversineMetres(originLat, originLng, lat, lng) <= 50000;
}

// Geocode any place name worldwide using Nominatim (free, no key)
export async function geocodePlace(
  placeName: string
): Promise<{ lat: number; lng: number } | null> {
  try {
    const url =
      `${NOMINATIM_URL}/search?q=${encodeURIComponent(placeName)}` +
      `&format=json&limit=1`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Loop/1.0" },
    });
    const json = await res.json();
    if (!json || json.length === 0) return null;
    return { lat: parseFloat(json[0].lat), lng: parseFloat(json[0].lon) };
  } catch {
    return null;
  }
}

// Autocomplete — backend → Overpass → Nominatim → fallback filter
export async function autocompleteBusStop(
  input: string,
  lat: number,
  lng: number
): Promise<BusStop[]> {
  // Always include fallback matches so local stops are always findable
  const fallbackMatches = FALLBACK_STOPS
    .filter((s) => s.name.toLowerCase().includes(input.toLowerCase()))
    .map((s) => ({ ...s, distance: haversineMetres(lat, lng, s.lat, s.lng) }));

  const backendResults = await apiFetch<BusStop[]>(
    `/api/stops/search?q=${encodeURIComponent(input)}&lat=${lat}&lng=${lng}`
  );
  if (backendResults && backendResults.length > 0) {
    return mergeDedupe([...backendResults, ...fallbackMatches]);
  }

  try {
    const query = `
      [out:json][timeout:10];
      (
        node["highway"="bus_stop"]["name"~"${input}",i](around:50000,${lat},${lng});
        node["amenity"="bus_station"]["name"~"${input}",i](around:50000,${lat},${lng});
        node["public_transport"="platform"]["name"~"${input}",i](around:50000,${lat},${lng});
      );
      out body 10;
    `;
    const res = await fetch(OVERPASS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
    });
    const json = await res.json();
    const overpassResults: BusStop[] = (json.elements ?? [])
      .filter((el: any) => el.lat && el.lon && el.tags?.name)
      .map((el: any) => {
        const tags = el.tags ?? {};
        return {
          id: String(el.id),
          name: tags.name || tags["name:en"] || "Bus Stop",
          address: tags["addr:full"] || tags.operator || tags.network || "",
          lat: el.lat,
          lng: el.lon,
          distance: haversineMetres(lat, lng, el.lat, el.lon),
          routes: tags["route_ref"] ? tags["route_ref"].split(";").map((r: string) => r.trim()) : [],
        };
      });

    // Also try Nominatim for place names (catches areas like "Kuniyamuthur")
    const nominatimResults = await nominatimSearch(input, lat, lng);

    const merged = mergeDedupe([...overpassResults, ...nominatimResults, ...fallbackMatches]);
    return merged.length > 0 ? merged : fallbackMatches;
  } catch {
    return fallbackMatches;
  }
}

// Search Nominatim for place names and return as BusStop-like entries
async function nominatimSearch(input: string, lat: number, lng: number): Promise<BusStop[]> {
  try {
    const url = `${NOMINATIM_URL}/search?q=${encodeURIComponent(input + " Coimbatore")}` +
      `&format=json&limit=5&countrycodes=in`;
    const res = await fetch(url, { headers: { "User-Agent": "Loop/1.0" } });
    const json = await res.json();
    return (json ?? []).map((item: any, i: number) => ({
      id: `nom_${i}_${item.place_id}`,
      name: item.display_name.split(",")[0],
      address: item.display_name.split(",").slice(1, 3).join(",").trim(),
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      distance: haversineMetres(lat, lng, parseFloat(item.lat), parseFloat(item.lon)),
    }));
  } catch {
    return [];
  }
}

// Deduplicate by name (case-insensitive), keep closest
function mergeDedupe(stops: BusStop[]): BusStop[] {
  const seen = new Map<string, BusStop>();
  for (const s of stops) {
    const key = s.name.toLowerCase();
    const existing = seen.get(key);
    if (!existing || (s.distance ?? 0) < (existing.distance ?? 0)) {
      seen.set(key, s);
    }
  }
  return Array.from(seen.values()).sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
}

function haversineMetres(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

