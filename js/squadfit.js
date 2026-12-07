/* "In the gym": weekly training stats from SquadFit, in the "Off the clock" section.

   Off until data/life.js sets window.LIFE.squadfit.endpoint. With no endpoint the block
   stays hidden. If the request fails, a quiet "rest day" line replaces it, never an error.

   The endpoint answers GET with JSON, totals only (no single sets, no body weight, no food):

     {
       "updatedAt": "2026-12-07T06:30:00Z",          // when these totals were computed
       "streakDays": 12,                              // consecutive days with a logged workout
       "week": {                                      // last 7 days
         "workouts": 4,
         "goal": 5,                                   // optional
         "volumeKg": 18250                            // sum of weight × reps
       },
       "muscleGroups": [                              // last 7 days, any order
         { "name": "Chest", "sets": 14 },
         { "name": "Legs", "sets": 18 }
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
    if (!block || !host || !config || !config.endpoint) return;

    const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);

    const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);
    const int = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
    const one = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

    // 18250 kg -> "18.3 t"; under a tonne stays in kg
    const volume = (kg) => (kg >= 1000
        ? { value: one.format(kg / 1000), unit: 't' }
        : { value: int.format(kg), unit: 'kg' });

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

    const tile = (label, value, unit, note) => `
        <div class="sf-tile">
            <dt>${esc(label)}</dt>
            <dd><span class="sf-value">${esc(value)}</span>${unit ? `<span class="sf-unit">${esc(unit)}</span>` : ''}</dd>
            ${note ? `<dd class="sf-note">${esc(note)}</dd>` : ''}
        </div>`;

    const render = (d) => {
        const streak = num(d.streakDays);
        const week = d.week || {};
        const workouts = num(week.workouts);
        const goal = num(week.goal);
        const kg = num(week.volumeKg);

        const tiles = [];
        if (streak != null) tiles.push(tile('Streak', int.format(streak), streak === 1 ? 'day' : 'days'));
        if (workouts != null) {
            tiles.push(tile('Workouts', int.format(workouts), '', goal ? `goal ${int.format(goal)} a week` : 'last 7 days'));
        }
        if (kg != null) {
            const v = volume(kg);
            tiles.push(tile('Lifted', v.value, v.unit, 'last 7 days'));
        }

        const groups = (Array.isArray(d.muscleGroups) ? d.muscleGroups : [])
            .map((g) => ({ name: String(g.name || ''), sets: num(g.sets) }))
            .filter((g) => g.name && g.sets > 0)
            .sort((a, b) => b.sets - a.sets);
        const max = groups.length ? groups[0].sets : 0;

        const split = groups.length ? `
            <figure class="sf-split">
                <figcaption>Sets by muscle group, last 7 days</figcaption>
                <ul>
                    ${groups.map((g) => `
                    <li title="${esc(g.name)}: ${g.sets} ${g.sets === 1 ? 'set' : 'sets'}">
                        <span class="sf-name">${esc(g.name)}</span>
                        <span class="sf-track" aria-hidden="true"><span class="sf-bar" style="width: ${((g.sets / max) * 100).toFixed(1)}%"></span></span>
                        <span class="sf-count">${int.format(g.sets)}</span>
                    </li>`).join('')}
                </ul>
            </figure>` : '';

        const pr = d.latestPr && d.latestPr.exercise && num(d.latestPr.weightKg) != null ? `
            <p class="sf-pr">
                <span class="sf-pr-tag">Latest PR</span>
                ${esc(d.latestPr.exercise)} · ${esc(one.format(num(d.latestPr.weightKg)))} kg${d.latestPr.date ? ` · ${esc(date(d.latestPr.date))}` : ''}
            </p>` : '';

        if (!tiles.length && !split && !pr) return rest();

        const updated = d.updatedAt ? ago(d.updatedAt) : '';
        host.innerHTML = `
            ${tiles.length ? `<dl class="sf-tiles">${tiles.join('')}</dl>` : ''}
            ${split}
            ${pr}
            <p class="sf-source">Live from SquadFit, my workout tracker${updated ? ` · updated ${esc(updated)}` : ''}</p>`;
    };

    const rest = () => {
        host.innerHTML = '<p class="sf-rest">The stats are taking a rest day. Check back later.</p>';
    };

    block.hidden = false;
    host.setAttribute('aria-busy', 'true');
    host.innerHTML = '<p class="sf-rest">Loading this week’s training…</p>';

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);

    fetch(config.endpoint, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then(render)
        .catch(rest)
        .finally(() => {
            clearTimeout(timer);
            host.removeAttribute('aria-busy');
        });
})();
