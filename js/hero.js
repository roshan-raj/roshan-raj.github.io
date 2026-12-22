/* The hero's living event graph: a slowly turning 3D graph with the portrait as its hub.
   Every node hangs off the nearest node closer to the hub, so an event can travel in to
   the hub or cascade out from it. Decoration only: hidden from screen readers, faint
   behind the text, and a single still frame under reduced motion. */
(() => {
    'use strict';

    const hero = document.getElementById('home');
    const canvas = document.getElementById('hero-canvas');
    const pauseBtn = document.getElementById('hero-pause');
    const copy = hero.querySelector('.hero-copy');
    const frame = hero.querySelector('.portrait-frame');
    const avatar = frame.querySelector('.avatar');
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

    const SPREAD = 1.9;      // outermost node, in portrait heights from the hub
    const REACH = 180;       // how far the cursor pulls, px
    const MAX_PULSES = 260;
    const clamp01 = (v) => Math.min(1, Math.max(0, v));

    let W = 0;
    let H = 0;
    let hub = { x: 0, y: 0, unit: 1 };
    let quietBox = null;     // the text's rectangle
    let nodes = [];          // nodes[0] is the hub
    let links = [];          // extra mesh lines that carry no events
    let pulses = [];         // { child, inward, t, speed }: one event on the edge child <-> parent
    let rings = [];          // shockwaves leaving the hub, age in seconds
    let color = {};
    let time = 0;
    let nextBroadcast = .2;
    let nextArrival = 1.6;
    const mouse = { x: 0, y: 0, on: false, pull: 0, tiltX: 0, tiltY: 0 };

    /* ---------- Graph ---------- */

    const build = (count) => {
        // Seeded, so every visit and every resize gives the same graph
        let seed = 7;
        const random = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
        nodes = Array.from({ length: count }, (_, i) => {
            const r = i ? .5 + (SPREAD - .5) * Math.pow(i / count, .8) : 0;
            const up = random() * 2 - 1;
            const turn = random() * Math.PI * 2;
            const flat = Math.sqrt(1 - up * up);
            return {
                r, x: r * flat * Math.cos(turn), y: r * up * .62, z: r * flat * Math.sin(turn),
                size: 1.3 + random() * 2.2, phase: random() * 6.28,
                parent: null, children: [], flash: 0, near: false, sx: 0, sy: 0, depth: 1, seen: 1
            };
        });
        const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        links = [];
        nodes.forEach((n, i) => {
            if (!i) return;
            // Nodes are sorted by distance from the hub, so earlier ones are closer in
            const inner = nodes.slice(0, i).sort((a, b) => gap(n, a) - gap(n, b));
            n.parent = inner[0];
            n.parent.children.push(n);
            inner.slice(1, 3).forEach((m) => { if (m !== nodes[0]) links.push([n, m]); });
        });
        pulses = [];
        rings = [];
    };

    /* ---------- Events ---------- */

    const send = (child, inward) => {
        if (pulses.length < MAX_PULSES) pulses.push({ child, inward, t: 0, speed: 1.3 + Math.random() * .9 });
    };

    const broadcast = () => {
        nodes[0].flash = 1;
        rings.push(0);
        nodes[0].children.forEach((n) => send(n, false));
    };

    const arrive = (p) => {
        const at = p.inward ? p.child.parent : p.child;
        at.flash = 1;
        if (!p.inward) at.children.forEach((n) => send(n, false));
        else if (at.parent) send(at, true);
    };

    /* ---------- One step ---------- */

    // 1 in the open, falling to a whisper behind the text
    const quiet = (x, y) => {
        const dx = Math.max(quietBox.left - x, 0, x - quietBox.right);
        const dy = Math.max(quietBox.top - y, 0, y - quietBox.bottom);
        return .13 + .87 * clamp01(Math.hypot(dx, dy) / 70);
    };

    const step = (dt) => {
        time += dt;
        if (time > nextBroadcast) {
            broadcast();
            nextBroadcast = time + 4.5;
        }
        if (time > nextArrival) {
            send(nodes[1 + Math.floor(Math.random() * (nodes.length - 1))], true);
            nextArrival = time + .3;
        }

        const ease = 1 - Math.exp(-dt * 5);
        mouse.pull += ((mouse.on ? 1 : 0) - mouse.pull) * ease;
        mouse.tiltY += ((mouse.on ? (mouse.x / W - .5) * .7 : 0) - mouse.tiltY) * ease;
        mouse.tiltX += ((mouse.on ? (mouse.y / H - .5) * -.5 : 0) - mouse.tiltX) * ease;

        rings = rings.map((age) => age + dt).filter((age) => age < 2.4);

        const spin = time * .11 + mouse.tiltY;
        const tilt = .16 + mouse.tiltX;
        const [cs, ss, ct, st] = [Math.cos(spin), Math.sin(spin), Math.cos(tilt), Math.sin(tilt)];
        nodes.forEach((n, i) => {
            n.flash *= Math.exp(-dt * 2.6);
            const x = n.x * cs + n.z * ss;
            const z = n.z * cs - n.x * ss;
            const bob = i ? Math.sin(time * .9 + n.phase) * .025 : 0;
            const y = (n.y + bob) * ct - z * st;
            n.depth = 3.6 / (3.6 + z * ct + n.y * st);
            let sx = hub.x + x * hub.unit * n.depth;
            let sy = hub.y + y * hub.unit * n.depth;

            // Shockwave: a shove outward as the ring passes
            const dist = Math.hypot(sx - hub.x, sy - hub.y) || 1;
            rings.forEach((age) => {
                const off = (dist - ringRadius(age)) / 60;
                const shove = 16 * Math.exp(-off * off) * (1 - age / 2.4);
                sx += (sx - hub.x) / dist * shove;
                sy += (sy - hub.y) / dist * shove;
            });

            // Cursor: nearby nodes lean in, and a newly reached one fires its events
            const reach = Math.hypot(mouse.x - sx, mouse.y - sy);
            const near = i > 0 && mouse.on && reach < REACH;
            if (near && !n.near && n.flash < .3) {
                n.flash = 1;
                n.children.forEach((c) => send(c, false));
                send(n, true);
            }
            n.near = near;
            n.lean = i ? mouse.pull * Math.pow(clamp01(1 - reach / REACH), 2) : 0;
            n.sx = sx + (mouse.x - sx) * n.lean * .45;
            n.sy = sy + (mouse.y - sy) * n.lean * .45;
            // Opening: the graph grows out of the portrait over the first 1.5 seconds
            n.grown = i ? clamp01((time / 1.5 * (SPREAD + .5) - n.r) / .5) : 1;
            n.seen = quiet(n.sx, n.sy) * n.grown;
        });

        const arrived = [];
        pulses = pulses.filter((p) => {
            p.t += dt * p.speed;
            if (p.t >= 1) arrived.push(p);
            return p.t < 1;
        });
        arrived.forEach(arrive);
    };

    const ringRadius = (age) => hub.unit * (.35 + SPREAD * (1 - Math.pow(1 - age / 2.4, 2)));

    /* ---------- Drawing ---------- */

    const glow = (x, y, radius, alpha) => {
        ctx.globalAlpha = clamp01(alpha);
        ctx.drawImage(color.glow, x - radius, y - radius, radius * 2, radius * 2);
    };

    const line = (x1, y1, x2, y2, alpha) => {
        ctx.globalAlpha = clamp01(alpha);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    };

    // The avatar floats, leans towards the cursor and swells with each burst from the hub.
    // translate, rotate and scale are separate from transform, which the hover lift uses.
    const poseAvatar = () => {
        const k = rings.length ? rings[rings.length - 1] * 6 : 0;
        const beat = k * Math.exp(1 - k); // up in a sixth of a second, gone in about one
        const [leanX, leanY] = [mouse.tiltX * .8, mouse.tiltY * .8];
        avatar.style.translate = `${mouse.tiltY * 8}% ${Math.sin(time * 1.5) * 1.6 - 1.6 - mouse.tiltX * 8}%`;
        avatar.style.rotate = `${leanX} ${leanY} .0001 ${Math.hypot(leanX, leanY)}rad`;
        avatar.style.scale = 1 + beat * .035;
        frame.style.setProperty('--beat', beat);
    };

    const draw = () => {
        poseAvatar();
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, W, H);
        if (color.dark) ctx.globalCompositeOperation = 'lighter';

        glow(hub.x, hub.y, hub.unit * (1.05 + nodes[0].flash * .2), .3 + nodes[0].flash * .35);

        ctx.strokeStyle = color.accent;
        ctx.lineWidth = 1.5;
        rings.forEach((age) => {
            ctx.globalAlpha = .22 * Math.pow(1 - age / 2.4, 2);
            ctx.beginPath();
            ctx.arc(hub.x, hub.y, ringRadius(age), 0, Math.PI * 2);
            ctx.stroke();
        });

        ctx.lineWidth = .8;
        links.forEach(([a, b]) => line(a.sx, a.sy, b.sx, b.sy,
            Math.min(a.seen, b.seen) * (.2 + (a.lean + b.lean) * .5) * a.depth));

        nodes.forEach((n) => {
            if (!n.parent) return;
            const p = n.parent;
            const seen = Math.min(n.seen, quiet((n.sx + p.sx) / 2, (n.sy + p.sy) / 2));
            ctx.lineWidth = 1.2 * n.depth;
            line(p.sx, p.sy, p.sx + (n.sx - p.sx) * n.grown, p.sy + (n.sy - p.sy) * n.grown,
                seen * (.42 + n.flash * .4 + n.lean) * n.depth);
        });

        nodes.forEach((n) => {
            if (!n.parent) return;
            const lit = Math.max(n.flash, n.lean);
            const size = n.size * n.depth * (1 + lit * .9);
            glow(n.sx, n.sy, size * (4 + lit * 5), n.seen * (.25 + lit * .7));
            ctx.globalAlpha = clamp01(n.seen * (.55 + lit) * n.depth);
            ctx.fillStyle = lit > .35 ? color.core : color.accent;
            ctx.beginPath();
            ctx.arc(n.sx, n.sy, size, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.strokeStyle = color.core;
        ctx.fillStyle = color.core;
        pulses.forEach(({ child, inward, t }) => {
            const [a, b] = inward ? [child, child.parent] : [child.parent, child];
            const at = (k) => [a.sx + (b.sx - a.sx) * k, a.sy + (b.sy - a.sy) * k];
            const [x, y] = at(t);
            const seen = quiet(x, y) * child.grown;
            // A comet: three tail pieces, each longer and fainter
            [.12, .24, .38].forEach((tail) => {
                ctx.lineWidth = 2.2 * child.depth;
                line(...at(Math.max(0, t - tail)), x, y, seen * .3);
            });
            glow(x, y, 13 * child.depth, seen * .9);
            ctx.globalAlpha = seen;
            ctx.beginPath();
            ctx.arc(x, y, 2.1 * child.depth, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;
    };

    /* ---------- Size and theme ---------- */

    const measure = () => {
        const box = hero.getBoundingClientRect();
        const c = copy.getBoundingClientRect();
        const f = frame.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        W = box.width;
        H = box.height;
        canvas.width = Math.round(W * ratio);
        canvas.height = Math.round(H * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        quietBox = { left: c.left - box.left, right: c.right - box.left, top: c.top - box.top, bottom: c.bottom - box.top };
        // One column (see the 820px rules in index.css): the portrait is small, so scale to the page
        const narrow = W <= 820;
        hub = {
            x: f.left - box.left + f.width / 2,
            y: f.top - box.top + f.height / 2,
            unit: narrow ? Math.max(f.height, W * .4) : f.height
        };
        const count = narrow ? 80 : 170;
        if (nodes.length !== count) build(count);
    };

    const readTheme = () => {
        const css = getComputedStyle(document.documentElement);
        const token = (name) => css.getPropertyValue(name).trim();
        const theme = document.documentElement.getAttribute('data-theme');
        color = {
            dark: theme ? theme === 'dark' : prefersDark.matches,
            accent: token('--accent-primary'),
            core: token('--text-primary'),
            glow: document.createElement('canvas')
        };
        // The glow is drawn once here and stamped, far cheaper than shadowBlur every frame
        color.glow.width = color.glow.height = 128;
        const g = color.glow.getContext('2d');
        const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        fade.addColorStop(0, 'rgba(0, 0, 0, .8)');
        fade.addColorStop(.35, 'rgba(0, 0, 0, .25)');
        fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = fade;
        g.fillRect(0, 0, 128, 128);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color.accent;
        g.fillRect(0, 0, 128, 128);
    };

    /* ---------- Running ---------- */

    let paused = false;
    let onScreen = true;
    let request = 0;
    let last = 0;

    const loop = (now) => {
        step(Math.min(.05, Math.max(0, (now - last) / 1000)));
        last = now;
        draw();
        request = requestAnimationFrame(loop);
    };

    const sync = () => {
        cancelAnimationFrame(request);
        if (reducedMotion.matches) {
            // Still version: run past the opening unseen, then show that one frame
            while (time < 3) step(.05);
            draw();
        } else if (!paused && onScreen) {
            last = performance.now();
            request = requestAnimationFrame(loop);
        }
    };

    const redraw = () => {
        step(0);
        draw();
    };

    pauseBtn.addEventListener('click', () => {
        paused = !paused;
        pauseBtn.classList.toggle('is-paused', paused);
        pauseBtn.setAttribute('aria-label', paused ? 'Play background animation' : 'Pause background animation');
        sync();
    });

    hero.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const box = hero.getBoundingClientRect();
        mouse.x = e.clientX - box.left;
        mouse.y = e.clientY - box.top;
        mouse.on = true;
    });
    hero.addEventListener('pointerleave', () => { mouse.on = false; });

    const themeChanged = () => {
        readTheme();
        redraw();
    };
    new MutationObserver(themeChanged)
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    prefersDark.addEventListener('change', themeChanged);
    reducedMotion.addEventListener('change', sync);

    // The finger cut-outs reuse whichever size the browser picked, so nothing extra downloads
    const img = avatar.querySelector('img');
    const copyPicture = () => document.getElementById('avatar-copy').setAttribute('href', img.currentSrc);
    img.addEventListener('load', copyPicture);
    if (img.complete) copyPicture();

    readTheme();
    measure();
    const resized = new ResizeObserver(() => {
        measure();
        redraw();
    });
    [hero, copy, frame].forEach((el) => resized.observe(el));
    new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
    }).observe(hero);
})();
