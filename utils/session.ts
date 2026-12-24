import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  apiRequest,
  configureAuthTransport,
  getClientPlatform,
  readBrowserCookie,
  type ApiResult,
} from './api';

export type UserRole = 'PASSENGER' | 'AGENCY' | 'ADMIN';

export type AuthUser = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  preferredLanguage: 'en' | 'ta' | string;
  gender: string;
  phoneVerified: boolean;
  emailVerified: boolean;
  roles: UserRole[];
  createdAt?: string;
};

export type AgencySummary = {
  agencyId: string;
  name: string;
  registrationNumber: string;
  contactPhone: string;
  contactEmail: string;
  city: string;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUIRED' | 'SUSPENDED' | string;
  femaleAdjacentPolicyEnabled: boolean;
  memberRole: string;
  reviewNotes: string | null;
  createdAt: string;
};

export type AuthPayload = {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  refreshToken?: string | null;
  user: AuthUser;
};

export type OtpRequestPayload = {
  maskedPhone: string;
  expiresAt: string;
  resendCooldownSeconds: number;
  deliveryMode: string;
  devOtpHint?: string | null;
};

export type AdminOverviewPayload = {
  totalUsers: number;
  activeUsers: number;
  totalAgencies: number;
  pendingAgencies: number;
  approvedAgencies: number;
  pendingApprovalRequests: number;
};

export type AppSession = {
  isGuest: boolean;
  isAuthenticated: boolean;
  authMode: 'guest' | 'demo' | 'authenticated';
  phone?: string;
  user?: AuthUser | null;
  agency?: AgencySummary | null;
  sessionExpiredReason?: string | null;
};

const SESSION_META_STORAGE_KEY = 'loop.demo.session';
const NATIVE_REFRESH_KEY = 'loop.auth.refresh_token';

type Listener = () => void;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((fn) => fn());
}

// Access tokens are kept exclusively in memory across platforms.
let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;
let hydrated = false;
let currentSession: AppSession = {
  isGuest: true,
  isAuthenticated: false,
  authMode: 'guest',
  user: null,
  agency: null,
  sessionExpiredReason: null,
};

async function readNativeRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    const SecureStore = await import('expo-secure-store');
    return await SecureStore.getItemAsync(NATIVE_REFRESH_KEY);
  } catch {
    return null;
  }
}

async function writeNativeRefreshToken(token: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(NATIVE_REFRESH_KEY, token);
  } catch {
    // SecureStore unavailable in mocked environments
  }
}

async function clearNativeRefreshToken(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.deleteItemAsync(NATIVE_REFRESH_KEY);
  } catch {
    // SecureStore unavailable in mocked environments
  }
}

type PersistedMeta = {
  isGuest?: boolean;
  authMode?: 'guest' | 'demo' | 'authenticated';
  phone?: string;
  hasBackendSession?: boolean;
};

async function saveMeta(meta: PersistedMeta): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage persistence errors
  }
}

async function readMeta(): Promise<PersistedMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_META_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedMeta;
  } catch {
    return null;
  }
}

function normalizeRoles(user: AuthUser): UserRole[] {
  return Array.isArray(user.roles) ? user.roles : ['PASSENGER'];
}

async function applyAuthPayload(payload: AuthPayload): Promise<AppSession> {
  inMemoryAccessToken = payload.accessToken;
  const user: AuthUser = { ...payload.user, roles: normalizeRoles(payload.user) };

  if (getClientPlatform() === 'native' && payload.refreshToken) {
    await writeNativeRefreshToken(payload.refreshToken);
  }

  await saveMeta({
    isGuest: false,
    authMode: 'authenticated',
    phone: user.phone ?? undefined,
    hasBackendSession: true,
  });

  currentSession = {
    isGuest: false,
    isAuthenticated: true,
    authMode: 'authenticated',
    phone: user.phone ?? undefined,
    user,
    agency: currentSession.agency ?? null,
    sessionExpiredReason: null,
  };

  if (user.roles.includes('AGENCY')) {
    const agencyRes = await apiRequest<AgencySummary>('/api/v1/agencies/me');
    if (agencyRes.ok) {
      currentSession = { ...currentSession, agency: agencyRes.data };
    }
  } else {
    currentSession = { ...currentSession, agency: null };
  }

  emit();
  return currentSession;
}

