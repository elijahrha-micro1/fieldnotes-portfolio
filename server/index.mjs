import express from 'express';
import multer from 'multer';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, randomUUID, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { createStore } from './store.mjs';
import { projectInput, safeUrl, statuses } from './validation.mjs';
import { eventInput, eventKeys, isPlannerStay, newPlannerEvents, plannerInput, sharedPlannerEvents, shortlistTownEvents, stayInput } from './planner.mjs';
import { googleCalendarAuth } from './google-calendar-auth.mjs';

const app = express();
const production = process.env.NODE_ENV === 'production';
const calendarGoogle = production && googleCalendarAuth({
  clientId: process.env.FIELDNOTES_GOOGLE_CLIENT_ID,
  clientSecret: process.env.FIELDNOTES_GOOGLE_CLIENT_SECRET,
  editorEmail: process.env.FIELDNOTES_CALENDAR_EDITOR_EMAIL,
  sessionSecret: process.env.FIELDNOTES_CALENDAR_SESSION_SECRET,
  publicUrl: process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL,
});
const calendarSlug = process.env.FIELDNOTES_CALENDAR_SLUG || '';
const calendarSlugFormat = /^[0-9a-f]{48}$/;
const plan = JSON.parse(readFileSync(new URL('../data/challenge.json', import.meta.url)));
const projectDays = new Set(plan.days.map(project => project.day));
const store = await createStore();
if (process.env.FIELDNOTES_PLANNER_SEED) {
  const initialEvents = plannerInput(JSON.parse(process.env.FIELDNOTES_PLANNER_SEED));
  await store.query('INSERT INTO event_planner(id,payload) VALUES(1,$1) ON CONFLICT(id) DO NOTHING', [JSON.stringify(initialEvents)]);
}
const calendarImport = process.env.FIELDNOTES_CALENDAR_IMPORT || '/etc/secrets/fieldnotes-town-events.json';
if (production && existsSync(calendarImport)) await importTownEvents(calendarImport);
const townShortlist = '/etc/secrets/fieldnotes-town-shortlist.json';
if (production && existsSync(townShortlist)) await applyTownShortlist(townShortlist);
const scheduledIds = new Set(plan.courses.filter(c => c.plannedFinish).map(c => c.id));
const localSessionKey = randomBytes(32);
const equal = (a, b) => { const left = Buffer.from(a); const right = Buffer.from(b); return left.length === right.length && timingSafeEqual(left, right); };
const sign = value => createHmac('sha256', localSessionKey).update(value).digest('base64url');
const isLocal = req => !production && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.get('host') || '');
const owner = req => {
  if (!isLocal(req)) return false;
  const cookie = (req.get('cookie') || '').split('; ').find(c => c.startsWith('fieldnotes_owner='))?.slice('fieldnotes_owner='.length);
  if (!cookie) return false;
  const [expires, signature] = cookie.split('.');
  return Number(expires) > Date.now() && Boolean(signature) && equal(sign(expires), signature);
};
app.disable('x-powered-by');
app.use((_req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); res.set('Referrer-Policy', 'strict-origin-when-cross-origin'); next(); });
app.use(express.json({ limit: '32kb' }));
app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use((req, res, next) => {
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    const origin = req.get('origin');
    const expected = process.env.PUBLIC_URL || `${production ? 'https' : 'http'}://${req.get('host')}`;
    const local = !production && ['http://127.0.0.1:5173', 'http://localhost:5173', 'http://127.0.0.1:3001'].includes(origin);
    if (!origin || (origin !== expected && !local)) return res.status(403).json({ error: 'Request origin is not allowed.' });
  }
  next();
});
const requireOwner = (req, res, next) => owner(req) ? next() : res.status(401).json({ error: 'Editing is available in the local workspace.' });
const canEditCalendar = req => owner(req) || Boolean(calendarGoogle && calendarGoogle.isEditor(req));
const requireCalendarEditor = (req, res, next) => canEditCalendar(req) ? next() : res.status(401).json({ error: 'Sign in to edit the calendar.' });
const unlisted = (_req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('Cache-Control', 'private, no-store');
  next();
};
const requireCalendarLink = (req, res, next) => {
  const { slug } = req.params;
  if (!calendarSlugFormat.test(slug) || !equal(slug, calendarSlug)) return res.sendStatus(404);
  next();
};
const signIn = res => { const expiry = String(Date.now() + 12 * 60 * 60 * 1000); res.set('Set-Cookie', `fieldnotes_owner=${expiry}.${sign(expiry)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`); res.json({ owner: true }); };
app.get('/api/health', async (_req, res) => { await store.query('SELECT 1'); res.json({ ok: true }); });
app.get('/api/session', (req, res) => res.json({ owner: owner(req), local: isLocal(req) }));
app.post('/api/auth/local', (req, res) => isLocal(req) ? signIn(res) : res.status(403).json({ error: 'Local access is unavailable.' }));
app.post('/api/auth/logout', (_req, res) => { res.set('Set-Cookie', 'fieldnotes_owner=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); res.json({ owner: false }); });
if (calendarGoogle) {
  app.get('/api/auth/calendar/google', calendarGoogle.start);
  app.get('/api/auth/calendar/google/callback', calendarGoogle.finish);
  app.post('/api/auth/calendar/logout', calendarGoogle.signOut);
}
app.get('/api/portfolio', async (req, res) => {
  const isOwner = owner(req);
  const projects = await store.query(isOwner ? 'SELECT * FROM projects' : "SELECT day, status, published, CASE WHEN published=1 THEN summary ELSE '' END AS summary, CASE WHEN published=1 THEN artifact_url ELSE '' END AS artifact_url, CASE WHEN published=1 THEN repo_url ELSE '' END AS repo_url, CASE WHEN published=1 THEN evidence_url ELSE '' END AS evidence_url, updated_at FROM projects");
  const courses = await store.query('SELECT * FROM courses');
  res.json({ plan, progress: projects, courseProgress: courses, owner: isOwner });
});
app.put('/api/projects/:day', requireOwner, async (req, res) => {
  const day = Number(req.params.day);
  if (!projectDays.has(day)) return res.status(404).json({ error: 'Project not found.' });
  let p;
  try { p = projectInput(req.body); } catch (e) { return res.status(400).json({ error: e.message }); }
  const stamp = new Date().toISOString();
  await store.query('INSERT INTO projects(day,status,published,summary,notes,artifact_url,repo_url,evidence_url,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(day) DO UPDATE SET status=excluded.status,published=excluded.published,summary=excluded.summary,notes=excluded.notes,artifact_url=excluded.artifact_url,repo_url=excluded.repo_url,evidence_url=excluded.evidence_url,updated_at=excluded.updated_at', [day, p.status, p.published ? 1 : 0, p.summary, p.notes, p.artifact_url, p.repo_url, p.evidence_url, stamp]);
  res.json({ ok: true });
});
app.put('/api/courses/:id', requireOwner, async (req, res) => {
  if (!scheduledIds.has(req.params.id)) return res.status(404).json({ error: 'Learning source not found.' });
  if (!statuses.includes(req.body.status)) return res.status(400).json({ error: 'Choose a valid learning status.' });
  let url;
  try { url = safeUrl(req.body.credential_url || ''); } catch (e) { return res.status(400).json({ error: e.message }); }
  const stamp = req.body.status === 'complete' ? new Date().toISOString() : '';
  await store.query('INSERT INTO courses(id,status,credential_url,completed_at) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET status=excluded.status,credential_url=excluded.credential_url,completed_at=excluded.completed_at', [req.params.id, req.body.status, url, stamp]);
  res.json({ ok: true });
});
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
app.post('/api/uploads', requireOwner, upload.single('file'), async (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'Choose a PNG, JPEG, WebP, or PDF file.' });
  const b = file.buffer;
  let mime;
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) mime = 'image/png';
  else if (b[0] === 255 && b[1] === 216 && b[2] === 255) mime = 'image/jpeg';
  else if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') mime = 'image/webp';
  else if (b.toString('ascii', 0, 5) === '%PDF-') mime = 'application/pdf';
  else return res.status(400).json({ error: 'Unsupported file. Upload a PNG, JPEG, WebP, or PDF.' });
  const id = randomUUID();
  await store.query('INSERT INTO assets(id,filename,mime,data) VALUES($1,$2,$3,$4)', [id, file.originalname.slice(0, 180), mime, b]);
  res.json({ url: `/assets/uploads/${id}`, mime });
});
app.get('/assets/uploads/:id', async (req, res) => {
  if (!/^[a-f0-9-]{36}$/.test(req.params.id)) return res.sendStatus(404);
  if (!owner(req)) {
    const attached = await store.query('SELECT day FROM projects WHERE published=1 AND artifact_url=$1', [`/assets/uploads/${req.params.id}`]);
    if (!attached.length) return res.sendStatus(404);
  }
  const rows = await store.query('SELECT * FROM assets WHERE id=$1', [req.params.id]);
  if (!rows.length) return res.sendStatus(404);
  const file = rows[0];
  res.set('Cache-Control', 'private, no-store').type(file.mime);
  res.set('Content-Security-Policy', "default-src 'none'; sandbox");
  res.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file.filename)}`);
  res.send(Buffer.from(file.data));
});
app.get('/api/export', requireOwner, async (_req, res) => res.attachment('fieldnotes-progress.json').json({ version: 1, exportedAt: new Date().toISOString(), projects: await store.query('SELECT * FROM projects'), courses: await store.query('SELECT * FROM courses') }));
async function readPlannerEvents() {
  const [planner] = await store.query('SELECT payload FROM event_planner WHERE id=1');
  return planner ? JSON.parse(planner.payload) : [];
}
async function calendarView(req, res) {
  const isOwner = canEditCalendar(req);
  const events = await readPlannerEvents();
  res.set('Cache-Control', 'no-store');
  res.vary('Cookie').json({ owner: isOwner, events: isOwner ? events : sharedPlannerEvents(events),
    ...(calendarGoogle ? { googleEditing: true } : {}) });
}
app.get('/api/event-calendar', unlisted, calendarView);
app.get('/api/event-calendar/:slug', unlisted, requireCalendarLink, calendarView);
app.get('/api/event-planner', requireCalendarEditor, async (_req, res) => {
  res.json({ version: 1, events: await readPlannerEvents() });
});
app.put('/api/event-planner', requireOwner, async (req, res) => {
  let events;
  try { events = plannerInput(req.body); } catch (error) { return res.status(400).json({ error: error.message }); }
  await store.query('INSERT INTO event_planner(id,payload) VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload', [JSON.stringify(events)]);
  res.json({ version: 1, events });
});
async function changePlanner(change) {
  await store.query("INSERT INTO event_planner(id,payload) VALUES(1,'[]') ON CONFLICT(id) DO NOTHING");
  for (let attempt = 0; attempt < 5; attempt++) {
    const [current] = await store.query('SELECT payload, removed, applied_imports FROM event_planner WHERE id=1');
    const events = JSON.parse(current.payload);
    const removed = JSON.parse(current.removed);
    const appliedImports = JSON.parse(current.applied_imports);
    const { next, result } = change(events, removed, appliedImports);
    if (!next) return result;
    const updated = await store.query(
      'UPDATE event_planner SET payload=$1, removed=$2, applied_imports=$3, archived_town_events=COALESCE($4, archived_town_events) WHERE id=1 AND payload=$5 AND removed=$6 AND applied_imports=$7 RETURNING id',
      [JSON.stringify(next.events), JSON.stringify(next.removed), JSON.stringify(next.appliedImports ?? appliedImports),
        next.archivedTownEvents ? JSON.stringify(next.archivedTownEvents) : null,
        current.payload, current.removed, current.applied_imports]);
    if (updated.length) return result;
  }
  return undefined;
}
async function importTownEvents(path) {
  const migration = '2027-shortlisted-towns';
  const [planner] = await store.query('SELECT applied_imports FROM event_planner WHERE id=1');
  if (planner && JSON.parse(planner.applied_imports).includes(migration)) return;

  const { events: records } = JSON.parse(readFileSync(path));
  const events = [];
  for (let offset = 0; offset < records.length; offset += 150) {
    events.push(...plannerInput({ version: 1, events: records.slice(offset, offset + 150) }));
  }
  const added = await changePlanner((existing, removed, appliedImports) => {
    if (appliedImports.includes(migration)) return { result: 0 };
    const additions = newPlannerEvents(existing, removed, events);
    return {
      next: { events: [...existing, ...additions], removed, appliedImports: [...appliedImports, migration] },
      result: additions.length,
    };
  });
  if (added === undefined) throw new Error('Could not apply the 2027 calendar import.');
  console.log('2027 town events imported:', added);
}
async function applyTownShortlist(path) {
  const migration = '2027-town-event-shortlist';
  const [planner] = await store.query('SELECT applied_imports FROM event_planner WHERE id=1');
  if (planner && JSON.parse(planner.applied_imports).includes(migration)) return;

  const { candidateIds } = JSON.parse(readFileSync(path));
  if (!Array.isArray(candidateIds) || !candidateIds.length ||
      candidateIds.some(id => typeof id !== 'string' || !/^town2027-[a-f0-9]{16}$/.test(id))) {
    throw new Error('The 2027 town shortlist needs valid event IDs.');
  }
  const archivedCount = await changePlanner((events, removed, appliedImports) => {
    if (appliedImports.includes(migration)) return { result: 0 };
    if (!appliedImports.includes('2027-shortlisted-towns')) return { result: 0 };
    const { active, archived } = shortlistTownEvents(events, candidateIds);
    return {
      next: { events: active, removed, appliedImports: [...appliedImports, migration], archivedTownEvents: archived },
      result: archived.length,
    };
  });
  if (archivedCount === undefined) throw new Error('Could not apply the 2027 town shortlist.');
  console.log('2027 town events archived:', archivedCount);
}
const plannerConflict = res => res.status(409).json({ error: 'The planner changed during the update. Try again.' });
async function saveStay(req, res, creating) {
  const { id } = req.params;
  if (creating && !/^lodging-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) {
    return res.status(400).json({ error: 'The new stay needs a valid ID.' });
  }
  const result = await changePlanner((events, removed) => {
    const index = events.findIndex(event => event.id === id);
    const existing = events[index];
    if (creating && existing) {
      if (isPlannerStay(existing)) return { result: { event: existing } };
      return { result: { status: 409, error: 'This stay ID is already in use.' } };
    }
    if (creating && removed.includes(id)) {
      return { result: { status: 409, error: 'This stay was removed. Open Add stay to start a new one.' } };
    }
    if (!creating && !isPlannerStay(existing)) {
      return { result: { status: 404, error: 'Stay not found.' } };
    }
    let event;
    try { event = stayInput(id, req.body, existing); }
    catch (error) { return { result: { status: 400, error: error.message } }; }
    return { next: { events: creating ? [...events, event] : events.with(index, event), removed }, result: { event } };
  });
  if (!result) return plannerConflict(res);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json({ event: result.event });
}
app.post('/api/event-planner/stays/:id', requireCalendarEditor, (req, res) => saveStay(req, res, true));
app.put('/api/event-planner/stays/:id', requireCalendarEditor, (req, res) => saveStay(req, res, false));
async function saveEvent(req, res, creating) {
  const { id } = req.params;
  if (creating && !/^manual-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) {
    return res.status(400).json({ error: 'The new event needs a valid ID.' });
  }
  const result = await changePlanner((events, removed) => {
    const index = events.findIndex(event => event.id === id);
    const existing = events[index];
    if (creating && existing) return { result: { event: existing } };
    if (creating && removed.includes(id)) return { result: { status: 409, error: 'This event was removed. Open Add event to start over.' } };
    if (!creating && (!existing || isPlannerStay(existing))) return { result: { status: 404, error: 'Event not found.' } };
    let event;
    try { event = eventInput(id, req.body, existing); }
    catch (error) { return { result: { status: 400, error: error.message } }; }
    return { next: { events: creating ? [...events, event] : events.with(index, event), removed }, result: { event } };
  });
  if (!result) return plannerConflict(res);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json({ event: result.event });
}
app.post('/api/event-planner/events/:id', requireCalendarEditor, (req, res) => saveEvent(req, res, true));
app.put('/api/event-planner/events/:id', requireCalendarEditor, (req, res) => saveEvent(req, res, false));
app.patch('/api/event-planner/events/:id', requireCalendarEditor, async (req, res) => {
  const { priority } = req.body ?? {};
  if (typeof priority !== 'boolean') return res.status(400).json({ error: 'Choose an event priority.' });
  const updated = await changePlanner((events, removed) => {
    const index = events.findIndex(event => event.id === req.params.id);
    if (index === -1) return { result: null };
    const event = { ...events[index], priority };
    return { next: { events: events.with(index, event), removed }, result: event };
  });
  if (updated === undefined) return plannerConflict(res);
  if (updated === null) return res.status(404).json({ error: 'Event not found.' });
  res.json({ event: updated });
});
app.delete('/api/event-planner/events/:id', requireCalendarEditor, async (req, res) => {
  const deleted = await changePlanner((events, removed) => {
    const index = events.findIndex(event => event.id === req.params.id);
    if (index === -1) return { result: false };
    const next = {
      events: events.toSpliced(index, 1),
      removed: [...new Set([...removed, ...eventKeys(events[index])])],
    };
    return { next, result: true };
  });
  if (deleted === undefined) return plannerConflict(res);
  if (!deleted) return res.status(404).json({ error: 'Event not found.' });
  res.json({ ok: true });
});
app.put('/api/event-planner/alert-access', requireOwner, async (req, res) => {
  const { digest } = req.body ?? {};
  if (digest === null) {
    await store.query('DELETE FROM event_planner_alert WHERE id=1');
  } else if (typeof digest === 'string' && /^[a-f0-9]{64}$/.test(digest)) {
    await store.query('INSERT INTO event_planner_alert(id,digest) VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET digest=excluded.digest', [digest]);
  } else {
    return res.status(400).json({ error: 'Enter a valid SHA-256 credential fingerprint.' });
  }
  res.json({ enabled: digest !== null });
});
app.post('/api/event-planner/append', async (req, res) => {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(req.get('authorization') || '')?.[1];
  if (!token) return res.status(401).json({ error: 'Planner alert credential required.' });
  const [credential] = await store.query('SELECT digest FROM event_planner_alert WHERE id=1');
  const digest = createHash('sha256').update(token).digest('hex');
  if (!credential || !equal(credential.digest, digest)) {
    return res.status(401).json({ error: 'Planner alert credential required.' });
  }
  let events;
  try {
    events = plannerInput(req.body);
    const isFacebookEvent = /^https:\/\/(?:www\.|m\.)?facebook\.com\/(?:events\/\d+|groups\/[^/]+\/(?:posts|permalink)\/\d+)(?:[/?#]|$)/i;
    if (events.length > 20 || events.some(event => event.status !== 'scheduled' || event.priority || !isFacebookEvent.test(event.url))) {
      throw new Error('Send up to 20 scheduled events with direct Facebook event or group post links.');
    }
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  return appendPlanner(res, events);
});
app.post('/api/event-planner', requireCalendarEditor, async (req, res) => {
  let events;
  try { events = plannerInput(req.body); } catch (error) { return res.status(400).json({ error: error.message }); }
  return appendPlanner(res, events);
});
async function appendPlanner(res, events) {
  if (!events.length) return res.json({ added: [] });

  const added = await changePlanner((existing, removed) => {
    const added = newPlannerEvents(existing, removed, events);
    const next = added.length ? { events: [...existing, ...added], removed } : undefined;
    return { next, result: added };
  });
  if (!added) return plannerConflict(res);
  res.json({ added });
}
app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.get('/', (req, res, next) => req.query.owner === 'events' ? res.redirect('/events') : next());
app.get('/events', unlisted);
app.get('/events/:slug', unlisted, requireCalendarLink);
app.use(express.static(resolve('dist')));
app.get(/.*/, (_req, res) => existsSync(resolve('dist/index.html')) ? res.sendFile(resolve('dist/index.html')) : res.status(503).send('Frontend is not built. Run the development server or pnpm build.'));
app.use((err, _req, res, _next) => {
  console.error('Request failed:', err.message);
  res.status(err instanceof multer.MulterError ? 400 : 500).json({ error: err instanceof multer.MulterError ? 'Upload limit exceeded (8 MB).' : 'Unable to save right now. Please try again.' });
});
const server = app.listen(Number(process.env.PORT || 3001), production ? '0.0.0.0' : '127.0.0.1', () => console.log(`Fieldnotes API listening on port ${process.env.PORT || 3001} (${store.mode})`));
const shutdown = () => server.close(async () => { await store.close(); process.exit(0); });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
