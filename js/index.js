(() => {
    'use strict';

    const root = document.documentElement;
    root.classList.add('js');

    /* ---------- Theme ---------- */

    const themeToggle = document.getElementById('theme-toggle');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

    const currentTheme = () =>
        root.getAttribute('data-theme') || (prefersDark.matches ? 'dark' : 'light');

    const syncThemeColor = () => {
        const bg = getComputedStyle(document.body).backgroundColor;
        document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bg));
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncPressed = () => themeToggle.setAttribute('aria-pressed', String(currentTheme() === 'dark'));

    const applyTheme = (next) => {
        root.setAttribute('data-theme', next);
        try { localStorage.setItem('theme', next); } catch (e) { /* storage unavailable */ }
        syncThemeColor();
        syncPressed();
    };
    syncPressed();
    prefersDark.addEventListener('change', syncPressed);

    // Ease the light <-> dark change with a cross-fade instead of an abrupt brightness jump
    themeToggle.addEventListener('click', () => {
        const next = currentTheme() === 'dark' ? 'light' : 'dark';
        if (document.startViewTransition && !reducedMotion.matches) {
            document.startViewTransition(() => applyTheme(next));
        } else {
            applyTheme(next);
        }
    });

    /* ---------- Header + mobile menu ---------- */

    const header = document.getElementById('header');
    const nav = document.getElementById('nav');
    const menuToggle = document.getElementById('menu-toggle');

    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const setMenu = (open) => {
        nav.classList.toggle('open', open);
        menuToggle.classList.toggle('menu-open', open);
        menuToggle.setAttribute('aria-expanded', String(open));
        menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };

    menuToggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));

    // While the menu is open, Tab cycles through the toggle and the links only;
    // Escape closes it and puts focus back on the toggle
    document.addEventListener('keydown', (e) => {
        if (!nav.classList.contains('open')) return;
        if (e.key === 'Escape') {
            setMenu(false);
            menuToggle.focus();
            return;
        }
        if (e.key !== 'Tab') return;
        const stops = [menuToggle, ...nav.querySelectorAll('a')];
        const at = stops.indexOf(document.activeElement);
        const next = at === -1 ? 0 : (at + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
        e.preventDefault();
        stops[next].focus();
    });
    // Never trap the user: a tap anywhere outside the open menu dismisses it
    document.addEventListener('pointerdown', (e) => {
        if (nav.classList.contains('open') && !nav.contains(e.target) && !menuToggle.contains(e.target)) {
            setMenu(false);
        }
    });

    /* ---------- Reveal on scroll ---------- */

    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    const observeReveals = (scope = document) => {
        scope.querySelectorAll('.reveal:not(.visible)').forEach((el) => revealObserver.observe(el));
    };

    // Stagger the hero entrance
    document.querySelectorAll('.hero .reveal').forEach((el, i) => el.style.setProperty('--delay', `${i * 90}ms`));
    observeReveals();

    /* ---------- Active nav link ---------- */

    const navLinks = [...nav.querySelectorAll('a')];
    const sections = navLinks
        .map((a) => document.querySelector(a.getAttribute('href')))
        .filter(Boolean);

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            navLinks.forEach((a) => {
                const isCurrent = a.getAttribute('href') === `#${entry.target.id}`;
                a.classList.toggle('active', isCurrent);
                if (isCurrent) a.setAttribute('aria-current', 'location');
                else a.removeAttribute('aria-current');
            });
        });
    }, { rootMargin: '-45% 0px -50% 0px' });

    sections.forEach((s) => sectionObserver.observe(s));

    /* ---------- Projects (from data/projects.js) ---------- */

    const featuredHost = document.getElementById('projects-featured');
    const earlierWrap = document.getElementById('projects-earlier');
    const earlierList = document.getElementById('projects-earlier-list');

    const escapeHtml = (str) => String(str).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);

    const ARROW = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"/></svg>`;

    // One line of mono text, at most five items: the project's own 'stack', or its first technologies
    const stackLine = (p) => {
        const items = (Array.isArray(p.stack) && p.stack.length ? p.stack : p.technologies || []).slice(0, 5);
        return items.length ? `<p class="project-stack">${items.map(escapeHtml).join(' · ')}</p>` : '';
    };

    const link = (url, text, label) => `<a class="text-link" href="${escapeHtml(url)}" target="_blank" rel="noopener"
        aria-label="${escapeHtml(label)}">${text} ${ARROW}</a>`;

    // The screenshot, or nothing while 'image' is still empty
    const screenshot = (p) => {
        if (!p.image) return '';
        const srcset = p.imageSrcset ? ` srcset="${escapeHtml(p.imageSrcset)}" sizes="(min-width: 768px) 46vw, 92vw"` : '';
        return `<img class="project-shot" src="${escapeHtml(p.image)}"${srcset} alt="Screenshot of ${escapeHtml(p.title)}"
            width="1600" height="1000" loading="lazy" decoding="async">`;
    };

    // The project's steps as a small flow, always on one row
    const flow = (p) => (Array.isArray(p.diagram) && p.diagram.length ? `
        <ol class="flow" aria-label="How ${escapeHtml(p.title)} works">
            ${p.diagram.map((step) => `<li><span class="flow-step">${escapeHtml(step)}</span></li>`).join('')}
        </ol>` : '');

    const featuredCard = (p) => `
        <article class="project project-feature reveal">
            <div class="project-body">
                <h3 class="project-title">${escapeHtml(p.title)}</h3>
                <p class="project-desc">${escapeHtml(p.problem || '')}</p>
                ${p.learned ? `
                <div class="project-learned">
                    <h4>What I learned</h4>
                    <p>${escapeHtml(p.learned)}</p>
                </div>` : ''}
                ${stackLine(p)}
                <p class="project-links">
                    ${p.liveUrl ? link(p.liveUrl, 'Live site', `Live site for ${p.title}`) : ''}
                    ${link(p.githubUrl, 'Code', `Code for ${p.title}`)}
                    ${p.writeupUrl ? link(p.writeupUrl, 'How I built it', `How I built ${p.title}, on DEV`) : ''}
                </p>
            </div>
            <div class="project-media">
                ${screenshot(p)}
                ${flow(p)}
            </div>
        </article>`;

    const earlierRow = (p) => `
        <li class="earlier-item">
            <p class="earlier-head">
                <span class="earlier-name">${escapeHtml(p.title)}</span>
                ${p.year ? `<span class="earlier-year">${escapeHtml(p.year)}</span>` : ''}
            </p>
            <p class="earlier-desc">${escapeHtml(p.problem || '')}</p>
            ${link(p.githubUrl, 'Code', `Code for ${p.title}`)}
        </li>`;

    const projects = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];
    const featured = projects.filter((p) => p.featured);
    const earlier = projects.filter((p) => !p.featured);

    if (featuredHost && featured.length) {
        featuredHost.innerHTML = featured.map(featuredCard).join('');
        observeReveals(featuredHost);
    }
    if (earlierWrap && earlier.length) {
        earlierList.innerHTML = earlier.map(earlierRow).join('');
        earlierWrap.hidden = false;
    }

    /* ---------- Latest articles (live from the DEV API) ---------- */

    const articlesWrap = document.getElementById('articles');
    const articlesList = document.getElementById('articles-list');

    const articleRow = (a) => {
        const date = new Date(a.published_at);
        const shown = isNaN(date) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        const minutes = Number(a.reading_time_minutes) || 1;
        return `
        <li>
            <a class="article" href="${escapeHtml(a.url)}" target="_blank" rel="noopener">
                <span class="article-title">${escapeHtml(a.title)}</span>
                <span class="article-meta">
                    ${shown ? `<time datetime="${escapeHtml(a.published_at)}">${shown}</time>` : ''}
                    <span>${minutes} min read</span>
                </span>
                ${ARROW}
            </a>
        </li>`;
    };

    // The page ships with the articles as of the last edit. If the request fails or
    // returns nothing, that static list simply stays.
    const loadArticles = async () => {
        if (!articlesWrap || !window.fetch) return;
        const username = articlesWrap.dataset.devUsername;
        const limit = Number(articlesWrap.dataset.limit) || 4;
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), 8000);
        try {
            const res = await fetch(
                `https://dev.to/api/articles?username=${encodeURIComponent(username)}&per_page=${limit}`,
                { signal: abort.signal }
            );
            if (!res.ok) return;
            const articles = await res.json();
            if (!Array.isArray(articles) || !articles.length) return;
            articlesList.innerHTML = articles.slice(0, limit).map(articleRow).join('');
        } catch (e) {
            /* offline, blocked or timed out */
        } finally {
            clearTimeout(timer);
        }
    };

    loadArticles();

    /* ---------- Copy email ---------- */

    const copyBtn = document.getElementById('copy-email');
    const copyStatus = document.getElementById('copy-status');
    let copyTimer;

    const copyText = async (text) => {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }
        // Fallback for file:// and older browsers
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (!ok) throw new Error('copy failed');
    };

    if (copyBtn) {
        const label = copyBtn.querySelector('.copy-label');
        copyBtn.addEventListener('click', async () => {
            clearTimeout(copyTimer);
            try {
                await copyText(copyBtn.dataset.email);
                copyBtn.classList.add('copied');
                label.textContent = 'Copied';
                copyStatus.textContent = 'Email address copied to clipboard';
            } catch (e) {
                // Select the address on the page so one shortcut finishes the job
                const email = document.querySelector('.contact-email');
                const textNode = email && [...email.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
                if (textNode) {
                    const range = document.createRange();
                    const start = textNode.textContent.indexOf(copyBtn.dataset.email);
                    range.setStart(textNode, Math.max(0, start));
                    range.setEnd(textNode, start >= 0 ? start + copyBtn.dataset.email.length : textNode.length);
                    const sel = window.getSelection();
                    sel.removeAllRanges();
                    sel.addRange(range);
                }
                const keys = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘C' : 'Ctrl+C';
                label.textContent = `Press ${keys}`;
                copyStatus.textContent = `Could not copy automatically. The address is selected: press ${keys} to copy it.`;
            }
            copyTimer = setTimeout(() => {
                copyBtn.classList.remove('copied');
                label.textContent = 'Copy';
                copyStatus.textContent = '';
            }, copyBtn.classList.contains('copied') ? 2000 : 6000);
        });
    }

    /* ---------- Footer year ---------- */

    document.getElementById('year').textContent = new Date().getFullYear();
})();
