// Lightweight shared store — no external deps needed
type Listener = () => void;

const listeners = new Set<Listener>();
const bookingListeners = new Set<Listener>();

export type PaidBooking = {
  id: string; route: string; from: string; to: string;
  date: string; time: string; seat: string; fare: string;
  status: string; pnr: string; stops: number; tab: string;
  paidAt: string; txnRef: string;
};

export const bookingStore = {
  paid: [] as PaidBooking[],
  subscribe(fn: Listener) {
    bookingListeners.add(fn);
    return () => bookingListeners.delete(fn);
  },
  add(b: PaidBooking) {
    bookingStore.paid = [b, ...bookingStore.paid];
    bookingListeners.forEach(fn => fn());
  },
  has(id: string) {
    return bookingStore.paid.some(b => b.id === id);
  },
};

export const walletStore = {
  balance: 239,
  linkedUpi: "knanthinik2006@oksbi",
  linkedName: "Google Pay",
  pin: "1234",

  subscribe(fn: Listener) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  deduct(amount: number) {
    walletStore.balance = Math.max(0, walletStore.balance - amount);
    listeners.forEach(fn => fn());
  },

  setLinkedUpi(upi: string, name: string) {
    walletStore.linkedUpi = upi;
    walletStore.linkedName = name;
    listeners.forEach(fn => fn());
  },

  setPin(pin: string) {
    walletStore.pin = pin;
    listeners.forEach(fn => fn());
  },

  verifyPin(pin: string) {
    return walletStore.pin !== "" && walletStore.pin === pin;
  },

  hasPin() {
    return walletStore.pin !== "";
  },
};
