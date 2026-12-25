import { apiRequest, type ApiResult } from './api';

export type ApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CORRECTION_REQUIRED'
  | 'SUSPENDED';

export type ApprovalEntityType = 'AGENCY' | 'VEHICLE' | 'ROUTE';

export interface VehicleSeatRecord {
  id: string;
  seatCode: string;
  deck: 'LOWER' | 'UPPER';
  rowIndex: number;
  colIndex: number;
  seatKind: 'SEATER' | 'SLEEPER';
  window: boolean;
  basePriceDelta: number;
  adjacentSeatCode: string | null;
}

export interface VehicleRecord {
  id: string;
  agencyId: string;
  agencyName: string;
  registrationNo: string;
  busType: string;
  layoutType: '1+2' | '2+2' | string;
  hasUpperDeck: boolean;
  totalCapacity: number;
  amenities: string[];
  documentsRef: string | null;
  approvalStatus: ApprovalStatus;
  reviewNotes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  seats: VehicleSeatRecord[];
}

export interface DriverRecord {
  id: string;
  agencyId: string;
  fullName: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RouteStopRecord {
  id?: string;
  stopOrder: number;
  stopName: string;
  landmark?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  offsetMins: number;
  stopRole: 'BOARDING' | 'DROPPING' | 'BOTH' | string;
}

export interface RouteRecord {
  id: string;
  agencyId: string;
  agencyName: string;
  routeCode: string;
  originCity: string;
  destinationCity: string;
  routeType: 'LOCAL' | 'INTERCITY' | string;
  distanceKm: number;
  estimatedDurationMins: number;
  baseFare: number;
  polylineGeojson: string | null;
  approvalStatus: ApprovalStatus;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
  stops: RouteStopRecord[];
}

export interface AgencyTripRecord {
  id: string;
  agencyId: string;
  agencyName: string;
  routeId: string;
  routeCode: string;
  originCity: string;
  destinationCity: string;
  vehicleId: string;
  vehicleRegNo: string;
  busType: string;
  driverId: string | null;
  driverName: string | null;
  scheduledDepartureAt: string;
  revisedDepartureAt: string | null;
  delayReason: string | null;
  status: string;
  baseFare: number;
  totalSeats: number;
  availableSeats: number;
  bookedSeats: number;
  createdAt: string;
}

export interface AgencyBookingRecord {
  id: string;
  pnr: string;
  tripId: string;
  agencyName: string;
  routeCode: string;
  originCity: string;
  destinationCity: string;
  passengerName: string;
  contactPhone: string;
  status: string;
  totalAmount: number;
  currency: string;
  createdAt: string;
}

export interface AgencyStatsRecord {
  agencyStatus: ApprovalStatus;
  totalVehicles: number;
  approvedVehicles: number;
  totalDrivers: number;
  activeDrivers: number;
  totalRoutes: number;
  approvedRoutes: number;
  totalTrips: number;
  activeTrips: number;
  totalBookings: number;
  confirmedRevenue: number;
}

export interface ApprovalRequestRecord {
  id: string;
  agencyId: string;
  agencyName: string;
  entityType: ApprovalEntityType;
  entityId: string;
  entityLabel: string;
  entityStatus: ApprovalStatus;
  status: ApprovalStatus;
  submittedByName: string;
  reviewedByName: string | null;
  reviewNotes: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface AdminAgencyRecord {
  id: string;
  name: string;
  registrationNumber: string;
  contactPhone: string;
  contactEmail: string;
  city: string;
  approvalStatus: ApprovalStatus;
  femaleAdjacentPolicyEnabled: boolean;
  reviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserRecord {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  status: string;
  roles: string[];
  createdAt: string;
}

export interface AdminAuditLogRecord {
  id: string;
  actorUserId: string;
  actorName: string;
  agencyId: string | null;
  agencyName: string | null;
  entityType: string;
  entityId: string;
  action: string;
  previousStatus: string | null;
  newStatus: string | null;
  notes: string | null;
  createdAt: string;
}

export interface VehiclePayload {
  registrationNo: string;
  busType: string;
  layoutType: '1+2' | '2+2';
  hasUpperDeck: boolean;
  totalCapacity: number;
  amenities: string[];
  documentsRef?: string | null;
  active?: boolean;
  resubmit?: boolean;
}

export interface DriverPayload {
  fullName: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry?: string | null;
  active?: boolean;
}

export interface RoutePayload {
  routeCode: string;
  originCity: string;
  destinationCity: string;
  routeType: 'LOCAL' | 'INTERCITY';
  distanceKm: number;
  estimatedDurationMins: number;
  baseFare: number;
  resubmit?: boolean;
  stops: RouteStopRecord[];
}

export interface TripCreatePayload {
  routeId: string;
  vehicleId: string;
  driverId: string;
  scheduledDepartureAt: string;
  baseFare?: number;
}

export const agencyOpsApi = {
  getStats: (): Promise<ApiResult<AgencyStatsRecord>> => apiRequest('/api/v1/agency/stats'),
  updateProfile: (payload: {
    name: string;
    contactPhone: string;
    contactEmail: string;
    city: string;
    femaleAdjacentPolicyEnabled: boolean;
    resubmit?: boolean;
  }) => apiRequest('/api/v1/agency/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  listApprovals: (): Promise<ApiResult<ApprovalRequestRecord[]>> => apiRequest('/api/v1/agency/approvals'),
  listVehicles: (): Promise<ApiResult<VehicleRecord[]>> => apiRequest('/api/v1/agency/vehicles'),
  createVehicle: (payload: VehiclePayload): Promise<ApiResult<VehicleRecord>> =>
    apiRequest('/api/v1/agency/vehicles', { method: 'POST', body: JSON.stringify(payload) }),
  updateVehicle: (id: string, payload: VehiclePayload): Promise<ApiResult<VehicleRecord>> =>
    apiRequest(`/api/v1/agency/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  listDrivers: (): Promise<ApiResult<DriverRecord[]>> => apiRequest('/api/v1/agency/drivers'),
  createDriver: (payload: DriverPayload): Promise<ApiResult<DriverRecord>> =>
    apiRequest('/api/v1/agency/drivers', { method: 'POST', body: JSON.stringify(payload) }),
  updateDriver: (id: string, payload: DriverPayload): Promise<ApiResult<DriverRecord>> =>
    apiRequest(`/api/v1/agency/drivers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  listRoutes: (): Promise<ApiResult<RouteRecord[]>> => apiRequest('/api/v1/agency/routes'),
  createRoute: (payload: RoutePayload): Promise<ApiResult<RouteRecord>> =>
    apiRequest('/api/v1/agency/routes', { method: 'POST', body: JSON.stringify(payload) }),
  updateRoute: (id: string, payload: RoutePayload): Promise<ApiResult<RouteRecord>> =>
    apiRequest(`/api/v1/agency/routes/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  listTrips: (): Promise<ApiResult<AgencyTripRecord[]>> => apiRequest('/api/v1/agency/trips'),
  createTrip: (payload: TripCreatePayload): Promise<ApiResult<AgencyTripRecord>> =>
    apiRequest('/api/v1/agency/trips', { method: 'POST', body: JSON.stringify(payload) }),
  updateTrip: (
    id: string,
    payload: { driverId?: string; revisedDepartureAt?: string; delayReason?: string; status?: string }
  ): Promise<ApiResult<AgencyTripRecord>> =>
    apiRequest(`/api/v1/agency/trips/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  listBookings: (): Promise<ApiResult<AgencyBookingRecord[]>> => apiRequest('/api/v1/agency/bookings'),
};

export const adminOpsApi = {
  listApprovals: (status?: string, entityType?: string): Promise<ApiResult<ApprovalRequestRecord[]>> => {
    const qs = new URLSearchParams();
    if (status && status !== 'ALL') qs.set('status', status);
    if (entityType && entityType !== 'ALL') qs.set('entityType', entityType);
    const query = qs.toString();
    return apiRequest(`/api/v1/admin/approvals${query ? `?${query}` : ''}`);
  },
  approve: (id: string, notes?: string): Promise<ApiResult<ApprovalRequestRecord>> =>
    apiRequest(`/api/v1/admin/approvals/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ notes: notes || undefined }),
    }),
  reject: (id: string, reason: string): Promise<ApiResult<ApprovalRequestRecord>> =>
    apiRequest(`/api/v1/admin/approvals/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  requestCorrections: (id: string, reason: string): Promise<ApiResult<ApprovalRequestRecord>> =>
    apiRequest(`/api/v1/admin/approvals/${id}/request-corrections`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  suspendEntity: (entityType: ApprovalEntityType, id: string, reason: string): Promise<ApiResult<AdminAuditLogRecord>> =>
    apiRequest(`/api/v1/admin/entities/${entityType}/${id}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  reactivateEntity: (entityType: ApprovalEntityType, id: string, notes?: string): Promise<ApiResult<AdminAuditLogRecord>> =>
    apiRequest(`/api/v1/admin/entities/${entityType}/${id}/reactivate`, {
      method: 'POST',
      body: JSON.stringify({ notes: notes || undefined }),
    }),
  listAgencies: (): Promise<ApiResult<AdminAgencyRecord[]>> => apiRequest('/api/v1/admin/agencies'),
  listVehicles: (): Promise<ApiResult<VehicleRecord[]>> => apiRequest('/api/v1/admin/vehicles'),
  listRoutes: (): Promise<ApiResult<RouteRecord[]>> => apiRequest('/api/v1/admin/routes'),
  listTrips: (): Promise<ApiResult<AgencyTripRecord[]>> => apiRequest('/api/v1/admin/trips'),
  listBookings: (): Promise<ApiResult<AgencyBookingRecord[]>> => apiRequest('/api/v1/admin/bookings'),
  listUsers: (): Promise<ApiResult<AdminUserRecord[]>> => apiRequest('/api/v1/admin/users'),
  listAuditLogs: (): Promise<ApiResult<AdminAuditLogRecord[]>> => apiRequest('/api/v1/admin/audit-logs'),
};
