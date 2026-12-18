import type { ReactNode } from 'react';

export type DesktopBus = {
  id: string;
  route: string;
  title: string;
  destination: string;
  via?: string;
  time?: string;
  status?: string;
};

export type DashboardProps = {
  planner: ReactNode;
  intercity: ReactNode;
  buses: DesktopBus[];
  destination?: string;
  onBus: (bus: DesktopBus) => void;
  onSafety: () => void;
  onMenu: () => void;
};

export function DesktopNav() { return null; }
export function DesktopDashboard(_props: DashboardProps) { return null; }
