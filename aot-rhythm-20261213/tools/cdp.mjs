// Minimal Chrome DevTools Protocol driver for headless verification.
// Usage: node tools/cdp.mjs <url> <js-expression-file> [screenshot.png]
import fs from 'node:fs';

const PORT = process.env.CDP_PORT || 9333;
const [url, exprFile, shot] = process.argv.slice(2);
if (!url) { console.error('usage: node tools/cdp.mjs <url> [exprFile] [shot.png]'); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function targets() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('chrome devtools not reachable on port ' + PORT);
}

const page = await targets();
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
const logs = [];

ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
    return;
  }
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push(`EXCEPTION: ${d.exception?.description || d.text}`);
  }
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = (m.params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
    if (['error', 'warning', 'assert'].includes(m.params.type)) logs.push(`console.${m.params.type}: ${text}`);
  }
});

const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++seq;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});

await new Promise((r) => ws.addEventListener('open', r, { once: true }));
await send('Runtime.enable');
await send('Page.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
const W = Number(process.env.CDP_W || 1280);
const H = Number(process.env.CDP_H || 720);
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: /mobile/.test(process.env.CDP_MOBILE || '') });
await send('Page.navigate', { url });
await sleep(2500);

if (exprFile && fs.existsSync(exprFile)) {
  const expression = fs.readFileSync(exprFile, 'utf8');
  const out = await send('Runtime.evaluate', {
    expression: `(async () => { ${expression} })()`,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (out.result?.exceptionDetails) {
    console.log('EVAL ERROR', JSON.stringify(out.result.exceptionDetails).slice(0, 800));
  } else {
    console.log('RESULT', JSON.stringify(out.result?.result?.value, null, 2));
  }
}

if (shot) {
  const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  if (s.result?.data) {
    fs.writeFileSync(shot, Buffer.from(s.result.data, 'base64'));
    console.log('SHOT', shot);
  } else {
    console.log('SHOT FAILED', JSON.stringify(s).slice(0, 300));
  }
}

if (logs.length) console.log('LOGS:\n' + logs.join('\n'));
else console.log('LOGS: none');
process.exit(0);
