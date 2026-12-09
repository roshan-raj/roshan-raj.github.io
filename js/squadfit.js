/* "In the gym": training stats from SquadFit, in the "Off the clock" section.

   Off until data/life.js sets window.LIFE.squadfit.endpoint. The block stays hidden until a
   good response arrives; if the request fails or the JSON is not the shape below, it stays
   hidden. Never an error message.

   The endpoint answers GET with JSON, totals only (no single sets, no body weight, no food):

     {
       "updatedAt": "2026-12-07T06:30:00Z",          // when these totals were computed
       "streakDays": 12,                              // consecutive days with a logged workout
       "week": { "workouts": 0, "goal": 3, "volumeKg": 0 },          // Monday to today; drives the goal
       "last7Days": { "workouts": 5, "sets": 72, "volumeKg": 50250 }, // today and the 6 days before
       "muscleGroups": [                              // same 7 days, highest volume first
         { "group": "Legs", "volumeKg": 29350 },
         { "group": "Chest", "volumeKg": 8025 }
       ],
       "latestPr": { "exercise": "Bench press", "weightKg": 70, "date": "2026-12-03" }  // or null
     }

   The API must allow this site's origin:
     Access-Control-Allow-Origin: https://roshansidequest.com
   and should be cached (for example 15 minutes at the CDN), since every page view calls it. */
(() => {
    'use strict';

    const config = window.LIFE && window.LIFE.squadfit;
    const block = document.getElementById('squadfit-block');
    const host = document.getElementById('squadfit');
    if (!block || !host || !config || !config.endpoint || !window.fetch) return;

    const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);

    const num = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
    const int = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
    const one = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const kgs = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

    // 56 600 kg -> "56.6 t"; under a tonne stays in whole kg
    const volume = (kg) => (kg >= 1000
        ? { value: one.format(kg / 1000), unit: 't' }
        : { value: int.format(Math.round(kg)), unit: 'kg' });

    const date = (iso) => {
        const d = new Date(iso);
        return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    };

    const ago = (iso) => {
        const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
        if (!Number.isFinite(mins) || mins < 0) return '';
        if (mins < 60) return `${Math.max(mins, 1)} min ago`;
        if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
        return `${Math.round(mins / 1440)} d ago`;
    };

    const tile = (label, value, unit, ...notes) => `
        <div class="sf-tile">
            <dt>${esc(label)}</dt>
            <dd><span class="sf-value">${esc(value)}</span>${unit ? `<span class="sf-unit">${esc(unit)}</span>` : ''}</dd>
            ${notes.filter(Boolean).map((n, i) => `<dd class="sf-note${i ? ' sf-note-small' : ''}">${esc(n)}</dd>`).join('')}
        </div>`;

    // One stacked bar of volume per muscle group, with a legend of names and shares
    const split = (list) => {
        const groups = (Array.isArray(list) ? list : [])
            .map((g) => ({ name: String(g.group || ''), kg: num(g.volumeKg) }))
            .filter((g) => g.name && g.kg > 0)
            .sort((a, b) => b.kg - a.kg);
        const total = groups.reduce((sum, g) => sum + g.kg, 0);
        if (!total) return '';
        const parts = groups.map((g, i) => ({ ...g, i, pct: (g.kg / total) * 100 }));
        return `
            <figure class="sf-split">
                <figcaption>Volume by muscle group, last 7 days</figcaption>
                <div class="sf-stack" aria-hidden="true">
                    ${parts.map((g) => `<span class="sf-seg sf-seg-${Math.min(g.i, 5)}" style="width: ${g.pct.toFixed(2)}%"></span>`).join('')}
                </div>
                <ul class="sf-legend">
                    ${parts.map((g) => `
                    <li><span class="sf-swatch sf-seg-${Math.min(g.i, 5)}" aria-hidden="true"></span>${esc(g.name)} <span class="sf-pct">${Math.round(g.pct)}%</span></li>`).join('')}
                </ul>
            </figure>`;
    };

    const render = (d) => {
        const rolling = d && d.last7Days;
        const workouts = rolling ? num(rolling.workouts) : null;
        const kg = rolling ? num(rolling.volumeKg) : null;
        // Older API without the rolling window: its weekly figures reset on Monday, so show nothing
        if (workouts == null || kg == null) return;

        const streak = num(d.streakDays);
        const goal = num(d.week && d.week.goal);

        let body;
        if (workouts === 0) {
            // Never a row of zeros
            body = '<p class="sf-rest">Rest week. Back soon.</p>';
        } else {
            const tiles = [];
            if (streak != null) tiles.push(tile('Streak', int.format(streak), streak === 1 ? 'day' : 'days'));
            tiles.push(tile('Workouts', int.format(workouts), '', 'last 7 days', goal ? `weekly goal ${int.format(goal)}` : ''));
            const v = volume(kg);
            tiles.push(tile('Lifted', v.value, v.unit, 'last 7 days'));
            body = `<dl class="sf-tiles">${tiles.join('')}</dl>${split(d.muscleGroups)}`;
        }

        const pr = d.latestPr && d.latestPr.exercise && num(d.latestPr.weightKg) != null ? `
            <p class="sf-pr">
                <span class="sf-pr-tag">Latest PR</span>
                ${esc(d.latestPr.exercise)} · ${esc(kgs.format(num(d.latestPr.weightKg)))} kg${d.latestPr.date ? ` · ${esc(date(d.latestPr.date))}` : ''}
            </p>` : '';

        const updated = d.updatedAt ? ago(d.updatedAt) : '';
        host.innerHTML = `
            ${body}
            ${pr}
            <p class="sf-source">Live from SquadFit, my workout tracker${updated ? ` · updated ${esc(updated)}` : ''}</p>`;
        block.hidden = false;
    };

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);

    fetch(config.endpoint, { signal: ctrl.signal })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then(render)
        .catch(() => { block.hidden = true; })
        .finally(() => clearTimeout(timer));
})();
