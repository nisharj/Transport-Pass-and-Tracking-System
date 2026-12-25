import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import ts from 'typescript';

const rootDir = process.cwd();

function loadFrontendModule(filePath, { platformOS = 'web', storage = new Map() } = {}) {
  const cache = new Map();

  const mockAsyncStorage = {
    async getItem(key) {
      return storage.has(key) ? storage.get(key) : null;
    },
    async setItem(key, value) {
      storage.set(key, String(value));
    },
    async removeItem(key) {
      storage.delete(key);
    },
  };

  function resolveFile(request, fromDir) {
    const mapped = request.startsWith('@/') ? path.join(rootDir, request.slice(2)) : path.resolve(fromDir, request);
    for (const candidate of [mapped, `${mapped}.ts`, `${mapped}.tsx`, `${mapped}.js`]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
    return null;
  }

  function requireMod(specifier, fromDir = rootDir) {
    if (specifier === '@react-native-async-storage/async-storage') {
      return { __esModule: true, default: mockAsyncStorage };
    }
    if (specifier === 'react-native') {
      return {
        Alert: { alert: () => {} },
        Text: () => null,
        TextInput: () => null,
        Platform: { OS: platformOS },
      };
    }
    if (specifier.startsWith('.') || specifier.startsWith('@/')) {
      const target = resolveFile(specifier, fromDir);
      if (target) return load(target);
    }
    return Module.createRequire(path.join(fromDir, 'index.js'))(specifier);
  }

  function load(absPath) {
    const full = path.resolve(absPath);
    if (cache.has(full)) return cache.get(full).exports;
    const source = fs.readFileSync(full, 'utf8');
    const transpiled = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.React,
        esModuleInterop: true,
      },
      fileName: full,
    }).outputText;

    const mod = { exports: {} };
    cache.set(full, mod);
    const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', transpiled);
    fn(mod.exports, (s) => requireMod(s, path.dirname(full)), mod, full, path.dirname(full));
    return mod.exports;
  }

  return load(filePath);
}

test('Phase 3 Intercity Search: empty backend result returns [] (no demo injection) and network failure surfaces error for Retry', async () => {
  const intercity = loadFrontendModule(path.join(rootDir, 'utils/intercity.ts'));
  const origFetch = global.fetch;

  try {
    // 1. Backend returns valid empty list []
    global.fetch = async (url) => {
      assert.ok(String(url).includes('/api/v1/trips/search'));
      return new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    const emptyOutcome = await intercity.searchIntercityTrips('Coimbatore', 'Ooty', '2026-12-28');
    assert.equal(emptyOutcome.status, 'ok');
    assert.equal(emptyOutcome.source, 'backend');
    assert.equal(emptyOutcome.buses.length, 0);

    // 2. Backend throws network error -> returns status='error' so UI can show Retry
    global.fetch = async () => {
      throw new TypeError('Failed to fetch');
    };
    const errOutcome = await intercity.searchIntercityTrips('Coimbatore', 'Ooty', '2026-12-28');
    assert.equal(errOutcome.status, 'error');
    assert.equal(errOutcome.buses.length, 0);

    // 3. Explicit demo sample generator tags buses with source='demo'
    const demoBuses = intercity.generateDemoSampleBuses('Coimbatore', 'Ooty', '2026-12-28');
    assert.ok(demoBuses.length > 0);
    assert.equal(demoBuses[0].source, 'demo');

    // 4. Approved backend trip maps cleanly with seat map
    global.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {
              id: 'trip-uuid-1',
              operatorName: 'Kovai Express',
              operatorShort: 'KE',
              operatorColor: '#006B60',
              busType: 'AC Sleeper (2+1)',
              isAC: true,
              isSleeper: true,
              isSeater: false,
              layout: '1+2',
              hasUpperDeck: true,
              fromCity: 'Coimbatore',
              toCity: 'Ooty',
              departureTime: '10:00',
              arrivalTime: '13:00',
              departureDisplay: '10:00 AM',
              arrivalDisplay: '01:00 PM',
              departureMinutes: 600,
              durationMins: 180,
              durationDisplay: '3h',
              arrivesNextDay: false,
              baseFare: 185,
              upperFareDelta: 0,
              rating: 4.5,
              reviewCount: 0,
              totalSeats: 1,
              seatsAvailable: 1,
              liveTracking: true,
              amenities: ['Live GPS'],
              busRegNo: 'TN 38 P3 1234',
              distanceKm: 86,
              travelDateIso: '2026-12-28',
              departureIso: '2026-12-28T04:30:00Z',
              tripStatus: 'SCHEDULED',
              boardingPoints: [],
              droppingPoints: [],
              seats: [
                {
                  id: 'seat-1',
                  label: 'L1',
                  deck: 'lower',
                  row: 0,
                  col: 0,
                  kind: 'sleeper',
                  price: 185,
                  status: 'available',
                  isWindow: true,
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    const liveOutcome = await intercity.searchIntercityTrips('Coimbatore', 'Ooty', '2026-12-28');
    assert.equal(liveOutcome.status, 'ok');
    assert.equal(liveOutcome.source, 'backend');
    assert.equal(liveOutcome.buses[0].id, 'trip-uuid-1');
    assert.equal(liveOutcome.buses[0].seats?.length, 1);
  } finally {
    global.fetch = origFetch;
  }
});

test('Phase 3 Tamil i18n covers new empty/retry/agency/admin labels', () => {
  const i18n = loadFrontendModule(path.join(rootDir, 'utils/i18n.tsx'));
  for (const label of [
    'No buses found',
    'Retry',
    'Load Sample Buses (Demo Mode)',
    'Approvals Queue',
    'Audit Log',
    'Request Corrections',
    'Publish Trip',
  ]) {
    const ta = i18n.translate(label, 'ta');
    assert.notEqual(ta, label, `Missing Tamil translation for: ${label}`);
  }
});
