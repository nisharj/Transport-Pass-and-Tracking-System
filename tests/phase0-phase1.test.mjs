import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import ts from 'typescript';

const rootDir = process.cwd();

// Persistent mock AsyncStorage backed by an in-memory Map to simulate restarts
const storageMap = new Map();
const mockAsyncStorage = {
  async getItem(key) {
    return storageMap.has(key) ? storageMap.get(key) : null;
  },
  async setItem(key, value) {
    storageMap.set(key, String(value));
  },
  async removeItem(key) {
    storageMap.delete(key);
  },
};

function createTsLoader(extraMocks = {}) {
  const cache = new Map();

  function resolveFile(request, fromDir) {
    const mapped = request.startsWith('@/') ? path.join(rootDir, request.slice(2)) : path.resolve(fromDir, request);
    const candidates = [
      mapped,
      `${mapped}.ts`,
      `${mapped}.tsx`,
      `${mapped}.js`,
      path.join(mapped, 'index.ts'),
      path.join(mapped, 'index.tsx'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    }
    return null;
  }

  function loadTsModule(filePath) {
    const absPath = path.resolve(filePath);
    if (cache.has(absPath)) return cache.get(absPath).exports;

    const source = fs.readFileSync(absPath, 'utf8');
    const transpiled = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.React,
        esModuleInterop: true,
      },
      fileName: absPath,
    }).outputText;

    const mod = { exports: {} };
    cache.set(absPath, mod);

    const req = (specifier) => {
      if (specifier === '@react-native-async-storage/async-storage') {
        return { __esModule: true, default: mockAsyncStorage };
      }
      if (specifier === 'react-native') {
        return {
          Alert: { alert: () => {} },
          Text: () => null,
          TextInput: () => null,
          Platform: { OS: 'web' },
        };
      }
      if (extraMocks[specifier]) return extraMocks[specifier];
      if (specifier.startsWith('.') || specifier.startsWith('@/')) {
        const target = resolveFile(specifier, path.dirname(absPath));
        if (target) return loadTsModule(target);
      }
      const nodeRequire = Module.createRequire(absPath);
      return nodeRequire(specifier);
    };

    const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', transpiled);
    fn(mod.exports, req, mod, absPath, path.dirname(absPath));
    return mod.exports;
  }

  return { loadTsModule };
}

test('Phase 0: API config removes legacy LAN IP and times out quickly when offline', async () => {
  const { loadTsModule } = createTsLoader();
  const api = loadTsModule(path.join(rootDir, 'utils/api.ts'));
  assert.ok(!api.API_BASE.includes('172.50.9.61'), 'API_BASE must not contain legacy private LAN IP');
  assert.equal(api.API_BASE, 'http://localhost:8080');

  const res = await api.apiFetch('/api/nonexistent-port-test', { timeoutMs: 120 });
  assert.equal(res, null);
});

test('Phase 0: Feature flags keep unverified UPI and upcoming languages/auth disabled', () => {
  const { loadTsModule } = createTsLoader();
  const { featureAvailability } = loadTsModule(path.join(rootDir, 'utils/feature-availability.ts'));
  assert.equal(featureAvailability.payments.unverifiedUpi, false);
  assert.equal(featureAvailability.payments.demoWallet, true);
  assert.equal(featureAvailability.authentication.google, false);
  assert.equal(featureAvailability.authentication.facebook, false);
  assert.equal(featureAvailability.languages.en, true);
  assert.equal(featureAvailability.languages.ta, true);
  assert.equal(featureAvailability.languages.hi, false);
  assert.equal(featureAvailability.languages.te, false);
});

test('Phase 0: Places isWithinCity handles denied GPS (0,0) via Coimbatore fallback', () => {
  const { loadTsModule } = createTsLoader();
  const places = loadTsModule(path.join(rootDir, 'utils/places.ts'));
  assert.equal(places.isWithinCity(11.0168, 76.9558, 0, 0), true, 'Gandhipuram is inside city even when GPS=0,0');
  assert.equal(places.isWithinCity(13.0827, 80.2707, 0, 0), false, 'Chennai must be flagged outside city when GPS=0,0');
  assert.equal(places.isWithinCity(11.4102, 76.695, 0, 0), false, 'Ooty must be flagged outside city when GPS=0,0');
});

