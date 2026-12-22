// Check the hero graph (js/hero.js) in headless Chrome: it moves, it stops when
// paused, scrolled away or under reduced motion, and the avatar's hands react to hover. Exits 1 on any failure. Needs Node 22+.
//
//   node scripts/check-hero.mjs
//
// Override the browser with CHROME=/path/to/chrome.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const page = new URL('../index.html', import.meta.url).href;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), 'check-hero-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--window-size=1440,900', '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const giveUp = setTimeout(() => {
    console.error('Timed out');
    chrome.kill();
    process.exit(1);
}, 30000);

try {
    const port = await new Promise((resolve, reject) => {
        let out = '';
        chrome.on('error', reject);
        chrome.stderr.on('data', (d) => {
            out += d;
            const found = out.match(/ws:\/\/[^:]+:(\d+)/);
            if (found) resolve(found[1]);
        });
    });
    const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = r; });

    const waiting = new Map();
    const errors = [];
    let id = 0;
    ws.onmessage = ({ data }) => {
        const m = JSON.parse(data);
        if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails);
        waiting.get(m.id)?.(m.result);
    };
    const send = (method, params = {}) => new Promise((r) => {
        waiting.set(++id, r);
        ws.send(JSON.stringify({ id, method, params }));
    });
    const run = async (expression) =>
        (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
    // The graph and the avatar's pose; both must differ for "moves", neither for "stops"
    const picture = () => run(`[document.getElementById('hero-canvas').toDataURL(),
        document.querySelector('.avatar').style.cssText]`);
    const moves = async () => {
        await sleep(300); // let the last change settle
        const before = await picture();
        await sleep(300);
        const after = await picture();
        const changed = after.map((part, i) => part !== before[i]);
        assert.equal(changed[0], changed[1], 'graph and avatar move and stop together');
        return changed[0];
    };
    const load = async (motion) => {
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }] });
        await send('Page.navigate', { url: page });
        await sleep(1000);
    };

    await send('Runtime.enable');
    await load('no-preference');
    assert(await moves(), 'moves while on screen');
    await run(`document.getElementById('hero-pause').click()`);
    assert(!await moves(), 'stops when paused');
    await run(`document.getElementById('hero-pause').click()`);
    assert(await moves(), 'moves again after Play');
    for (const hand of ['mouse', 'keyboard']) {
        const [x, y] = await run(`(() => {
            const b = document.querySelector('.hand-${hand} .hand-area').getBoundingClientRect();
            return [b.x + b.width / 2, b.y + b.height * .8];
        })()`);
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, pointerType: 'mouse' });
        await sleep(200);
        assert.deepEqual(await run(`['mouse', 'keyboard'].filter((h) =>
            document.querySelector('.hand-' + h + ' .finger').getAnimations().length)`), [hand], `only the ${hand} hand moves`);
    }
    assert(await run(`document.getElementById('avatar-copy').getAttribute('href')`), 'fingers have their picture');
    await run(`document.getElementById('contact').scrollIntoView({ behavior: 'instant' })`);
    assert(!await moves(), 'stops when scrolled away');

    await load('reduce');
    assert(!await moves(), 'still under reduced motion');
    assert(await run(`(() => {
        const c = document.getElementById('hero-canvas');
        return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(Boolean);
    })()`), 'reduced motion still shows a picture');
    assert.deepEqual(errors, [], 'no script errors');
    console.log('Hero graph: all checks passed');
} finally {
    clearTimeout(giveUp);
    const closed = new Promise((r) => chrome.once('exit', r));
    if (chrome.kill()) await closed;
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(0);
