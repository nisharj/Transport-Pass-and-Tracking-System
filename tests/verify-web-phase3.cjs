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
  const userDataDir = path.resolve('.expo/verify-p3-browser-' + Date.now());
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
      const snapshot = await evaluate('JSON.stringify({path: location.pathname, text: document.body.innerText.slice(0, 500)})');
      throw new Error(`Timed out waiting for ${label}. State: ${snapshot}`);
    };
    const clickText = async (text, label) => {
      await waitFor(
        `Array.from(document.querySelectorAll('[role="button"], button, div')).some(el => el.textContent && el.textContent.trim() === ${JSON.stringify(text)})`,
        label
      );
      const rectJson = await evaluate(`JSON.stringify((() => {
        const el = Array.from(document.querySelectorAll('[role="button"], button, div')).reverse().find(el => el.textContent && el.textContent.trim() === ${JSON.stringify(text)});
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })())`);
      const rect = JSON.parse(rectJson);
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
    };

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    // 1. Offline /intercity/results shows Retry and explicit Demo Mode button (no silent fake results)
    await send('Page.navigate', { url: `${baseUrl}/intercity/results?from=Coimbatore&to=Ooty&date=2026-12-28` });
    await waitFor(
      'document.body.innerText.includes("Unable to reach Loop bus service") && document.body.innerText.includes("Retry") && document.body.innerText.includes("Load Sample Buses (Demo Mode)")',
      'offline retry and demo button'
    );

    // 2. Clicking Load Sample Buses (Demo Mode) shows explicitly labelled Demo Mode banner + sample buses
    await clickText('Load Sample Buses (Demo Mode)', 'Load Demo Mode sample buses');
    await waitFor(
      'document.body.innerText.includes("Demo Mode — Sample buses shown") && document.body.innerText.includes("SETC Express")',
      'explicitly labelled demo buses'
    );

    // 3. Unauthenticated /agency and /admin still redirect cleanly to /login
    await send('Page.navigate', { url: `${baseUrl}/agency` });
    await waitFor('location.pathname === "/login"', '/agency redirects unauthenticated user');

    await send('Page.navigate', { url: `${baseUrl}/admin` });
    await waitFor('location.pathname === "/login"', '/admin redirects unauthenticated user');

    assert.strictEqual(runtimeErrors.length, 0, 'Expected zero runtime exceptions: ' + runtimeErrors.join('; '));
    console.log('ALL PHASE 3 BROWSER CHECKS PASSED!');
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
