# Fieldnotes

Elijah Aikens' operational portfolio and 30-day progress tracker. React + TypeScript frontend, Express API, PostgreSQL in production, and SQLite for local development. Built for GitHub and Render.

## What works

- Public project gallery, search, domain filters, blended category colors, project briefs, and a 30-day roadmap.
- The current 30-day curriculum, with 40 source records and the expanded continuity/reconstitution preparation. Military Resources is excluded.
- Owner editing for project status, public write-ups, private notes, source links, and publication.
- PNG, JPEG, WebP, and PDF uploads (8 MB maximum); stored in the database rather than an ephemeral deployment filesystem.
- Course progress and optional earned credential links. Reading reviews and short modules are not labeled as professional certifications.
- Progress export, HTTP-only owner sessions, write-origin checks, and private drafts.
- Four playable pixel-art simulation prototypes, with a shared scenario contract, original sprite atlas, resource ledger and JSON after-action reports.

Nothing is seeded as completed or published. Card motifs are labeled illustrative. This app is the portfolio host, not one of the completed challenge deliverables.

## Run locally

Requires Node 24 and pnpm 12.23.0:

```sh
corepack pnpm install
corepack pnpm dev
```

Open http://127.0.0.1:5173. The API runs at http://127.0.0.1:3001. Local progress is saved in `.data/portfolio.db` (ignored by Git). Click **Manage** to enter owner mode on the local preview.

For a production build:

```sh
corepack pnpm build
corepack pnpm test
```

On a standard Node installation, npm can also install the dependencies, but Render uses the committed pnpm lockfile.

## Deploy to Render

1. Push this directory as a GitHub repository. Use the work account agreed for this project.
2. In Render, create a Blueprint from the repository's `render.yaml`. It defines a free Node web service and does not create paid resources.
3. Provide `DATABASE_URL` from a PostgreSQL database (Neon or Render). Production intentionally requires PostgreSQL so progress and uploads survive deployments. A free Render PostgreSQL trial is time-limited; select a durable database before relying on it for the portfolio.
4. Render generates `ADMIN_KEY`. Retrieve it privately from the service's Environment settings. Use it through **Manage** on the live portfolio; do not put it in the repository, project notes, or screenshots.
5. Deploy and verify `/api/health`. Optionally set `PUBLIC_URL` to the final HTTPS URL. The service binds `0.0.0.0` on Render's `PORT`.

Use a provider's complete database URL, including its required TLS options. Do not disable certificate verification. A `?sslmode=require` Neon connection string is supported by the PostgreSQL driver.

Free Render web services can sleep when idle. The frontend/API are one service for a simple first deployment; they can be split later.

## Publish a day's work

Open a day, choose **Update progress & publish**, add a chart upload or an external app/artifact URL, public findings, and source links. Set status to **Complete** and enable publication. Private notes remain owner-only. Charts and PDFs can be uploaded directly; independently hosted interactive tools are linked from their project pages.

## Design system

- Forest green, warm tan, paper white, near-black.
- Fire: emergency orange. Logistics: golden yellow. Conflict: forest green.
- Cross-domain projects blend their category colors. Neutral conservation work uses tan.
- Graph-paper preview grids, topographic contour motifs, and monospaced field labels.

## Simulation framework

Open `/?view=games`. The games are extensions to the core portfolio artifacts, not extra certification requirements. They do not automatically complete or publish a challenge day.

| Extension | Build day | Learning applied |
| --- | --- | --- |
| Drop Zone — air dispatch | 20 | FEMA IS-230.E: Fundamentals of Emergency Management; FEMA IS-27: Orientation to FEMA Logistics |
| Capitalist Warmonger — fictional market | 21 | Finance and Budgets In Emergencies; Building Conflict Sensitive Interventions for Management and Support Staff |
| Grant Frontier — conservation teams | 27 | Security Risk Management Essentials Certificate; How To Set Up and Run A Response Operation |
| Chokepoint — shipping | 29 | FEMA IS-238: Critical Concepts of Supply Chain Flow and Resilience; FEMA IS-52: Introduction to Disaster Logistics and Supply Chain Management |

All paired sources finish by the extension day in the existing study sequence. These courses supply the operational concepts; they are not advertised as game-development or stock-trading courses. The core day's study/build allowance does not include completing a polished game; keep these prototypes small and expand them after the core artifact.

The implementation uses the existing React + TypeScript stack, with a shared SVG renderer rather than a separate dependency for each game:

```text
Scenario data / source adapter
            ↓
Versioned scenario contract + seeded rules
            ↓
Shared pixel atlas → playfield + command desk
            ↓
Resource ledger → telemetry + JSON after-action report
```

- `src/games/scenarios.ts`: replaceable, fictional scenario datasets with provenance.
- `src/games/catalog.ts`: game metadata, mission definitions, market news and corridor parameters.
- `src/games/engine.ts`: deterministic state transitions and resource accounting; no rendering or network access. Given the same seed, snapshot and actions, it produces the same outcome.
- `src/games/Sprites.tsx`: original code-native 8×8 pixel sprites shared across games and cover art, plus common terrain tiles.
- `src/games/Games.tsx` / `games.css`: common navigation, playfield, keyboard-accessible controls, charts, instructions, records and exports.
- `server/game-sources.mjs`: the fixed-URL IMO aggregate adapter at `/api/games/context`. Cached for 15 minutes with a 5-second timeout and 2 MB response limit; no API keys or vessel positions. Concurrent requests share one upstream request.

The IMO adapter extracts the cumulative incident count and reporting date. A successful fetch is marked `live` only when the reporting date is within seven days; older reporting or a failed refresh after a successful fetch is `stale`. If unavailable, the dated 27 November 2026 reference snapshot is explicitly labeled `snapshot`. Each shipping run locks its source snapshot. The toy insurance fee is `min(400, round(confirmedIncidents / 10) * 20)` dollars. It is not a route-risk estimate. All routes, daily hazard probabilities, fees and blockade events are fictional.

Recent completed-run summaries are browser-local (20 maximum). Full metrics, chart series, source snapshot and the latest 100 log entries can be downloaded as JSON at any point; exports label unfinished runs `playing` or `ready`. No game data is written into the owner's progress database. Use the exported dataset to build post-operation charts or compare strategies with a fixed seed.

`tests/games.test.mjs` exercises winnable missions, end conditions, immutability, budget conservation, invalid orders and course sequencing. `tests/game-sources.test.mjs` checks parsing, concurrent request caching and honest offline fallback.

## Source files

- `src/main.tsx`: public portfolio, tracker, and owner forms.
- `src/styles.css`: responsive palette, grids, and contours.
- `server/index.mjs`: API, owner access, uploads, and publication.
- `server/store.mjs`: local SQLite and production PostgreSQL storage.
- `data/challenge.json`: the agreed 30-day plan and learning sources.
- `render.yaml`: Render deployment configuration.

The Micro1 email is for hosting and repository account identity. It is not automatically published as a portfolio contact address.
