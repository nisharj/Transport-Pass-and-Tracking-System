import { test, expect } from '@playwright/test';

const userId = 'b0000000-0000-0000-0000-000000000003';
const routeId = 'c0000000-0000-0000-0000-000000000003';
const stopId = 'd0000000-0000-0000-0000-000000000003';

async function portal(page, role, name, endpoints) {
  await page.addInitScript(({ id }) => {
    const expires = Math.floor(Date.now() / 1000) + 3600;
    const token = [btoa('{"alg":"RS256"}'), btoa(JSON.stringify({ sub: id, exp: expires })), 'fixture'].join('.');
    localStorage.setItem('sb-transport-test-auth-token', JSON.stringify({
      access_token: token,
      refresh_token: 'fixture',
      expires_at: expires,
      expires_in: 3600,
      token_type: 'bearer',
      user: { id, email: 'fixture@example.test', role: 'authenticated' },
    }));
  }, { id: userId });
  await page.route('**/api/v1/**', route => {
    const { pathname } = new URL(route.request().url());
    const path = pathname.replace('/api/v1', '');
    const key = route.request().method() + ' ' + path;
    if (path === '/me') return route.fulfill({ json: { id: userId, role, displayName: name, institutionId: 'DEMO' } });
    if (Object.hasOwn(endpoints, key)) {
      const payload = endpoints[key];
      const response = typeof payload === 'function' ? payload(route.request()) : payload;
      return route.fulfill({ json: response });
    }
    return route.fulfill({ status: 404, json: { detail: 'Missing test fixture' } });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome, ' + name })).toBeVisible();
}

async function capture(page, name) {
  if (process.env.TP_SCREENSHOTS) {
    await page.screenshot({ path: '../docs/screenshots/' + name + '.png', fullPage: true });
  }
}

test('sign in and signup forms', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.getByRole('button', { name: 'Create an account' }).click();
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.getByLabel('Password')).toHaveAttribute('autocomplete', 'new-password');
});

test('passenger selects a stop and submits an application', async ({ page }) => {
  let application;
  await portal(page, 'PASSENGER', 'Ananya', {
    'GET /routes': [{ id: routeId, code: 'DEMO-01', name: 'Lakeside to College Gate' }],
    ['GET /routes/' + routeId + '/stops']: [{ id: stopId, name: 'Lakeside Library' }],
    'GET /pass-applications': () => application ? [{
      id: 'application', route: 'Lakeside to College Gate', stop: 'Lakeside Library',
      valid_from: application.validFrom, valid_until: application.validUntil, status: 'SUBMITTED',
    }] : [],
    'POST /pass-applications': request => {
      application = request.postDataJSON();
      return { id: 'application' };
    },
  });
  await page.getByLabel('Route', { exact: true }).selectOption(routeId);
  await page.getByLabel('Stop', { exact: true }).selectOption(stopId);
  await page.getByLabel('Valid from').fill('2027-01-04');
  await page.getByLabel('Valid until').fill('2027-01-28');
  await page.getByRole('button', { name: 'Submit application' }).click();
  await expect(page.getByRole('cell', { name: 'SUBMITTED' })).toBeVisible();
  expect(application).toEqual({ routeId, stopId, validFrom: '2027-01-04', validUntil: '2027-01-28' });
  await capture(page, 'passenger');
});

test('driver starts a trip and sees boarding controls on mobile', async ({ page }) => {
  const trip = { id: 'trip', route: 'Lakeside to College Gate', registration: 'DEMO-BUS-01',
    direction: 'PICKUP', scheduled_at: '2027-01-04T02:00:00Z', status: 'SCHEDULED', boarded: 0 };
  await page.setViewportSize({ width: 390, height: 844 });
  await portal(page, 'DRIVER', 'Ravi', {
    'GET /trips': () => [trip],
    'POST /trips/trip/start': () => { trip.status = 'ACTIVE'; return {}; },
    'GET /trips/trip/boarding': [],
  });
  await page.getByRole('button', { name: 'Start trip' }).click();
  await expect(page.getByRole('button', { name: 'Open QR scanner' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share live location' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'End trip' })).toBeVisible();
  await capture(page, 'driver');
});

test('admin downloads the report as CSV', async ({ page }) => {
  await portal(page, 'ADMIN', 'Transport Office', {
    'GET /admin/reports': { active_trips: 1, pending_applications: 2, boardings: 8, revenue_minor: 15000 },
    'GET /admin/audit': [{ id: 'audit', action: 'PAYMENT_VERIFIED', actor: 'Demo administrator',
      entity_id: 'Demo payment', created_at: '2027-01-04T02:00:00Z' }],
  });
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export summary CSV (revenue in paise)' }).click();
  expect((await download).suggestedFilename()).toBe('transport-summary.csv');
  await capture(page, 'admin');
});
