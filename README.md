# roshansidequest.com

Roshan Raj's personal site: about, experience, an architecture walkthrough, projects,
writing, travel and contact. Plain HTML, CSS and JavaScript, with no build step and no
npm dependencies.

Live at <https://roshansidequest.com/>, served from S3 behind CloudFront.

## Running it locally

Serve the folder with any static server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

## Where things live

```
index.html          every section, with all text in the HTML so it reads with JS off
resume.html         printable resume (resume.pdf is built from it)
robots.txt, sitemap.xml
css/index.css       all styles, light and dark
fonts/              Fraunces, Inter and JetBrains Mono, self-hosted (Latin, weights in use)
assets/             avatar sizes, icons, link-preview card, project screenshots, travel photos
data/
    projects.js     the featured projects and "Earlier work"
    graph.js        skills, concepts and roles for the "How it all connects" graph
    architecture.js the Architecture walkthrough
    life.js         trips for "Off the clock"
    india-outline.js
js/
    index.js        theme, menu, reveals, Projects and Writing
    hero.js         the living event graph behind the hero
    graph.js        the skills graph (uses js/vendor/d3-force and its three helpers)
    architecture.js the Architecture walkthrough
    life.js         the map and trip postcards
    squadfit.js     the "Last 7 days" gym block, from the SquadFit public stats API
scripts/            not deployed: deploy, link-preview card and resume PDF builders,
                    and check-hero.mjs, which tests the hero graph in headless Chrome
```

To add or change a project, edit `data/projects.js`; the comment at its top lists the
fields. A project's technologies that match a skill in `data/graph.js` join the graph on
their own.

## Deploying

```sh
scripts/deploy.sh
```

It uploads everything except `scripts/` and the README, and stamps the uploaded
`index.html` with a `?v=<hash>` on each CSS, JS and data file and with this month in the
footer. It refuses to deploy while `index.html`, `resume.html` or `data/*.js` contain a
`TODO` marker; `ALLOW_DRAFTS=1 scripts/deploy.sh` overrides that.

After changing the link-preview card (`scripts/og-image.html`), run
`scripts/build-og-image.sh` with a new `VERSION` and update the `og:image` tags.
