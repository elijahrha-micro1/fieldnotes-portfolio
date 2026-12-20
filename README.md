# Fieldnotes

Elijah Aikens' operational portfolio and 30-day progress tracker. React + TypeScript frontend, Express API, PostgreSQL in production, and SQLite for local development. Built for GitHub and Render.

## What works

- Public project gallery, search, domain filters, blended category colors, project briefs, and a 30-day roadmap.
- The current 30-day curriculum, with 40 source records and the expanded continuity/reconstitution preparation. Military Resources is excluded.
- Local editing for project status, public write-ups, private notes, source links, and publication.
- PNG, JPEG, WebP, and PDF uploads (8 MB maximum); stored in the database rather than an ephemeral deployment filesystem.
- Course progress and optional earned credential links. Reading reviews and short modules are not labeled as professional certifications.
- Progress export, HTTP-only local editing sessions, write-origin checks, and private drafts.

The [Boise Fire Archive](https://boise-fire-archive.onrender.com/) is featured as a preliminary project on Overview and Projects. The challenge starts at Day 1 and its progress counts cover only the 30 scheduled projects. No challenge day is seeded as completed or published. Planned project card motifs are labeled illustrative.

## Run locally

Requires Node 24 and pnpm 12.23.0:

```sh
corepack pnpm install
corepack pnpm dev
```

Open http://127.0.0.1:5173. The API runs at http://127.0.0.1:3001. Local progress is saved in `.data/portfolio.db` (ignored by Git). Click **Edit locally** to enable editing on this Mac. The local process can use an authorized PostgreSQL connection through the `DATABASE_URL` environment variable when administering shared data.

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
4. Deploy and verify `/api/health`. Optionally set `PUBLIC_URL` to the final HTTPS URL. The service binds `0.0.0.0` on Render's `PORT`.

Use a provider's complete database URL, including its required TLS options. Do not disable certificate verification. A `?sslmode=require` Neon connection string is supported by the PostgreSQL driver.

The hosted portfolio and shared calendar are viewable without signing in. The optional **Edit with Google** control grants calendar editing to one configured Google account. Local editing also works for the portfolio. The restricted Facebook alert endpoint continues to accept qualifying event additions.

For Google calendar editing, register a Google web OAuth client with `/api/auth/calendar/google/callback` on the deployed HTTPS origin as its redirect URI. Set `FIELDNOTES_GOOGLE_CLIENT_ID`, `FIELDNOTES_GOOGLE_CLIENT_SECRET`, and `FIELDNOTES_CALENDAR_EDITOR_EMAIL` in Render. The Blueprint generates `FIELDNOTES_CALENDAR_SESSION_SECRET`. Sign-in requests the `openid` and `email` scopes.

The one-time 2027 town calendar import reads a private Render file named **fieldnotes-town-events.json**. The import appends eligible events and records completion in the database. Keep the event file out of the public source repository.

A private Render file named **fieldnotes-town-shortlist.json** may supply `candidateIds` for that import. The one-time cleanup retains selected events during months with lodging or a pre-existing priority event in the same or a neighboring region. It preserves all other calendar entries and archives excluded imports in the planner database.

Free Render web services can sleep when idle. The frontend/API are one service for a simple first deployment; they can be split later.

## Publish a day's work

Open a day, choose **Update progress & publish**, add a chart upload or an external app/artifact URL, public findings, and source links. Set status to **Complete** and enable publication. Private notes remain owner-only. Charts and PDFs can be uploaded directly; independently hosted interactive tools are linked from their project pages.

## Design system

- Forest green, warm tan, paper white, near-black.
- Fire: emergency orange. Logistics: golden yellow. Conflict: forest green.
- Cross-domain projects blend their category colors. Neutral conservation work uses tan.
- Graph-paper preview grids, topographic contour motifs, and monospaced field labels.

## Source files

- `src/main.tsx`: public portfolio, tracker, and owner forms.
- `src/styles.css`: responsive palette, grids, and contours.
- `server/index.mjs`: API, owner access, uploads, and publication.
- `server/store.mjs`: local SQLite and production PostgreSQL storage.
- `data/challenge.json`: the agreed 30-day plan and learning sources.
- `render.yaml`: Render deployment configuration.

The Micro1 email is for hosting and repository account identity. It is not automatically published as a portfolio contact address.
