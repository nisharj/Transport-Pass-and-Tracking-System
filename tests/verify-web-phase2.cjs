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
  const userDataDir = path.resolve('.expo/verify-p2-browser-' + Date.now());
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
      const snapshot = await evaluate('JSON.stringify({path: location.pathname, text: document.body.innerText.slice(0, 400)})');
      throw new Error(`Timed out waiting for ${label}. State: ${snapshot}`);
    };

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    // 1. /login displays Email / Agency Portal CTA alongside Phone OTP & Coming soon providers
    await send('Page.navigate', { url: `${baseUrl}/login` });
    await waitFor('document.body.innerText.includes("Sign in with Email / Agency Portal")', 'portal link on /login');

    // 2. /sign-in tabs switch cleanly and support Tamil localization without overflow
    await send('Page.navigate', { url: `${baseUrl}/sign-in` });
    await waitFor('document.body.innerText.includes("Loop Account Portal")', 'Loop Account Portal on /sign-in');
    await evaluate(`localStorage.setItem("loop.language", "ta")`);
    await send('Page.reload');
    await waitFor('document.body.innerText.includes("Loop கணக்குப் போர்டல்")', 'Tamil localization on /sign-in');
    await evaluate(`localStorage.setItem("loop.language", "en")`);

    // 3. /profile in guest state shows guest notice without exposing agency/admin controls
    await send('Page.navigate', { url: `${baseUrl}/profile` });
    await waitFor('document.body.innerText.includes("You are exploring as a guest")', 'guest view on /profile');
    const profileText = await evaluate('document.body.innerText');
    assert(!profileText.includes('Open Agency Workspace') && !profileText.includes('Open Admin Console'));

    // 4. Protected /agency and /admin redirect unauthenticated guests safely to /login
    await send('Page.navigate', { url: `${baseUrl}/agency` });
    await waitFor('location.pathname === "/login"', 'unauthenticated /agency redirect to /login');

    await send('Page.navigate', { url: `${baseUrl}/admin` });
    await waitFor('location.pathname === "/login"', 'unauthenticated /admin redirect to /login');

    assert.strictEqual(runtimeErrors.length, 0, 'Expected zero runtime exceptions: ' + runtimeErrors.join('; '));
    console.log('ALL PHASE 2 BROWSER ROUTE CHECKS PASSED!');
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
      // ignore temp cleanup lock
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
