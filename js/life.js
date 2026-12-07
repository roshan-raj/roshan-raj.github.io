/* "Off the clock": a travel map with postcards.
   Content lives in data/life.js. Empty fields render as dashed placeholders. */
(() => {
    'use strict';

    const data = window.LIFE;
    const mapHost = document.getElementById('travel-map');
    const tabs = document.getElementById('travel-tabs');
    const card = document.getElementById('postcard');
    if (!data || !mapHost || !card) return;

    const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);

    const missing = (label) => `<span class="todo">${esc(label)}</span>`;
    const text = (value, label) => (value ? esc(value) : missing(label));

    // Each JPEG has 480 and 960 px WebP copies next to it (name-480.webp, name-960.webp).
    // The frames are at most about 360 px wide, so these cover 1x to 3x screens.
    const webp = (src, w) => src.replace(/\.jpe?g$/i, `-${w}.webp`);
    const photo = (p, label) => p && p.src
        ? `<picture>
               <source type="image/webp" sizes="(max-width: 480px) 46vw, 360px"
                   srcset="${esc(webp(p.src, 480))} 480w, ${esc(webp(p.src, 960))} 960w">
               <img src="${esc(p.src)}" alt="${esc(p.alt || '')}" width="400" height="500" loading="lazy" decoding="async"${p.focus ? ` style="object-position: ${esc(p.focus)}"` : ''}>
           </picture>`
        : `<span class="photo-empty" role="img" aria-label="Photo to come">
               <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
                   stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                   <rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/>
                   <path d="M21 16l-5-5-8 8"/></svg>
               ${esc(label)}
           </span>`;

    /* ---------- Map ---------- */

    // Plain equirectangular projection over India's latitude and longitude range.
    // Layers, bottom to top: grid, landmass, route arc from Home, pins.
    const LON = [68, 98];
    const LAT = [6, 37];
    const W = 300;
    const H = 330;
    const PAD = 28;
    const x = (lon) => PAD + ((lon - LON[0]) / (LON[1] - LON[0])) * (W - PAD * 2);
    const y = (lat) => PAD + ((LAT[1] - lat) / (LAT[1] - LAT[0])) * (H - PAD * 2);

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const el = (name, attrs = {}, content) => {
        const node = document.createElementNS(SVG_NS, name);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
        if (content != null) node.textContent = content;
        return node;
    };

    // The map is a picture for screen readers; the tabs beside it are the way in
    const svg = el('svg', {
        viewBox: `0 0 ${W} ${H}`,
        class: 'map-svg',
        role: 'img',
        'aria-label': `Map of India showing trips from home in ${data.home ? data.home.name : 'Bengaluru'} to ${data.places.map((p) => p.name).join(', ')}. Use the place tabs to read about each one.`
    });

    const grid = el('g', { class: 'map-grid', 'aria-hidden': 'true' });
    for (let lon = 70; lon <= 95; lon += 5) {
        grid.appendChild(el('line', { x1: x(lon), y1: y(LAT[1]), x2: x(lon), y2: y(LAT[0]) }));
        grid.appendChild(el('text', { x: x(lon), y: H - 8, class: 'map-tick' }, `${lon}°E`));
    }
    for (let lat = 10; lat <= 35; lat += 5) {
        grid.appendChild(el('line', { x1: x(LON[0]), y1: y(lat), x2: x(LON[1]), y2: y(lat) }));
        grid.appendChild(el('text', { x: 4, y: y(lat) + 3, class: 'map-tick map-tick-lat' }, `${lat}°N`));
    }
    svg.appendChild(grid);

    const ring = (pts) => 'M' + pts.map(([lon, lat]) => `${x(lon).toFixed(1)} ${y(lat).toFixed(1)}`).join('L') + 'Z';
    // Landmass from data/india-outline.js; the map still works without it
    if (Array.isArray(window.INDIA_OUTLINE)) {
        svg.appendChild(el('path', { class: 'map-land', d: window.INDIA_OUTLINE.map(ring).join(''), 'aria-hidden': 'true' }));
    }

    // Compass, balancing the islands in the empty south-west corner
    const compass = el('g', { class: 'map-compass', 'aria-hidden': 'true' });
    const cx = x(70.5);
    const cy = y(8.6);
    compass.appendChild(el('path', { d: `M${cx} ${cy - 13}L${cx + 4} ${cy}L${cx} ${cy - 3}L${cx - 4} ${cy}Z` }));
    compass.appendChild(el('text', { x: cx, y: cy - 17, 'text-anchor': 'middle' }, 'N'));
    svg.appendChild(compass);

    // Route from Home to the selected place, redrawn on every selection. A dashed
    // trail is revealed by an animated solid mask, so the dashes stay put while it draws.
    const routeLayer = el('g', { class: 'map-route', 'aria-hidden': 'true' });
    svg.appendChild(routeLayer);
    const arcPath = (x1, y1, x2, y2) => {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const qx = mx - (y2 - y1) * 0.2;
        const qy = my + (x2 - x1) * 0.2;
        return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${qx.toFixed(1)} ${qy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    };
    const drawRoute = (p) => {
        routeLayer.replaceChildren();
        if (!data.home) return;
        const d = arcPath(x(data.home.lon), y(data.home.lat), x(p.lon), y(p.lat));
        const mask = el('mask', { id: 'map-route-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H });
        mask.appendChild(el('path', { d, pathLength: 100, class: 'map-route-reveal' }));
        routeLayer.appendChild(mask);
        routeLayer.appendChild(el('path', { d, class: 'map-route-trail', mask: 'url(#map-route-mask)' }));
    };

    // Home, as a reference point
    if (data.home) {
        const hx = x(data.home.lon);
        const hy = y(data.home.lat);
        const home = el('g', { class: 'map-home', 'aria-hidden': 'true' });
        home.appendChild(el('rect', { x: hx - 4, y: hy - 4, width: 8, height: 8, rx: 1.5 }));
        home.appendChild(el('text', { x: hx + 9, y: hy + 3.5, 'text-anchor': 'start' }, `Home · ${data.home.name}`));
        svg.appendChild(home);
    }

    // A label sits right of its pin, or left near the east edge. A place can set
    // label: 'above' | 'below' | 'left' | 'right' when it would collide with another.
    const LABEL = {
        right: (px, py) => ({ x: px + 16, y: py + 4, anchor: 'start' }),
        left: (px, py) => ({ x: px - 16, y: py + 4, anchor: 'end' }),
        above: (px, py) => ({ x: px, y: py - 17, anchor: 'middle' }),
        below: (px, py) => ({ x: px, y: py + 26, anchor: 'middle' })
    };

    const pins = new Map();
    data.places.forEach((p) => {
        const px = x(p.lon);
        const py = y(p.lat);
        const side = LABEL[p.label] ? p.label : (px > W * 0.62 ? 'left' : 'right');
        const pos = LABEL[side](px, py);
        // Pins answer to the mouse; keyboard and screen-reader users have the tabs
        const g = el('g', { class: 'map-pin', 'data-id': p.id });
        g.appendChild(el('circle', { cx: px, cy: py, r: 16, class: 'map-pin-hit' }));
        g.appendChild(el('circle', { cx: px, cy: py, r: 11, class: 'map-pin-ring' }));
        g.appendChild(el('circle', { cx: px, cy: py, r: 5.5, class: 'map-pin-dot' }));
        g.appendChild(el('text', {
            x: pos.x,
            y: pos.y,
            class: 'map-pin-label',
            'text-anchor': pos.anchor
        }, p.name));
        g.addEventListener('click', () => select(p.id));
        pins.set(p.id, g);
        svg.appendChild(g);
    });

    mapHost.replaceChildren(svg);

    /* ---------- Tabs and postcard ---------- */

    // Tabs: one tab stop for the list, left/right arrows (and Home/End) move between places
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Places');
    card.setAttribute('role', 'tabpanel');
    card.setAttribute('tabindex', '0');
    card.removeAttribute('aria-live');
    tabs.innerHTML = data.places.map((p) =>
        `<li role="presentation"><button type="button" role="tab" id="trip-tab-${esc(p.id)}" data-id="${esc(p.id)}"
            aria-selected="false" aria-controls="postcard" tabindex="-1">${esc(p.name)}</button></li>`
    ).join('');
    const tabButtons = [...tabs.querySelectorAll('[role="tab"]')];
    tabButtons.forEach((b, i) => {
        b.addEventListener('click', () => select(b.dataset.id));
        b.addEventListener('keydown', (e) => {
            const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabButtons.length - 1 }[e.key];
            if (to == null) return;
            e.preventDefault();
            const next = tabButtons[(to + tabButtons.length) % tabButtons.length];
            next.focus();
            select(next.dataset.id);
        });
    });

    const renderCard = (p) => {
        const photos = (p.photos || []).slice(0, 3);
        while (photos.length < 2) photos.push(null);
        card.innerHTML = `
            <div class="postcard-photos postcard-photos-${photos.length}">
                ${photos.map((ph, i) => `<figure>${photo(ph, i === 0 ? 'Photo' : 'Another photo')}</figure>`).join('')}
            </div>
            <div class="postcard-body">
                <p class="postcard-meta">
                    <span>${esc(p.region)}</span>
                    <span>${text(p.month, 'Add month')}</span>
                </p>
                <h3 class="postcard-title">${esc(p.name)}</h3>
                <p class="postcard-line">${text(p.postcard, 'Add a postcard line')}</p>
                <p class="postcard-memory">${text(p.memory, 'Add one line on what stood out')}</p>
            </div>`;
    };

    let current = null;
    const select = (id) => {
        const p = data.places.find((place) => place.id === id);
        if (!p || id === current) return;
        current = id;
        pins.forEach((g, key) => g.classList.toggle('is-selected', key === id));
        tabButtons.forEach((b) => {
            const on = b.dataset.id === id;
            b.setAttribute('aria-selected', String(on));
            b.tabIndex = on ? 0 : -1;
        });
        card.setAttribute('aria-labelledby', `trip-tab-${id}`);
        renderCard(p);
        drawRoute(p);
    };

    select(data.places[0] && data.places[0].id);
})();
