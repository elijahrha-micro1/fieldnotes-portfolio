import express from 'express';
import multer from 'multer';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, randomUUID, createHmac, timingSafeEqual } from 'node:crypto';
import { createStore } from './store.mjs';
import { projectInput, safeUrl, statuses } from './validation.mjs';
import { createContextAdapter } from './game-sources.mjs';

const app = express();
const production = process.env.NODE_ENV === 'production';
const plan = JSON.parse(readFileSync(new URL('../data/challenge.json', import.meta.url)));
const store = await createStore();
const scheduledIds = new Set(plan.courses.filter(c => c.plannedFinish).map(c => c.id));
let adminKey = process.env.ADMIN_KEY;
if (!adminKey && production) throw new Error('ADMIN_KEY is required in production.');
if (!adminKey) {
  mkdirSync('.data', { recursive: true });
  const keyPath = '.data/admin-key';
  if (!existsSync(keyPath)) writeFileSync(keyPath, randomBytes(32).toString('hex'), { mode: 0o600 });
  adminKey = readFileSync(keyPath, 'utf8').trim();
}
if (adminKey.length < 24) throw new Error('ADMIN_KEY must contain at least 24 characters.');
const equal = (a, b) => { const left = Buffer.from(a); const right = Buffer.from(b); return left.length === right.length && timingSafeEqual(left, right); };
const sign = value => createHmac('sha256', adminKey).update(value).digest('base64url');
const isLocal = req => !production && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.get('host') || '');
const owner = req => {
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
const requireOwner = (req, res, next) => owner(req) ? next() : res.status(401).json({ error: 'Owner sign-in required.' });
const signIn = res => { const expiry = String(Date.now() + 12 * 60 * 60 * 1000); res.set('Set-Cookie', `fieldnotes_owner=${expiry}.${sign(expiry)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${production ? '; Secure' : ''}`); res.json({ owner: true }); };
app.get('/api/health', async (_req, res) => { await store.query('SELECT 1'); res.json({ ok: true }); });
app.get('/api/session', (req, res) => res.json({ owner: owner(req), local: isLocal(req) }));
const gameContext = createContextAdapter();
app.get('/api/games/context', async (_req, res) => res.json(await gameContext()));
app.post('/api/auth/local', (req, res) => isLocal(req) ? signIn(res) : res.status(403).json({ error: 'Local access is unavailable.' }));
const attempts = new Map();
app.post('/api/auth/login', (req, res) => {
  const address = req.socket.remoteAddress;
  const now = Date.now();
  const previous = attempts.get(address);
  const attempt = previous && previous.until > now ? previous : { count: 0, until: now + 15 * 60 * 1000 };
  if (++attempt.count > 10) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  attempts.set(address, attempt);
  if (typeof req.body.key !== 'string' || !equal(req.body.key, adminKey)) return res.status(401).json({ error: 'That owner key is not valid.' });
  attempts.delete(address);
  signIn(res);
});
app.post('/api/auth/logout', (_req, res) => { res.set('Set-Cookie', 'fieldnotes_owner=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); res.json({ owner: false }); });
app.get('/api/portfolio', async (req, res) => {
  const isOwner = owner(req);
  const projects = await store.query(isOwner ? 'SELECT * FROM projects' : "SELECT day, status, published, CASE WHEN published=1 THEN summary ELSE '' END AS summary, CASE WHEN published=1 THEN artifact_url ELSE '' END AS artifact_url, CASE WHEN published=1 THEN repo_url ELSE '' END AS repo_url, CASE WHEN published=1 THEN evidence_url ELSE '' END AS evidence_url, updated_at FROM projects");
  const courses = await store.query('SELECT * FROM courses');
  res.json({ plan, progress: projects, courseProgress: courses, owner: isOwner });
});
app.put('/api/projects/:day', requireOwner, async (req, res) => {
  const day = Number(req.params.day);
  if (!Number.isInteger(day) || day < 1 || day > 30) return res.status(404).json({ error: 'Project not found.' });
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
app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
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