async function resetToGuest(reason?: string | null): Promise<AppSession> {
  inMemoryAccessToken = null;
  await clearNativeRefreshToken();
  await saveMeta({ isGuest: true, authMode: 'guest', hasBackendSession: false });
  currentSession = {
    isGuest: true,
    isAuthenticated: false,
    authMode: 'guest',
    phone: undefined,
    user: null,
    agency: null,
    sessionExpiredReason: reason ?? null,
  };
  emit();
  return currentSession;
}

async function executeTokenRefresh(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const platform = getClientPlatform();
    const nativeRefresh = platform === 'native' ? await readNativeRefreshToken() : null;
    if (platform === 'native' && !nativeRefresh) {
      return false;
    }

    const res = await apiRequest<AuthPayload>('/api/v1/auth/refresh', {
      method: 'POST',
      skipAuth: true,
      body: platform === 'native' ? JSON.stringify({ refreshToken: nativeRefresh }) : undefined,
      timeoutMs: 3000,
    });

    if (res.ok) {
      await applyAuthPayload(res.data);
      return true;
    }

    if (res.status === 401 || res.status === 403) {
      await resetToGuest('Your session has expired. Please sign in again.');
    }
    return false;
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

configureAuthTransport({
  getAccessToken: () => inMemoryAccessToken,
  refreshAccessToken: executeTokenRefresh,
  onUnauthorized: () => {
    void resetToGuest('Your session has expired. Please sign in again.');
  },
});

export async function hydrateSession(): Promise<AppSession> {
  if (hydrated) return currentSession;
  hydrated = true;

  const meta = await readMeta();
  const hasWebCookieHint = Platform.OS === 'web' && Boolean(readBrowserCookie('XSRF-TOKEN'));
  const hasNativeRefresh = Platform.OS !== 'web' ? Boolean(await readNativeRefreshToken()) : false;

  if (meta?.hasBackendSession || hasWebCookieHint || hasNativeRefresh) {
    const refreshed = await executeTokenRefresh();
    if (refreshed) {
      return currentSession;
    }
  }

  if (meta && meta.isGuest === false && meta.authMode === 'demo') {
    currentSession = {
      isGuest: false,
      isAuthenticated: false,
      authMode: 'demo',
      phone: meta.phone,
      user: null,
      agency: null,
      sessionExpiredReason: null,
    };
    emit();
    return currentSession;
  }

  currentSession = {
    isGuest: true,
    isAuthenticated: false,
    authMode: 'guest',
    user: null,
    agency: null,
    sessionExpiredReason: null,
  };
  emit();
  return currentSession;
}

export function getHomeRouteForRoles(roles?: UserRole[] | null): '/choose' | '/agency' | '/admin' {
  if (!roles || roles.length === 0) return '/choose';
  if (roles.includes('ADMIN')) return '/admin';
  if (roles.includes('AGENCY')) return '/agency';
  return '/choose';
}

export const sessionStore = {
  getSession: () => currentSession,

  subscribe: (fn: Listener) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  hasRole: (role: UserRole): boolean => Boolean(currentSession.user?.roles?.includes(role)),

  getPrimaryRoute: (): '/choose' | '/agency' | '/admin' =>
    getHomeRouteForRoles(currentSession.user?.roles),

  clearExpiredNotice: () => {
    if (currentSession.sessionExpiredReason) {
      currentSession = { ...currentSession, sessionExpiredReason: null };
      emit();
    }
  },

  async setGuest() {
    hydrated = true;
    await resetToGuest(null);
  },

  async setDemoPhoneSignedIn(phone: string) {
    hydrated = true;
    inMemoryAccessToken = null;
    await clearNativeRefreshToken();
    const cleanedPhone = phone.trim();
    await saveMeta({
      isGuest: false,
      authMode: 'demo',
      phone: cleanedPhone,
      hasBackendSession: false,
    });
    currentSession = {
      isGuest: false,
      isAuthenticated: false,
      authMode: 'demo',
      phone: cleanedPhone,
      user: null,
      agency: null,
      sessionExpiredReason: null,
    };
    emit();
  },

  async registerPassenger(input: {
    fullName: string;
    email?: string;
    phone?: string;
    password: string;
    preferredLanguage: 'en' | 'ta';
  }): Promise<ApiResult<AuthPayload>> {
    const res = await apiRequest<AuthPayload>('/api/v1/auth/register', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(input),
    });
    if (res.ok) {
      await applyAuthPayload(res.data);
    }
    return res;
  },

  async loginWithPassword(input: {
    identifier: string;
    password: string;
  }): Promise<ApiResult<AuthPayload>> {
    const res = await apiRequest<AuthPayload>('/api/v1/auth/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(input),
    });
    if (res.ok) {
      await applyAuthPayload(res.data);
    }
    return res;
  },

  async requestPhoneOtp(phone: string): Promise<ApiResult<OtpRequestPayload>> {
    return apiRequest<OtpRequestPayload>('/api/v1/auth/otp/request', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ phone }),
    });
  },

  async verifyPhoneOtp(input: {
    phone: string;
    otp: string;
    fullName?: string;
    preferredLanguage: 'en' | 'ta';
  }): Promise<ApiResult<AuthPayload>> {
    const res = await apiRequest<AuthPayload>('/api/v1/auth/otp/verify', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(input),
    });
    if (res.ok) {
      await applyAuthPayload(res.data);
    }
    return res;
  },

  async registerAgency(input: {
    ownerFullName: string;
    ownerEmail: string;
    ownerPhone: string;
    password: string;
    agencyName: string;
    registrationNumber: string;
    city: string;
    preferredLanguage: 'en' | 'ta';
    femaleAdjacentPolicyEnabled?: boolean;
  }): Promise<ApiResult<AuthPayload>> {
    const res = await apiRequest<AuthPayload>('/api/v1/agencies/register', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify(input),
    });
    if (res.ok) {
      await applyAuthPayload(res.data);
    }
    return res;
  },

  async fetchProfile(): Promise<ApiResult<AuthUser>> {
    const res = await apiRequest<AuthUser>('/api/v1/users/me');
    if (res.ok && currentSession.isAuthenticated) {
      currentSession = {
        ...currentSession,
        user: { ...res.data, roles: normalizeRoles(res.data) },
      };
      emit();
    }
    return res;
  },

  async updateProfile(input: {
    fullName?: string;
    gender?: 'MALE' | 'FEMALE' | 'OTHER' | 'UNSPECIFIED';
    preferredLanguage?: 'en' | 'ta';
  }): Promise<ApiResult<AuthUser>> {
    const res = await apiRequest<AuthUser>('/api/v1/users/me', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    if (res.ok && currentSession.isAuthenticated) {
      currentSession = {
        ...currentSession,
        user: { ...res.data, roles: normalizeRoles(res.data) },
      };
      emit();
    }
    return res;
  },

  async fetchMyAgency(): Promise<ApiResult<AgencySummary>> {
    const res = await apiRequest<AgencySummary>('/api/v1/agencies/me');
    if (res.ok) {
      currentSession = { ...currentSession, agency: res.data };
      emit();
    }
    return res;
  },

  async fetchAdminOverview(): Promise<ApiResult<AdminOverviewPayload>> {
    return apiRequest<AdminOverviewPayload>('/api/v1/admin/overview');
  },

  async logout(): Promise<void> {
    const platform = getClientPlatform();
    const nativeRefresh = platform === 'native' ? await readNativeRefreshToken() : null;
    await apiRequest('/api/v1/auth/logout', {
      method: 'POST',
      skipAuth: false,
      body: platform === 'native' && nativeRefresh ? JSON.stringify({ refreshToken: nativeRefresh }) : undefined,
      timeoutMs: 2500,
    });
    hydrated = true;
    await resetToGuest(null);
  },
};
