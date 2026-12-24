import AsyncStorage from '@react-native-async-storage/async-storage';
import type { IntercityBusPoint, IntercityPassenger } from '@/types/intercity';

const WALLET_STORAGE_KEY = 'loop.wallet.state';
const BOOKINGS_STORAGE_KEY = 'loop.bookings.paid';
const TRANSACTIONS_STORAGE_KEY = 'loop.wallet.transactions';

export const DEMO_INITIAL_BALANCE = 239;
export const DEMO_DEFAULT_PIN = '1234';
export const DEFAULT_DEMO_UPI =
  process.env.EXPO_PUBLIC_DEMO_UPI_ID?.trim() || 'demo-merchant@loop.test';
const LEGACY_PERSONAL_UPI = 'knanthinik2006@oksbi';

// Lightweight shared store with AsyncStorage persistence
type Listener = () => void;

const listeners = new Set<Listener>();
const bookingListeners = new Set<Listener>();

export type WalletLedgerEntry = {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
  type: 'credit' | 'debit';
  date: string;
  icon: 'bus' | 'wallet' | 'gift' | 'people' | 'refresh-circle';
  reference?: string;
};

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
let hydratePromise: Promise<void> | null = null;

function notifyWallet() {
  listeners.forEach((fn) => fn());
}

function notifyBookings() {
  bookingListeners.forEach((fn) => fn());
}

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
    await AsyncStorage.setItem(
      TRANSACTIONS_STORAGE_KEY,
      JSON.stringify(walletStore.transactions)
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
    notifyBookings();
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
    let cancelledTarget: PaidBooking | null = null;
    bookingStore.paid = bookingStore.paid.map((b) => {
      if ((b.id === idOrPnr || b.pnr === idOrPnr) && b.status !== 'Cancelled') {
        cancelledTarget = {
          ...b,
          status: 'Cancelled',
          tab: 'Past',
          cancelledAt: now,
          refundAmount,
        };
        return cancelledTarget;
      }
      return b;
    });
    if (cancelledTarget) {
      const target = cancelledTarget as PaidBooking;
      if (refundAmount > 0) {
        walletStore.credit(refundAmount, {
          title: `Refund — ${target.operatorName ?? target.route}`,
          subtitle: `${target.from} → ${target.to} · PNR ${target.pnr}`,
          icon: 'refresh-circle',
          reference: target.pnr,
        });
      }
      notifyBookings();
      void persistBookings();
      return true;
    }
    return false;
  },
};

