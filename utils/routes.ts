import { API_BASE } from "./api";

export type AdminRoute = {
  id: string;
  route: string;
  title: string;
  destination: string;
  via: string;
  time: string;
  distance: string;
  timeColor: string;
  eta: string;
  status: "On Time" | "Delayed" | "Cancelled";
  stops: number;
  occupancy: "Low" | "Medium" | "High";
  addedAt: string;
};

export async function loadRoutes(): Promise<AdminRoute[]> {
  try {
    const res = await fetch(`${API_BASE}/api/routes`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.map((r: any) => ({ ...r, id: String(r.id) }));
  } catch {
    return [];
  }
}