test('Phase 0: Wallet scrubs legacy personal UPI, guarantees atomic booking + Coimbatore->Ooty fixture across restarts', async () => {
  storageMap.clear();
  // Seed legacy personal UPI to confirm migration scrubs it
  storageMap.set('loop.wallet.state', JSON.stringify({ balance: 239, linkedUpi: 'knanthinik2006@oksbi', pin: '1234' }));

  let loader = createTsLoader();
  let walletMod = loader.loadTsModule(path.join(rootDir, 'utils/walletStore.ts'));
  await walletMod.hydrateStores();

  assert.equal(walletMod.walletStore.linkedUpi, 'demo-merchant@loop.test');
  assert.equal(walletMod.walletStore.balance, 239);

  // Coimbatore -> Ooty SETC Express fixture check
  const intercityMod = loader.loadTsModule(path.join(rootDir, 'utils/intercity.ts'));
  const futureDate = new Date(Date.now() + 48 * 3600 * 1000);
  const dateIso = intercityMod.toIsoDate(futureDate);
  const buses = await intercityMod.searchIntercityBuses('Coimbatore', 'Ooty', dateIso);
  const setc = buses.find((b) => b.operatorName === 'SETC Express');
  assert.ok(setc, 'SETC Express should exist for Coimbatore -> Ooty');

  const seats = intercityMod.generateSeatLayout(setc);
  const nonWindowSeat = seats.find((s) => s.status === 'available' && !s.isWindow);
  assert.ok(nonWindowSeat, 'Should have an available non-window seat');
  assert.equal(nonWindowSeat.price, 140, 'Non-window SETC Express seat fare should equal ₹140');

  // Pay ₹140 -> remaining ₹99
  const pnr = 'LP990140';
  const payRes = walletMod.walletStore.payBookingFromWallet(nonWindowSeat.price, {
    id: 'IC_TEST_1',
    route: setc.operatorShort,
    from: setc.fromCity,
    to: setc.toCity,
    date: dateIso,
    time: setc.departureDisplay,
    seat: nonWindowSeat.label,
    fare: `₹${nonWindowSeat.price}`,
    status: 'Upcoming',
    pnr,
    stops: 0,
    tab: 'Upcoming',
    paidAt: '10:00 AM',
    txnRef: 'TXN990140',
    isIntercity: true,
    operatorName: setc.operatorName,
    departureIso: setc.departureIso,
    farePaidNumeric: nonWindowSeat.price,
    paymentMethod: 'Wallet',
  });
  assert.equal(payRes.ok, true);
  assert.equal(walletMod.walletStore.balance, 99);

  // Wait microtask for async persistence
  await new Promise((r) => setTimeout(r, 20));

  // Simulate app restart 1 (fresh module loader reading persisted storageMap)
  loader = createTsLoader();
  walletMod = loader.loadTsModule(path.join(rootDir, 'utils/walletStore.ts'));
  await walletMod.hydrateStores();
  assert.equal(walletMod.walletStore.balance, 99);
  const restored = walletMod.bookingStore.getByPnr(pnr);
  assert.ok(restored);
  assert.equal(restored.status, 'Upcoming');

  // Cancel > 24h before departure -> 90% refund (₹126) -> balance ₹225
  const refundPreview = intercityMod.calculateCancellationRefund(restored.departureIso, 140, false, false);
  assert.equal(refundPreview.refundPercent, 90);
  assert.equal(refundPreview.refundAmount, 126);

  const firstCancel = walletMod.bookingStore.cancelBooking(pnr, refundPreview.refundAmount);
  assert.equal(firstCancel, true);
  assert.equal(walletMod.walletStore.balance, 225);

  // Second cancel attempt must fail and issue no second refund
  const secondCancel = walletMod.bookingStore.cancelBooking(pnr, refundPreview.refundAmount);
  assert.equal(secondCancel, false);
  assert.equal(walletMod.walletStore.balance, 225);

  await new Promise((r) => setTimeout(r, 20));

  // Simulate app restart 2
  loader = createTsLoader();
  walletMod = loader.loadTsModule(path.join(rootDir, 'utils/walletStore.ts'));
  await walletMod.hydrateStores();
  assert.equal(walletMod.walletStore.balance, 225);
  assert.equal(walletMod.bookingStore.getByPnr(pnr)?.status, 'Cancelled');
});

test('Phase 0: Atomic wallet rollback if booking commit fails', () => {
  const { loadTsModule } = createTsLoader();
  const walletMod = loadTsModule(path.join(rootDir, 'utils/walletStore.ts'));
  const startBal = walletMod.walletStore.balance;
  const origAdd = walletMod.bookingStore.add;
  walletMod.bookingStore.add = () => {
    throw new Error('Simulated DB/storage failure');
  };
  const res = walletMod.walletStore.payBookingFromWallet(10, {
    id: 'FAIL_1',
    route: '1A',
    from: 'A',
    to: 'B',
    date: 'Today',
    time: '9:00 AM',
    seat: '—',
    fare: '₹10',
    status: 'Active',
    pnr: 'RWFAIL1',
    stops: 5,
    tab: 'Active',
    paidAt: '9:00 AM',
    txnRef: 'TXNFAIL1',
  });
  walletMod.bookingStore.add = origAdd;
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'commit_failed');
  assert.equal(walletMod.walletStore.balance, startBal);
});

test('Phase 1: Tamil translations cover all chooser and navigation strings', () => {
  const { loadTsModule } = createTsLoader();
  const i18n = loadTsModule(path.join(rootDir, 'utils/i18n.tsx'));
  const requiredStrings = [
    'Choose your journey',
    'Local Buses & Routes',
    'Stops, maps, ETA, local tickets and SOS',
    'Bus Booking',
    'Dates, seats, checkout and trip updates',
    'Explore local buses',
    'Book intercity bus',
    'Local Buses',
    'Loop Home',
    'Outside City Limit',
    'Local town buses operate only within Coimbatore. For outstation travel, switch to Bus Booking on Loop Home.',
    'UPI checkout disabled in demo',
  ];
  for (const text of requiredStrings) {
    const ta = i18n.translate(text, 'ta');
    assert.notEqual(ta, text, `Missing Tamil translation for: ${text}`);
    assert.ok(ta.trim().length > 0);
  }
});

test('Phase 1: Demo session helper persists guest vs phone demo sign-in', async () => {
  storageMap.clear();
  let loader = createTsLoader();
  let sessionMod = loader.loadTsModule(path.join(rootDir, 'utils/session.ts'));
  assert.equal((await sessionMod.hydrateSession()).isGuest, true);

  await sessionMod.sessionStore.setDemoPhoneSignedIn('9876543210');
  assert.equal(sessionMod.sessionStore.getSession().isGuest, false);

  loader = createTsLoader();
  sessionMod = loader.loadTsModule(path.join(rootDir, 'utils/session.ts'));
  const restored = await sessionMod.hydrateSession();
  assert.equal(restored.isGuest, false);
  assert.equal(restored.phone, '9876543210');

  await sessionMod.sessionStore.setGuest();
  assert.equal(sessionMod.sessionStore.getSession().isGuest, true);
});
