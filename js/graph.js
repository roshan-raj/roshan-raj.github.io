/* "How it all connects": roles, concepts, projects and skills as one graph.
   Data comes from data/graph.js and data/projects.js; layout from d3-force.

   The layout is computed once, before anything is drawn: seeded starting positions,
   the two roles pinned left (first job) and right (current job), and a fixed number
   of simulation ticks, so the same screen width always gives the same picture.
   Node-plus-label boxes are kept apart so no two labels overlap, and the drawing is
   fitted to the frame. After that only dragging moves anything.

   Below 600 px wide the skills are left out; projects then link straight to the roles
   and projects they share a skill with. Dragging is off there, so the page scrolls. */
(() => {
    'use strict';

    const host = document.getElementById('skills-graph');
    const block = host && host.closest('.skills-graph');
    const list = document.getElementById('skills-graph-list');
    const cfg = window.SKILL_GRAPH;
    const d3 = window.d3;

    // Without the data or the layout library, the nested list stands in, visibly
    if (!host || !block || !cfg || !d3 || !d3.forceSimulation) {
        if (block) block.classList.add('graph-fallback');
        return;
    }

    const caption = document.getElementById('skills-graph-caption');
    const resetBtn = document.getElementById('skills-graph-reset');
    const HINT = caption.textContent;
    const NARROW = 600;
    const MAX_HEIGHT = 520;
    const PAD = 24;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const el = (name, attrs = {}, text) => {
        const node = document.createElementNS(SVG_NS, name);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
        if (text != null) node.textContent = text;
        return node;
    };

    // Shape size (half-width) and label size per kind
    const KIND = {
        role: { r: 14, font: 15 },
        concept: { r: 10, font: 15 },
        project: { r: 12, font: 14 },
        skill: { r: 5, font: 13 }
    };

    /* ---------- Nodes and links ---------- */

    const build = (withSkills) => {
        const nodes = [];
        const links = [];
        const index = new Map();

        const add = (type, label, extra = {}) => {
            const id = `${type}:${label}`;
            if (!index.has(id)) {
                const node = { id, type, label, neighbours: new Set(), ...KIND[type], ...extra };
                index.set(id, node);
                nodes.push(node);
            }
            return index.get(id);
        };
        const link = (a, b) => {
            if (!a || !b || a === b || a.neighbours.has(b.id)) return;
            a.neighbours.add(b.id);
            b.neighbours.add(a.id);
            links.push({ source: a, target: b });
        };
        const byLabel = (label) => index.get(`role:${label}`) || index.get(`project:${label}`);

        const skills = new Set(cfg.skills);
        const excluded = new Set((cfg.projects && cfg.projects.exclude) || []);
        const extra = (cfg.projects && cfg.projects.extraSkills) || {};
        const projects = (Array.isArray(window.PROJECTS) ? window.PROJECTS : [])
            .filter((p) => !excluded.has(p.title))
            .map((p) => ({
                title: p.title,
                skills: [...(p.technologies || []), ...(extra[p.title] || [])].filter((t) => skills.has(t))
            }));
        const roles = Object.entries(cfg.roles).map(([name, role]) => ({ name, ...role }));

        // Order matters: it is also the Tab order
        roles.forEach((r) => add('role', r.name, { period: r.period, side: r.side, current: Boolean(r.current) }));
        Object.keys(cfg.concepts).forEach((name) => add('concept', name));
        projects.forEach((p) => add('project', p.title, { skills: p.skills }));

        Object.entries(cfg.concepts).forEach(([name, where]) =>
            where.forEach((label) => link(index.get(`concept:${name}`), byLabel(label))));

        if (withSkills) {
            cfg.skills.forEach((name) => add('skill', name));
            roles.forEach((r) => r.skills.forEach((s) => link(index.get(`role:${r.name}`), index.get(`skill:${s}`))));
            projects.forEach((p) => p.skills.forEach((s) => link(index.get(`project:${p.title}`), index.get(`skill:${s}`))));
        } else {
            // Skills hidden: join what they would have joined
            const users = new Map();
            roles.forEach((r) => r.skills.forEach((s) => users.set(s, [...(users.get(s) || []), index.get(`role:${r.name}`)])));
            projects.forEach((p) => p.skills.forEach((s) => users.set(s, [...(users.get(s) || []), index.get(`project:${p.title}`)])));
            users.forEach((group) => group.forEach((a) => group.forEach((b) => {
                if (a.type === 'project' || b.type === 'project') link(a, b);
            })));
        }

        const live = nodes.filter((n) => n.neighbours.size);
        return { nodes: live, links, index };
    };

    // The graph must be one piece: say so loudly if a data change leaves an island
    const checkConnected = ({ nodes, index }) => {
        if (!nodes.length) return;
        const seen = new Set([nodes[0].id]);
        const queue = [nodes[0]];
        while (queue.length) {
            queue.shift().neighbours.forEach((id) => {
                if (!seen.has(id)) { seen.add(id); queue.push(index.get(id)); }
            });
        }
        if (seen.size !== nodes.length) {
            const islands = nodes.filter((n) => !seen.has(n.id)).map((n) => n.label);
            console.error(`Skills graph is not connected. Not linked to the rest: ${islands.join(', ')}. Fix data/graph.js.`);
        }
    };

    /* ---------- Caption ---------- */

    const listFormat = typeof Intl !== 'undefined' && Intl.ListFormat
        ? new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })
        : { format: (items) => items.join(', ') };

    const describe = (n, index) => {
        const of = (type) => [...n.neighbours].map((id) => index.get(id)).filter((m) => m.type === type).map((m) => m.label);
        const say = (lead, items) => (items.length ? `${lead} ${listFormat.format(items)}` : '');
        const ways = (items) => (items.length ? `${items.join(', ').toLowerCase()}.` : '');
        const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
        const sentence = (s) => (s ? `${cap(s)}.` : '');

        if (n.type === 'project') {
            const built = n.skills && n.skills.length ? n.skills : of('skill');
            const first = say('built with', built);
            return [first ? `${first}.` : '', cap(ways(of('concept')))].filter(Boolean).join(' ');
        }
        if (n.type === 'role') {
            return [`${n.period}.`, sentence(say('worked with', of('skill'))), cap(ways(of('concept')))].filter(Boolean).join(' ');
        }
        if (n.type === 'concept') {
            const roles = of('role');
            const projects = of('project');
            return sentence([say('applied as', roles), say('in', projects)].filter(Boolean).join(', and '));
        }
        return sentence([say('used in', of('project')), say('at work as', of('role'))].filter(Boolean).join('; '));
    };

    /* ---------- Layout ---------- */

    // A node's box covers its shape and the label under it
    const box = (n) => {
        const half = Math.max(n.r, n.labelWidth / 2) + 4;
        return { x1: n.x - half, x2: n.x + half, y1: n.y - n.r - 4, y2: n.y + n.r + 6 + n.font + 4 };
    };

    // Pushes overlapping boxes apart along the axis where they overlap least,
    // or only vertically (yOnly), which always converges: the frame grows instead
    const separate = (nodes, strength, apply, yOnly = false) => {
        let moved = false;
        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const a = nodes[i];
                const b = nodes[j];
                const A = box(a);
                const B = box(b);
                const ox = Math.min(A.x2, B.x2) - Math.max(A.x1, B.x1);
                const oy = Math.min(A.y2, B.y2) - Math.max(A.y1, B.y1);
                if (ox <= 0.5 || oy <= 0.5) continue;
                moved = true;
                const share = a.fx != null ? [0, 1] : b.fx != null ? [1, 0] : [0.5, 0.5];
                if (ox < oy && !yOnly) {
                    const sign = Math.sign(b.x - a.x) || (i % 2 ? 1 : -1);
                    apply(a, 'x', -sign * ox * share[0] * strength);
                    apply(b, 'x', sign * ox * share[1] * strength);
                } else {
                    const sign = Math.sign(b.y - a.y) || (j % 2 ? 1 : -1);
                    apply(a, 'y', -sign * oy * share[0] * strength);
                    apply(b, 'y', sign * oy * share[1] * strength);
                }
            }
        }
        return moved;
    };

    const boxForce = (strength) => {
        let nodes = [];
        const force = () => separate(nodes, strength, (n, axis, d) => { n[axis === 'x' ? 'vx' : 'vy'] += d; });
        force.initialize = (n) => { nodes = n; };
        return force;
    };

    // One run of the simulation at a given spread (1 = default distances and charge)
    const settle = (graph, width, height, spread) => {
        const { nodes, links } = graph;

        nodes.forEach((n, i) => {
            n.vx = n.vy = 0;
            if (n.type === 'role') {
                // The career reads left to right
                n.fx = n.x = width * (n.side === 'left' ? 0.14 : 0.86);
                n.fy = n.y = height * 0.5;
            } else {
                // Seeded spiral: the same start every time
                const angle = i * 2.399963;
                const dist = 22 * Math.sqrt(i + 1);
                n.x = width / 2 + dist * Math.cos(angle);
                n.y = height / 2 + dist * Math.sin(angle) * 0.7;
            }
        });

        const distance = (l) => {
            const types = new Set([l.source.type, l.target.type]);
            const base = types.has('skill') ? (types.has('role') ? 110 : 70) : 140;
            return base * spread;
        };

        const sim = d3.forceSimulation(nodes)
            .force('link', d3.forceLink(links).distance(distance).strength(0.5))
            .force('charge', d3.forceManyBody().strength(-260 * spread).distanceMax(420))
            .force('x', d3.forceX(width / 2).strength(0.03))
            .force('y', d3.forceY(height / 2).strength(0.1))
            .force('box', boxForce(0.6))
            .stop();
        for (let i = 0; i < 300; i++) sim.tick();

        // Finish with boxes alone until nothing overlaps. A row of nodes between the two
        // pinned roles can jam sideways, so after a while only vertical moves are allowed.
        const nudge = (n, axis, d) => { if (n.fx == null) n[axis] += d; };
        for (let i = 0; i < 1000; i++) {
            if (!separate(nodes, 0.5, nudge, i >= 200)) break;
        }
        const boxes = nodes.map(box);
        return Math.max(...boxes.map((b) => b.x2)) - Math.min(...boxes.map((b) => b.x1)) + PAD * 2;
    };

    // Lay out, then adjust the spread until the drawing is about as wide as the frame,
    // so labels show at close to their real size. Deterministic: same width, same result.
    // Narrow screens: no simulation, just layers in two columns. Roles on top (first
    // job left, current job right), then concepts, then projects.
    const layers = (graph, width) => {
        let y = 0;
        ['role', 'concept', 'project'].forEach((type) => {
            const row = graph.nodes.filter((n) => n.type === type)
                .sort((a, b) => (a.side === 'left' ? -1 : 0) - (b.side === 'left' ? -1 : 0));
            row.forEach((n, i) => {
                n.x = width * (i % 2 ? 0.74 : 0.26);
                n.y = y + Math.floor(i / 2) * 72;
            });
            y += Math.ceil(row.length / 2) * 72 + 24;
        });
        const nudge = (n, axis, d) => { n[axis] += d; };
        for (let i = 0; i < 200; i++) {
            if (!separate(graph.nodes, 0.5, nudge, true)) break;
        }
    };

    const layout = (graph, width) => {
        if (width < NARROW) {
            layers(graph, width);
            graph.nodes.forEach((n) => { n.home = { x: n.x, y: n.y }; });
            return;
        }
        const height = 460;
        let spread = Math.min(1.3, Math.max(0.6, width / 1100));
        for (let i = 0; i < 4; i++) {
            const drawn = settle(graph, width, height, spread);
            const ratio = width / drawn;
            if (ratio > 0.96 && ratio < 1.04) break;
            spread = Math.min(1.6, Math.max(0.45, spread * ratio));
        }
        graph.nodes.forEach((n) => { n.home = { x: n.x, y: n.y }; });
    };

    /* ---------- Render ---------- */

    let graph = null;
    let svg = null;
    let nodeEls = new Map();
    let linkEls = [];
    let selectedId = null;
    let hoverId = null;
    let builtFor = 0;
    let dragged = false;

    const paint = () => {
        const focus = graph.index.get(hoverId || selectedId);
        svg.classList.toggle('has-focus', Boolean(focus));
        graph.nodes.forEach((n) => {
            const g = nodeEls.get(n.id);
            g.classList.toggle('is-on', Boolean(focus) && (n === focus || focus.neighbours.has(n.id)));
            g.classList.toggle('is-selected', n.id === selectedId);
            g.setAttribute('aria-pressed', String(n.id === selectedId));
        });
        linkEls.forEach(({ line, l }) => line.classList.toggle('is-on', Boolean(focus) && (l.source === focus || l.target === focus)));
    };

    // Arrow keys walk the dots in the graph's own order (roles, concepts, projects, skills)
    const STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last' };
    const rove = (id, focus = false) => {
        nodeEls.forEach((g, key) => g.setAttribute('tabindex', key === id ? '0' : '-1'));
        if (focus && nodeEls.get(id)) nodeEls.get(id).focus();
    };

    const select = (id) => {
        selectedId = id;
        const n = graph.index.get(id);
        caption.replaceChildren();
        if (n) {
            const strong = document.createElement('strong');
            strong.textContent = n.label;
            caption.append(strong, `: ${describe(n, graph.index)}`);
        } else {
            caption.textContent = HINT;
        }
        paint();
    };

    const place = () => {
        graph.nodes.forEach((n) => nodeEls.get(n.id).setAttribute('transform', `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`));
        linkEls.forEach(({ line, l }) => {
            line.setAttribute('x1', l.source.x.toFixed(1));
            line.setAttribute('y1', l.source.y.toFixed(1));
            line.setAttribute('x2', l.target.x.toFixed(1));
            line.setAttribute('y2', l.target.y.toFixed(1));
        });
    };

    // Fit the drawing to the frame: the node boxes plus padding become the viewBox
    const fit = () => {
        const boxes = graph.nodes.map((n) => box({ ...n, x: n.home.x, y: n.home.y }));
        const x1 = Math.min(...boxes.map((b) => b.x1)) - PAD;
        const y1 = Math.min(...boxes.map((b) => b.y1)) - PAD;
        const w = Math.max(...boxes.map((b) => b.x2)) + PAD - x1;
        const h = Math.max(...boxes.map((b) => b.y2)) + PAD - y1;
        svg.setAttribute('viewBox', `${x1.toFixed(1)} ${y1.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
        const shown = Math.min(MAX_HEIGHT, host.clientWidth * (h / w));
        svg.style.height = `${Math.round(shown)}px`;
    };

    const shape = (n) => {
        if (n.type === 'project') {
            return el('rect', { x: -n.r, y: -n.r, width: n.r * 2, height: n.r * 2, rx: 5, class: 'graph-shape' });
        }
        return el('circle', { r: n.r, class: 'graph-shape' });
    };

    const toSvgPoint = (ev) => {
        const pt = svg.createSVGPoint();
        pt.x = ev.clientX;
        pt.y = ev.clientY;
        return pt.matrixTransform(svg.getScreenCTM().inverse());
    };

    const attachDrag = (g, n) => {
        let start = null;
        g.addEventListener('pointerdown', (ev) => {
            if (ev.button || builtFor < NARROW) return;
            start = { x: ev.clientX, y: ev.clientY };
            dragged = false;
            try { g.setPointerCapture(ev.pointerId); } catch (e) { /* pointer already gone */ }
        });
        g.addEventListener('pointermove', (ev) => {
            if (!start) return;
            if (!dragged && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 5) return;
            dragged = true;
            g.classList.add('is-dragging');
            const p = toSvgPoint(ev);
            n.x = p.x;
            n.y = p.y;
            place();
            resetBtn.hidden = false;
        });
        const end = () => {
            start = null;
            g.classList.remove('is-dragging');
        };
        g.addEventListener('pointerup', end);
        g.addEventListener('pointercancel', end);
    };

    const render = () => {
        const width = host.clientWidth;
        if (!width) return;
        builtFor = width;
        graph = build(width >= NARROW);
        checkConnected(graph);

        svg = el('svg', {
            class: 'graph-svg',
            role: 'group',
            'aria-label': 'Graph of roles, concepts, projects and skills. Use the arrow keys to move between dots and Enter to see what one connects to.'
        });
        svg.classList.toggle('is-static', width < NARROW);
        const linkLayer = el('g', { class: 'graph-links', 'aria-hidden': 'true' });
        svg.appendChild(linkLayer);
        host.replaceChildren(svg);

        nodeEls = new Map();
        graph.nodes.forEach((n) => {
            const g = el('g', {
                class: `graph-node graph-${n.type}`,
                role: 'button',
                // One tab stop for the whole graph; the arrow keys move between dots
                tabindex: -1,
                'aria-pressed': 'false',
                'aria-label': `${n.label}, ${n.type}, ${n.neighbours.size} ${n.neighbours.size === 1 ? 'connection' : 'connections'}`
            });
            g.appendChild(el('circle', { r: Math.max(n.r + 8, 16), class: 'graph-hit' }));
            g.appendChild(shape(n));
            const text = el('text', { y: n.r + 6 + n.font * 0.8, class: 'graph-label' }, n.label);
            g.appendChild(text);
            svg.appendChild(g);
            n.labelWidth = text.getComputedTextLength() || n.label.length * n.font * 0.6;
            nodeEls.set(n.id, g);

            g.addEventListener('pointerenter', (ev) => {
                if (ev.pointerType !== 'mouse') return;
                hoverId = n.id;
                paint();
            });
            g.addEventListener('pointerleave', () => {
                if (hoverId !== n.id) return;
                hoverId = null;
                paint();
            });
            g.addEventListener('focus', () => { hoverId = n.id; rove(n.id); paint(); });
            g.addEventListener('blur', () => { if (hoverId === n.id) { hoverId = null; paint(); } });
            g.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (dragged) { dragged = false; return; }
                select(n.id);
            });
            g.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    select(n.id);
                } else if (ev.key === 'Escape') {
                    select(null);
                } else if (ev.key in STEP) {
                    ev.preventDefault();
                    const order = graph.nodes;
                    const at = order.indexOf(n);
                    const to = STEP[ev.key] === 'first' ? 0
                        : STEP[ev.key] === 'last' ? order.length - 1
                        : (at + STEP[ev.key] + order.length) % order.length;
                    rove(order[to].id, true);
                }
            });
            attachDrag(g, n);
        });

        linkEls = graph.links.map((l) => ({ l, line: linkLayer.appendChild(el('line', { class: 'graph-link' })) }));

        layout(graph, width);
        fit();
        place();
        resetBtn.hidden = true;

        // Open with nothing picked, so every dot reads at full strength
        const keep = selectedId && graph.index.get(selectedId) ? selectedId : null;
        select(keep);
        rove(keep || (graph.nodes[0] && graph.nodes[0].id));
    };

    // A click on empty space clears the selection
    host.addEventListener('click', (ev) => {
        if (!ev.target.closest('.graph-node')) select(null);
    });

    resetBtn.addEventListener('click', () => {
        graph.nodes.forEach((n) => { n.x = n.home.x; n.y = n.home.y; });
        place();
        resetBtn.hidden = true;
    });

    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && selectedId && block.contains(document.activeElement)) select(null);
    });

    const start = () => {
        render();
        // Re-lay out only when the width really changes, never on every pixel
        let timer;
        new ResizeObserver(() => {
            const w = host.clientWidth;
            if (!w || Math.abs(w - builtFor) < 40 && (w < NARROW) === (builtFor < NARROW)) {
                if (w && graph) fit();
                return;
            }
            clearTimeout(timer);
            timer = setTimeout(render, 150);
        }).observe(host);
    };

    // Measure labels in the real fonts, so their boxes are right. fonts.ready alone can
    // resolve before Inter is even requested, so ask for the three label faces first.
    const fonts = document.fonts && document.fonts.load
        ? Promise.all(['400 13px Inter', '500 14px Inter', '600 15px Inter'].map((f) => document.fonts.load(f))).catch(() => {})
        : Promise.resolve();
    fonts.then(start);
})();
