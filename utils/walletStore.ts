import AsyncStorage from '@react-native-async-storage/async-storage';
import type { IntercityBusPoint, IntercityPassenger } from '@/types/intercity';

const WALLET_STORAGE_KEY = 'loop.wallet.state';
const BOOKINGS_STORAGE_KEY = 'loop.bookings.paid';

// Lightweight shared store with AsyncStorage persistence
type Listener = () => void;

const listeners = new Set<Listener>();
const bookingListeners = new Set<Listener>();

export type PaidBooking = {
  id: string;
  route: string;
  from: string;
  to: string;
  date: string;
  time: string;
  seat: string;
  fare: string;
  status: string;
  pnr: string;
  stops: number;
  tab: string;
  paidAt: string;
  txnRef: string;
  // Optional intercity ticket fields
  isIntercity?: boolean;
  operatorName?: string;
  busType?: string;
  busRegNo?: string;
  boardingPoint?: IntercityBusPoint;
  droppingPoint?: IntercityBusPoint;
  passengers?: IntercityPassenger[];
  conductorName?: string;
  conductorPhone?: string;
  departureIso?: string;
  arrivalTime?: string;
  duration?: string;
  insurance?: boolean;
  flexiTicket?: boolean;
  promoCode?: string;
  discount?: number;
  farePaidNumeric?: number;
  cancelledAt?: string;
  refundAmount?: number;
  paymentMethod?: 'Wallet' | 'UPI';
  travelDateIso?: string;
  contactPhone?: string;
  contactEmail?: string;
  liveTracking?: boolean;
};

let hydrated = false;

async function persistBookings(): Promise<void> {
  try {
    await AsyncStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookingStore.paid));
  } catch {
    // ignore persistence errors
  }
}

async function persistWallet(): Promise<void> {
  try {
    await AsyncStorage.setItem(
      WALLET_STORAGE_KEY,
      JSON.stringify({
        balance: walletStore.balance,
        linkedUpi: walletStore.linkedUpi,
        linkedName: walletStore.linkedName,
        pin: walletStore.pin,
      })
    );
  } catch {
    // ignore persistence errors
  }
}

export const bookingStore = {
  paid: [] as PaidBooking[],
  subscribe(fn: Listener) {
    bookingListeners.add(fn);
    return () => {
      bookingListeners.delete(fn);
    };
  },
  add(b: PaidBooking) {
    bookingStore.paid = [b, ...bookingStore.paid.filter((existing) => existing.pnr !== b.pnr)];
    bookingListeners.forEach((fn) => fn());
    void persistBookings();
  },
  has(id: string) {
    return bookingStore.paid.some((b) => b.id === id);
  },
  getByPnr(pnr: string): PaidBooking | undefined {
    return bookingStore.paid.find((b) => b.pnr === pnr);
  },
  cancelBooking(idOrPnr: string, refundAmount: number) {
    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    let found = false;
    bookingStore.paid = bookingStore.paid.map((b) => {
      if (b.id === idOrPnr || b.pnr === idOrPnr) {
        found = true;
        return {
          ...b,
          status: 'Cancelled',
          tab: 'Past',
          cancelledAt: now,
          refundAmount,
        };
      }
      return b;
    });
    if (found) {
      if (refundAmount > 0) {
        walletStore.credit(refundAmount);
      }
      bookingListeners.forEach((fn) => fn());
      void persistBookings();
    }
    return found;
  },
};

export const walletStore = {
  balance: 239,
  linkedUpi: 'knanthinik2006@oksbi',
  linkedName: 'Google Pay',
  pin: '1234',

  subscribe(fn: Listener) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  deduct(amount: number) {
    walletStore.balance = Math.max(0, Math.round((walletStore.balance - amount) * 100) / 100);
    listeners.forEach((fn) => fn());
    void persistWallet();
  },

  credit(amount: number) {
    walletStore.balance = Math.round((walletStore.balance + amount) * 100) / 100;
    listeners.forEach((fn) => fn());
    void persistWallet();
  },

  setLinkedUpi(upi: string, name: string) {
    walletStore.linkedUpi = upi;
    walletStore.linkedName = name;
    listeners.forEach((fn) => fn());
    void persistWallet();
  },

  setPin(pin: string) {
    walletStore.pin = pin;
    listeners.forEach((fn) => fn());
    void persistWallet();
  },

  verifyPin(pin: string) {
    return walletStore.pin !== '' && walletStore.pin === pin;
  },

  hasPin() {
    return walletStore.pin !== '';
  },
};

export async function hydrateStores(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const [rawWallet, rawBookings] = await Promise.all([
      AsyncStorage.getItem(WALLET_STORAGE_KEY),
      AsyncStorage.getItem(BOOKINGS_STORAGE_KEY),
    ]);
    if (rawWallet) {
      const parsed = JSON.parse(rawWallet) as Partial<{
        balance: number;
        linkedUpi: string;
        linkedName: string;
        pin: string;
      }>;
      if (typeof parsed.balance === 'number' && !Number.isNaN(parsed.balance)) {
        walletStore.balance = parsed.balance;
      }
      if (typeof parsed.linkedUpi === 'string') walletStore.linkedUpi = parsed.linkedUpi;
      if (typeof parsed.linkedName === 'string') walletStore.linkedName = parsed.linkedName;
      if (typeof parsed.pin === 'string') walletStore.pin = parsed.pin;
      listeners.forEach((fn) => fn());
    }
    if (rawBookings) {
      const parsed = JSON.parse(rawBookings) as unknown;
      if (Array.isArray(parsed)) {
        bookingStore.paid = parsed as PaidBooking[];
        bookingListeners.forEach((fn) => fn());
      }
    }
  } catch {
    // ignore storage read errors
  }
}
