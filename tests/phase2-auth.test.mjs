import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import ts from 'typescript';

const rootDir = process.cwd();

function loadFrontendModule(filePath, { platformOS = 'web', storage = new Map(), secureStoreMap = new Map() } = {}) {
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

  const mockSecureStore = {
    async getItemAsync(key) {
      return secureStoreMap.has(key) ? secureStoreMap.get(key) : null;
    },
    async setItemAsync(key, value) {
      secureStoreMap.set(key, String(value));
    },
    async deleteItemAsync(key) {
      secureStoreMap.delete(key);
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
    if (specifier === 'expo-secure-store') {
      return { __esModule: true, ...mockSecureStore };
    }
    if (specifier === 'react-native') {
      return { Platform: { OS: platformOS } };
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

test('Phase 2 Frontend Auth: Native stores refresh token in SecureStore only and auto-refreshes expired 401 calls', async () => {
  const storage = new Map();
  const secureStore = new Map();
  const origFetch = global.fetch;

  let profileCallCount = 0;
  let refreshCallCount = 0;
  let lastAuthHeader = null;

  global.fetch = async (url, init = {}) => {
    const endpoint = String(url);
    if (endpoint.endsWith('/api/v1/auth/login')) {
      assert.equal(init.headers['X-Client-Platform'], 'native');
      return new Response(JSON.stringify({
        success: true,
        data: {
          accessToken: 'access-1',
          tokenType: 'Bearer',
          expiresInSeconds: 900,
          refreshToken: 'refresh-1',
          user: {
            id: 'u1',
            fullName: 'Priya Passenger',
            email: 'priya@loop.test',
            phone: '+919876543210',
            preferredLanguage: 'en',
            gender: 'FEMALE',
            phoneVerified: true,
            emailVerified: true,
            roles: ['PASSENGER'],
          },
        },
      }), { status: 200 });
    }

    if (endpoint.endsWith('/api/v1/auth/refresh')) {
      refreshCallCount += 1;
      const body = JSON.parse(init.body);
      assert.equal(body.refreshToken, 'refresh-1');
      return new Response(JSON.stringify({
        success: true,
        data: {
          accessToken: 'access-2',
          tokenType: 'Bearer',
          expiresInSeconds: 900,
          refreshToken: 'refresh-2',
          user: {
            id: 'u1',
            fullName: 'Priya Passenger',
            email: 'priya@loop.test',
            phone: '+919876543210',
            preferredLanguage: 'en',
            gender: 'FEMALE',
            phoneVerified: true,
            emailVerified: true,
            roles: ['PASSENGER'],
          },
        },
      }), { status: 200 });
    }

    if (endpoint.endsWith('/api/v1/users/me')) {
      profileCallCount += 1;
      lastAuthHeader = init.headers.Authorization;
      if (profileCallCount === 1) {
        return new Response(JSON.stringify({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Expired' },
        }), { status: 401 });
      }
      return new Response(JSON.stringify({
        success: true,
        data: {
          id: 'u1',
          fullName: 'Priya Passenger',
          email: 'priya@loop.test',
          phone: '+919876543210',
          preferredLanguage: 'en',
          gender: 'FEMALE',
          phoneVerified: true,
          emailVerified: true,
          roles: ['PASSENGER'],
        },
      }), { status: 200 });
    }

    if (endpoint.endsWith('/api/v1/auth/logout')) {
      return new Response(JSON.stringify({ success: true, data: { loggedOut: true } }), { status: 200 });
    }

    throw new Error(`Unexpected URL in test: ${endpoint}`);
  };

  try {
    const sessionMod = loadFrontendModule(path.join(rootDir, 'utils/session.ts'), {
      platformOS: 'ios',
      storage,
      secureStoreMap: secureStore,
    });

    const loginRes = await sessionMod.sessionStore.loginWithPassword({
      identifier: 'priya@loop.test',
      password: 'LoopPass@2026',
    });
    assert.equal(loginRes.ok, true);
    assert.equal(secureStore.get('loop.auth.refresh_token'), 'refresh-1');
    // Plain AsyncStorage must never hold access or refresh tokens
    const rawMeta = storage.get('loop.demo.session') || '';
    assert.equal(rawMeta.includes('access-1'), false);
    assert.equal(rawMeta.includes('refresh-1'), false);

    // Expired access token triggers 401 -> silent refresh -> retries with access-2
    const profileRes = await sessionMod.sessionStore.fetchProfile();
    assert.equal(profileRes.ok, true);
    assert.equal(refreshCallCount, 1);
    assert.equal(profileCallCount, 2);
    assert.equal(lastAuthHeader, 'Bearer access-2');
    assert.equal(secureStore.get('loop.auth.refresh_token'), 'refresh-2');

    // Role routing mapping
    assert.equal(sessionMod.getHomeRouteForRoles(['PASSENGER']), '/choose');
    assert.equal(sessionMod.getHomeRouteForRoles(['AGENCY']), '/agency');
    assert.equal(sessionMod.getHomeRouteForRoles(['ADMIN']), '/admin');

    // Logout clears SecureStore token
    await sessionMod.sessionStore.logout();
    assert.equal(secureStore.has('loop.auth.refresh_token'), false);
    assert.equal(sessionMod.sessionStore.getSession().isGuest, true);
  } finally {
    global.fetch = origFetch;
  }
});

test('Phase 2 Frontend Auth: Web mode sends credentials include + CSRF header and stays guest when offline', async () => {
  const storage = new Map();
  const origDoc = global.document;
  const origFetch = global.fetch;

  global.document = { cookie: 'XSRF-TOKEN=csrf-abc-123' };
  let capturedHeaders = null;
  let capturedCreds = null;

  global.fetch = async (url, init = {}) => {
    capturedHeaders = init.headers;
    capturedCreds = init.credentials;
    throw new Error('Offline server');
  };

  try {
    const apiMod = loadFrontendModule(path.join(rootDir, 'utils/api.ts'), {
      platformOS: 'web',
      storage,
    });
    const res = await apiMod.apiRequest('/api/v1/auth/refresh', { method: 'POST', skipAuth: true });
    assert.equal(res.ok, false);
    assert.equal(res.offline, true);
    assert.equal(capturedCreds, 'include');
    assert.equal(capturedHeaders['X-Client-Platform'], 'web');
    assert.equal(capturedHeaders['X-XSRF-TOKEN'], 'csrf-abc-123');
  } finally {
    global.document = origDoc;
    global.fetch = origFetch;
  }
});
