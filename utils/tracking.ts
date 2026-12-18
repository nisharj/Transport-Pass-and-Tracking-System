import { API_BASE, apiFetch } from "./api";

export type LiveBus = {
  busId: string;
  routeNo: string;
  routeName: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  status: string;
  occupancy: string;
  nextStop: string;
  via?: string;
  distance?: string;
  updatedAt: number;
};

// Fetch live buses near a location (REST polling)
export async function fetchLiveBusesNearby(
  lat: number,
  lng: number,
  radiusMetres = 3000
): Promise<LiveBus[]> {
  return (
    (await apiFetch<LiveBus[]>(
      `/api/buses/nearby?lat=${lat}&lng=${lng}&radius=${radiusMetres}`
    )) ?? []
  );
}

// Fetch live buses on a specific route
export async function fetchLiveBusesByRoute(routeNo: string): Promise<LiveBus[]> {
  return (await apiFetch<LiveBus[]>(`/api/buses/route/${encodeURIComponent(routeNo)}`)) ?? [];
}

// Driver: push GPS location to backend
export async function pushDriverLocation(payload: {
  busId: string;
  routeNo: string;
  routeName?: string;
  lat: number;
  lng: number;
  speed?: number;
  heading?: number;
  status?: string;
  occupancy?: string;
  nextStop?: string;
}): Promise<LiveBus | null> {
  return apiFetch<LiveBus>("/api/buses/location", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// WebSocket subscription for real-time updates
// Returns an unsubscribe function
export function subscribeLiveBus(
  routeNo: string | "all",
  onMessage: (bus: LiveBus) => void
): () => void {
  const topic = routeNo === "all" ? "/topic/live" : `/topic/bus/${routeNo}`;
  const wsUrl = API_BASE.replace("http", "ws") + "/ws/websocket";

  let ws: WebSocket | null = null;
  let closed = false;

  function connect() {
    if (closed) return;
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      // STOMP CONNECT frame
      ws?.send("CONNECT\naccept-version:1.2\nheart-beat:0,0\n\n\0");
    };

    ws.onmessage = (event) => {
      const data = event.data as string;
      // STOMP CONNECTED — subscribe to topic
      if (data.startsWith("CONNECTED")) {
        ws?.send(`SUBSCRIBE\nid:sub-0\ndestination:${topic}\n\n\0`);
        return;
      }
      // STOMP MESSAGE — parse body
      if (data.startsWith("MESSAGE")) {
        const body = data.split("\n\n")[1]?.replace("\0", "");
        if (body) {
          try { onMessage(JSON.parse(body)); } catch {}
        }
      }
    };

    ws.onclose = () => {
      if (!closed) setTimeout(connect, 3000); // reconnect
    };
  }

  connect();

  return () => {
    closed = true;
    ws?.close();
  };
}
