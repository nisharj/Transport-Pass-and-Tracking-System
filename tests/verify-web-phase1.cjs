const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const WS = require('ws');
const { spawn } = require('child_process');

const root = path.resolve('.expo/desktop-preview');
const mimeTypes = {
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let p = path.join(root, pathname === '/' ? 'index.html' : pathname);
  if (!path.extname(p)) {
    if (fs.existsSync(p + '.html')) p = p + '.html';
    else if (fs.existsSync(path.join(p, 'index.html'))) p = path.join(p, 'index.html');
    else if (pathname.startsWith('/intercity/ticket/')) p = path.join(root, 'intercity', 'ticket', '[pnr].html');
    else if (pathname.startsWith('/intercity/seats/')) p = path.join(root, 'intercity', 'seats', '[busId].html');
    else if (pathname.startsWith('/bus/') && pathname !== '/bus/live') p = path.join(root, 'bus', '[id].html');
  }
  if (!p.startsWith(root + path.sep) || !fs.existsSync(p)) {
    res.writeHead(404);
    return res.end('Not found');
  }
  res.setHeader('Content-Type', mimeTypes[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
});

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const baseUrl = 'http://127.0.0.1:' + server.address().port;
  const userDataDir = path.resolve('.expo/verify-browser-' + Date.now());
  const edge = spawn(
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    [
      '--headless',
      '--disable-gpu',
      '--no-first-run',
      '--remote-debugging-port=0',
      '--user-data-dir=' + userDataDir,
      'about:blank',
    ],
    { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }
  );

  let socket;
  const runtimeErrors = [];

  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Browser startup timed out')), 20000);
      edge.stderr.on('data', (b) => {
        const m = b.toString().match(/DevTools listening on ws:\/\/[^:]+:(\d+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
    });

    const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    socket = new WS(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => socket.on('open', r));

    let seq = 0;
    const pending = new Map();
    socket.on('message', (b) => {
      const msg = JSON.parse(b);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        runtimeErrors.push(msg.params.exceptionDetails.exception?.description || 'Runtime exception');
      }
    });

    const send = (method, params = {}) =>
      new Promise((resolve) => {
        pending.set(++seq, resolve);
        socket.send(JSON.stringify({ id: seq, method, params }));
      });
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      return r?.result?.result?.value;
    };
    const waitFor = async (predicateJs, label, maxTries = 60) => {
      for (let i = 0; i < maxTries; i++) {
        if (await evaluate(predicateJs)) return;
        await delay(200);
      }
      const snapshot = await evaluate('JSON.stringify({path: location.pathname + location.search, text: document.body.innerText.slice(0, 400)})');
      throw new Error(`Timed out waiting for ${label}. State: ${snapshot}`);
    };
    const findVisibleJs = (selector) => `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).reverse().find(el => {
      if (el.closest('[aria-hidden="true"]')) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    })`;
    const waitForHydrated = async (finderJs, label) => {
      await waitFor(`(() => {
        const el = (${finderJs});
        return !!el && Object.keys(el).some(k => k.startsWith('__reactProps'));
      })()`, `${label} (hydrated)`);
    };
    const clickAtRect = async (finderJs, label) => {
      await waitForHydrated(finderJs, label);
      const raw = await evaluate(`(() => {
        const el = (${finderJs});
        if (!el) return null;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height });
      })()`);
      if (!raw) throw new Error(`Element not found for click: ${label}`);
      const { x, y } = JSON.parse(raw);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    };

    await send('Runtime.enable');
    await send('Page.enable');

    // 1. Desktop (1440x900): Splash -> /choose redirect & layout check
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `${baseUrl}/` });
    await waitFor('location.pathname === "/choose"', 'splash redirect to /choose');
    await delay(1200);
    assert.strictEqual(await evaluate('location.pathname'), '/choose', 'Should stay on /choose without redirect loop');

    await waitFor('!!document.querySelector("[data-testid=choice-local]") && !!document.querySelector("[data-testid=choice-intercity]")', 'chooser cards on desktop');
    const desktopChooserMetrics = await evaluate(`JSON.stringify((() => {
      const local = document.querySelector("[data-testid=choice-local]").getBoundingClientRect();
      const intercity = document.querySelector("[data-testid=choice-intercity]").getBoundingClientRect();
      const navLinks = document.querySelectorAll(".loop-bar nav a").length;
      const brandHref = document.querySelector(".loop-brand")?.getAttribute("href");
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        navLinks,
        brandHref,
        localTop: Math.round(local.top),
        intercityTop: Math.round(intercity.top),
        localRight: Math.round(local.right),
        intercityLeft: Math.round(intercity.left),
      };
    })())`);
    const dcm = JSON.parse(desktopChooserMetrics);
    console.log('Desktop chooser:', dcm);
    assert.strictEqual(dcm.navLinks, 0, 'Journey nav links must be hidden on /choose');
    assert.strictEqual(dcm.brandHref, '/choose', 'Loop brand must link to /choose');
    assert(dcm.scrollWidth <= dcm.clientWidth, 'No horizontal overflow on desktop chooser');
    assert(dcm.intercityLeft > dcm.localRight - 5, 'Desktop chooser cards must sit side by side');

    const shotDesktopChooser = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('.expo/verify-desktop-choose.png', Buffer.from(shotDesktopChooser.result.data, 'base64'));

    // 2. Navigate to Local Buses & Routes -> /home on Desktop (via keyboard focus + Enter)
    await evaluate('document.querySelector("[data-testid=choice-local]").focus()');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await waitFor('location.pathname === "/home" && !!document.querySelector(".loop-dashboard tbody tr")', 'desktop /home');
    const homeMetrics = await evaluate(`JSON.stringify((() => {
      const navCount = document.querySelectorAll(".loop-bar nav a").length;
      const toolsText = document.querySelector(".loop-tools")?.innerText || "";
      const homeCrumb = document.querySelector(".loop-home-crumb")?.getAttribute("href");
      return { navCount, hasIntercityTool: toolsText.includes("Intercity"), homeCrumb, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth };
    })())`);
    const hm = JSON.parse(homeMetrics);
    console.log('Desktop /home:', hm);
    assert.strictEqual(hm.navCount, 5, 'Desktop nav should show 5 journey links on /home');
    assert.strictEqual(hm.hasIntercityTool, false, 'Local dashboard tools must not show Intercity shortcut');
    assert.strictEqual(hm.homeCrumb, '/choose', 'Home breadcrumb must point to /choose');

    // Test outside city detection when GPS is unavailable (Chennai selected)
    await evaluate(`(() => {
      const destInput = document.querySelector('input[aria-label="Destination stop"]');
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      destInput.focus();
      setter.call(destInput, 'Chennai');
      destInput.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await waitFor('document.querySelector("[data-testid=stop-suggestions]")?.innerText.includes("Chennai")', 'Chennai suggestion in To dropdown');
    await clickAtRect(
      'Array.from(document.querySelectorAll("[data-testid=stop-suggestions] *")).find(el => el.textContent === "Chennai")',
      'Chennai dropdown item'
    );
    await waitFor('document.body.innerText.includes("Outside City Limit") && document.body.innerText.includes("Local town buses operate only within Coimbatore")', 'Outside City Limit notice on /home');
    const shotDesktopHomeOutside = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('.expo/verify-desktop-home-outside.png', Buffer.from(shotDesktopHomeOutside.result.data, 'base64'));
    await clickAtRect('Array.from(document.querySelectorAll("*")).find(el => el.textContent === "Clear")', 'Clear outside city');
    await delay(200);

    // Navigate back to /choose via Loop brand link
    await clickAtRect('document.querySelector(".loop-brand")', 'Loop brand link');
    await waitFor('location.pathname === "/choose"', 'return to /choose via brand');

    // 3. Navigate to Bus Booking -> /intercity and test Browser Back
    await clickAtRect(findVisibleJs('[data-testid="choice-intercity"]'), 'Bus Booking card');
    await waitFor('location.pathname === "/intercity"', 'navigate to /intercity');
    await evaluate('history.back()');
    await waitFor('location.pathname === "/choose"', 'browser Back to /choose');

    // 4. Mobile viewport (390x844): stacked cards + Tamil toggle + restart persistence
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send('Page.navigate', { url: `${baseUrl}/choose?guest=true` });
    await waitForHydrated(findVisibleJs('[data-testid="choice-local"]'), 'mobile chooser');
    const mobileMetrics = await evaluate(`JSON.stringify((() => {
      const local = document.querySelector("[data-testid=choice-local]").getBoundingClientRect();
      const intercity = document.querySelector("[data-testid=choice-intercity]").getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        localBottom: Math.round(local.bottom),
        intercityTop: Math.round(intercity.top),
      };
    })())`);
    const mm = JSON.parse(mobileMetrics);
    console.log('Mobile chooser:', mm);
    assert(mm.scrollWidth <= mm.clientWidth, 'No horizontal overflow on mobile chooser');
    assert(mm.intercityTop >= mm.localBottom - 4, 'Mobile chooser cards must stack vertically');

    // Switch language to Tamil
    await clickAtRect(findVisibleJs('[aria-label="தமிழ் language"]'), 'Tamil language toggle');
    await waitFor('document.body.innerText.includes("உள்ளூர் பேருந்துகள் & வழித்தடங்கள்") && document.body.innerText.includes("பேருந்து முன்பதிவு")', 'Tamil strings on chooser');
    const shotMobileTamil = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('.expo/verify-mobile-choose-ta.png', Buffer.from(shotMobileTamil.result.data, 'base64'));

    // Reload /choose and verify Tamil persists
    await send('Page.reload');
    await waitFor('document.body.innerText.includes("உள்ளூர் பேருந்துகள் & வழித்தடங்கள்")', 'Tamil persisted after reload');

    // Switch back to English and test upcoming language modal (Hindi)
    await clickAtRect(findVisibleJs('[aria-label="English language"]'), 'English language toggle');
    await waitFor('document.body.innerText.includes("Local Buses & Routes")', 'English restored');
    await clickAtRect(findVisibleJs('[aria-label="हिंदी language"]'), 'Hindi language option');
    await waitFor('document.body.innerText.includes("Next stop: Hindi!")', 'Hindi upcoming dialog');
    await clickAtRect('Array.from(document.querySelectorAll("[role=button]")).reverse().find(el => el.textContent === "Got it")', 'Got it button');
    await waitFor('!document.body.innerText.includes("Next stop: Hindi!")', 'dialog dismissed');

    // 5. Verify mobile /home separates intercity shortcuts & preserves guest mode
    await clickAtRect(findVisibleJs('[data-testid="choice-local"]'), 'Local Buses card on mobile');
    await waitFor('location.pathname === "/home"', 'mobile /home');
    const mobileHomeText = await evaluate('document.body.innerText');
    assert(!mobileHomeText.includes('Intercity\nBuses'), 'Mobile /home must not show Intercity quick action');
    const shotMobileHome = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('.expo/verify-mobile-home.png', Buffer.from(shotMobileHome.result.data, 'base64'));

    // 6. Verify deep link ticket reload
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await evaluate(`localStorage.setItem("loop.bookings.paid", JSON.stringify([{
      id: "IC_TEST_DEEP",
      route: "SETC",
      from: "Coimbatore",
      to: "Ooty",
      date: "Tomorrow",
      time: "12:10 PM",
      seat: "1B",
      fare: "₹140",
      status: "Upcoming",
      pnr: "LP888999",
      stops: 0,
      tab: "Upcoming",
      paidAt: "10:00 AM",
      txnRef: "TXN888999",
      isIntercity: true,
      operatorName: "SETC Express",
      busType: "Non-AC Seater/Sleeper",
      busRegNo: "TN 38 N 1200"
    }]))`);
    await send('Page.navigate', { url: `${baseUrl}/intercity/ticket/LP888999` });
    await waitFor('document.body.innerText.includes("LP888999") && document.body.innerText.includes("SETC Express")', 'deep link ticket view');
    await send('Page.reload');
    await waitFor('location.pathname === "/intercity/ticket/LP888999" && document.body.innerText.includes("LP888999")', 'ticket deep link after reload');

    // Verify no admin/agency UI leaked to passenger screens
    const passengerBody = await evaluate('document.body.innerText');
    assert(!passengerBody.includes('Approve Agency'), 'Passenger screens must not expose admin approval actions');

    // 7. Verify Tamil Desktop Nav on /home (no horizontal overflow or clipped labels)
    await evaluate('localStorage.setItem("loop.language", "ta")');
    await send('Page.navigate', { url: `${baseUrl}/home?guest=true` });
    await waitFor('document.body.innerText.includes("உள்ளூர் பேருந்துகள்") && document.body.innerText.includes("போக்குவரத்து கண்ணோட்டம்")', 'Tamil desktop home');
    const tamilNavOverflow = await evaluate(`JSON.stringify((() => {
      const bar = document.querySelector(".loop-bar-inner");
      return { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, barHeight: bar?.getBoundingClientRect().height || 0 };
    })())`);
    const tno = JSON.parse(tamilNavOverflow);
    console.log('Desktop Tamil /home:', tno);
    assert(tno.scrollWidth <= tno.clientWidth, 'No horizontal overflow on Tamil desktop nav');
    const shotDesktopHomeTa = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('.expo/verify-desktop-home-ta.png', Buffer.from(shotDesktopHomeTa.result.data, 'base64'));
    await evaluate('localStorage.setItem("loop.language", "en")');

    // 8. Verify /bookings disables unverified GPay/UPI
    await send('Page.navigate', { url: `${baseUrl}/bookings` });
    await waitFor('document.body.innerText.includes("My Bookings") && document.body.innerText.includes("RW20240001")', 'bookings page');
    await clickAtRect(
      'Array.from(document.querySelectorAll("[role=button], div")).reverse().find(el => el.textContent === "Pay")',
      'Pay button on bookings'
    );
    await waitFor('document.body.innerText.includes("Pay for Ticket")', 'pay modal on bookings');
    await delay(400);
    await clickAtRect(
      'Array.from(document.querySelectorAll("[tabindex=\\"0\\"], [role=button]")).reverse().find(el => el.textContent && el.textContent.includes("Pay ₹18 via Google Pay"))',
      'Google Pay disabled option'
    );
    await waitFor('document.body.innerText.includes("UPI checkout disabled in demo")', 'UPI disabled modal');

    // 9. Verify /wallet shows ₹239, demo UPI placeholder (no personal UPI), and /login Guest -> /choose
    await send('Page.navigate', { url: `${baseUrl}/wallet` });
    await waitFor('document.body.innerText.includes("My Wallet") && document.body.innerText.includes("₹239")', 'wallet page');
    const walletText = await evaluate('document.body.innerText');
    assert(!walletText.includes('knanthinik2006@oksbi'), 'Personal UPI must never appear in UI');
    assert(walletText.includes('demo-merchant@loop.test'), 'Demo UPI placeholder should appear');

    await send('Page.navigate', { url: `${baseUrl}/login` });
    await waitForHydrated(findVisibleJs('[aria-label="Continue as guest"]'), 'login guest button');
    const loginText = await evaluate('document.body.innerText');
    assert(loginText.includes('Coming soon'), 'Unsupported auth methods must remain clearly marked Coming soon');
    await clickAtRect(findVisibleJs('[aria-label="Continue as guest"]'), 'Continue as guest');
    await waitFor('location.pathname === "/choose"', 'guest redirect from /login to /choose');

    // 10. Tablet viewport (900x900) side-by-side chooser check
    await send('Emulation.setDeviceMetricsOverride', { width: 900, height: 900, deviceScaleFactor: 1, mobile: false });
    await delay(300);
    const tabletMetrics = await evaluate(`JSON.stringify((() => {
      const local = document.querySelector("[data-testid=choice-local]").getBoundingClientRect();
      const intercity = document.querySelector("[data-testid=choice-intercity]").getBoundingClientRect();
      return { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, localRight: Math.round(local.right), intercityLeft: Math.round(intercity.left) };
    })())`);
    const tm = JSON.parse(tabletMetrics);
    console.log('Tablet 900px chooser:', tm);
    assert(tm.scrollWidth <= tm.clientWidth, 'No horizontal overflow on 900px tablet');
    assert(tm.intercityLeft > tm.localRight - 5, '900px tablet chooser cards sit side by side');

    assert.strictEqual(runtimeErrors.length, 0, 'Expected zero runtime browser exceptions: ' + runtimeErrors.join('; '));
    console.log('ALL BROWSER E2E VERIFICATIONS PASSED!');
  } finally {
    socket?.close();
    if (!edge.killed) {
      edge.kill();
      await new Promise((r) => {
        edge.once('exit', r);
        setTimeout(r, 1500);
      });
    }
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore Windows CrashpadMetrics file lock on temp profile cleanup
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
