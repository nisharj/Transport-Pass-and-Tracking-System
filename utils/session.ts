import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_STORAGE_KEY = 'loop.demo.session';

export type DemoSession = {
  isGuest: boolean;
  phone: string | null;
};

type Listener = () => void;

const sessionListeners = new Set<Listener>();
let currentSession: DemoSession = { isGuest: true, phone: null };
let hydrated = false;
let hydratePromise: Promise<DemoSession> | null = null;

function notify() {
  sessionListeners.forEach((fn) => fn());
}

async function persistSession(next: DemoSession): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failures
  }
}

export const sessionStore = {
  getSession(): DemoSession {
    return currentSession;
  },
  subscribe(fn: Listener) {
    sessionListeners.add(fn);
    return () => {
      sessionListeners.delete(fn);
    };
  },
  async setGuest(): Promise<void> {
    currentSession = { isGuest: true, phone: null };
    hydrated = true;
    notify();
    await persistSession(currentSession);
  },
  async setDemoPhoneSignedIn(phone: string): Promise<void> {
    currentSession = { isGuest: false, phone: phone.trim() || null };
    hydrated = true;
    notify();
    await persistSession(currentSession);
  },
};

export async function hydrateSession(): Promise<DemoSession> {
  if (hydrated) return currentSession;
  if (hydratePromise) return hydratePromise;
  hydratePromise = (async () => {
    try {
      const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DemoSession>;
        currentSession = {
          isGuest: parsed.isGuest !== false,
          phone: typeof parsed.phone === 'string' ? parsed.phone : null,
        };
      }
      hydrated = true;
      notify();
      return currentSession;
    } catch {
      hydrated = true;
      return currentSession;
    }
  })();
  return hydratePromise;
}