export const walletStore = {
  balance: DEMO_INITIAL_BALANCE,
  linkedUpi: DEFAULT_DEMO_UPI,
  linkedName: 'Demo UPI (Disabled)',
  pin: DEMO_DEFAULT_PIN,
  transactions: [] as WalletLedgerEntry[],

  subscribe(fn: Listener) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  deduct(
    amount: number,
    meta?: { title: string; subtitle: string; icon?: WalletLedgerEntry['icon']; reference?: string }
  ): boolean {
    if (!Number.isFinite(amount) || amount <= 0 || walletStore.balance < amount) {
      return false;
    }
    walletStore.balance = Math.max(0, Math.round((walletStore.balance - amount) * 100) / 100);
    if (meta) {
      const nowLabel = new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
      const entry: WalletLedgerEntry = {
        id: `WTX_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: meta.title,
        subtitle: meta.subtitle,
        amount,
        type: 'debit',
        date: nowLabel,
        icon: meta.icon ?? 'bus',
        reference: meta.reference,
      };
      walletStore.transactions = [entry, ...walletStore.transactions].slice(0, 50);
    }
    notifyWallet();
    void persistWallet();
    return true;
  },

  credit(
    amount: number,
    meta?: { title: string; subtitle: string; icon?: WalletLedgerEntry['icon']; reference?: string }
  ) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    walletStore.balance = Math.round((walletStore.balance + amount) * 100) / 100;
    if (meta) {
      const nowLabel = new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
      const entry: WalletLedgerEntry = {
        id: `WTX_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: meta.title,
        subtitle: meta.subtitle,
        amount,
        type: 'credit',
        date: nowLabel,
        icon: meta.icon ?? 'wallet',
        reference: meta.reference,
      };
      walletStore.transactions = [entry, ...walletStore.transactions].slice(0, 50);
    }
    notifyWallet();
    void persistWallet();
  },

  payBookingFromWallet(
    amount: number,
    booking: PaidBooking
  ): { ok: true; booking: PaidBooking } | { ok: false; reason: 'invalid_amount' | 'insufficient_balance' | 'commit_failed' } {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, reason: 'invalid_amount' };
    }
    if (walletStore.balance < amount) {
      return { ok: false, reason: 'insufficient_balance' };
    }
    const previousBalance = walletStore.balance;
    const previousTransactions = walletStore.transactions;
    const deducted = walletStore.deduct(amount, {
      title: `Bus Fare — ${booking.operatorName ?? booking.route}`,
      subtitle: `${booking.from} → ${booking.to} · PNR ${booking.pnr}`,
      icon: 'bus',
      reference: booking.pnr,
    });
    if (!deducted) {
      return { ok: false, reason: 'insufficient_balance' };
    }
    try {
      bookingStore.add(booking);
      return { ok: true, booking };
    } catch {
      walletStore.balance = previousBalance;
      walletStore.transactions = previousTransactions;
      notifyWallet();
      void persistWallet();
      return { ok: false, reason: 'commit_failed' };
    }
  },

  setLinkedUpi(upi: string, name: string) {
    walletStore.linkedUpi = upi;
    walletStore.linkedName = name;
    notifyWallet();
    void persistWallet();
  },

  setPin(pin: string) {
    walletStore.pin = pin;
    notifyWallet();
    void persistWallet();
  },

  verifyPin(pin: string) {
    return walletStore.pin !== '' && walletStore.pin === pin;
  },

  hasPin() {
    return walletStore.pin !== '';
  },

  async resetDemoFixture(): Promise<void> {
    walletStore.balance = DEMO_INITIAL_BALANCE;
    walletStore.linkedUpi = DEFAULT_DEMO_UPI;
    walletStore.linkedName = 'Demo UPI (Disabled)';
    walletStore.pin = DEMO_DEFAULT_PIN;
    walletStore.transactions = [];
    bookingStore.paid = [];
    notifyWallet();
    notifyBookings();
    await Promise.all([persistWallet(), persistBookings()]);
  },
};

export async function hydrateStores(): Promise<void> {
  if (hydrated) return;
  if (hydratePromise) return hydratePromise;
  hydratePromise = (async () => {
    try {
      const [rawWallet, rawBookings, rawTransactions] = await Promise.all([
        AsyncStorage.getItem(WALLET_STORAGE_KEY),
        AsyncStorage.getItem(BOOKINGS_STORAGE_KEY),
        AsyncStorage.getItem(TRANSACTIONS_STORAGE_KEY),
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
        if (typeof parsed.linkedUpi === 'string' && parsed.linkedUpi !== LEGACY_PERSONAL_UPI) {
          walletStore.linkedUpi = parsed.linkedUpi;
        }
        if (typeof parsed.linkedName === 'string') walletStore.linkedName = parsed.linkedName;
        if (typeof parsed.pin === 'string') walletStore.pin = parsed.pin;
      }
      if (rawTransactions) {
        const parsedTx = JSON.parse(rawTransactions) as unknown;
        if (Array.isArray(parsedTx)) {
          walletStore.transactions = parsedTx as WalletLedgerEntry[];
        }
      }
      if (rawBookings) {
        const parsed = JSON.parse(rawBookings) as unknown;
        if (Array.isArray(parsed)) {
          bookingStore.paid = parsed as PaidBooking[];
        }
      }
      hydrated = true;
      notifyWallet();
      notifyBookings();
    } catch {
      hydrated = true;
    }
  })();
  return hydratePromise;
}
