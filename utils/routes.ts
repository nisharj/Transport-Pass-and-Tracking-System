import { apiFetch } from './api';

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
  status: 'On Time' | 'Delayed' | 'Cancelled';
  stops: number;
  occupancy: 'Low' | 'Medium' | 'High';
  addedAt: string;
};

export async function loadRoutes(): Promise<AdminRoute[]> {
  const data = await apiFetch<AdminRoute[]>('/api/routes');
  if (!data || !Array.isArray(data)) return [];
  return data.map((r) => ({ ...r, id: String(r.id) }));
}
