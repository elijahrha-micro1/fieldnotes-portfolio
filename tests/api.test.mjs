import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';

test('owner writes persist, drafts remain private, and publication requires a real artifact', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fieldnotes-test-'));
  const origin = 'http://127.0.0.1:3087';
  const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, NODE_ENV: 'test', PORT: '3087', DATABASE_URL: '', SQLITE_PATH: join(directory, 'test.db'), ADMIN_KEY: 'test-owner-key-not-used-in-production' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Test API did not start')), 10000);
      server.stdout.on('data', data => { if (String(data).includes('listening')) { clearTimeout(timer); resolve(); } });
      server.once('exit', () => { clearTimeout(timer); reject(new Error('Test server exited early')); });
    });
    const request = (path, options = {}) => fetch(origin + path, { ...options, headers: { Origin: origin, 'Content-Type': 'application/json', ...options.headers } });
    let response = await request('/api/portfolio');
    const initial = await response.json();
    const calendarDays = initial.plan.days.flatMap(project =>
      Array.from({ length: (project.endDay ?? project.day) - project.day + 1 }, (_, index) => project.day + index));
    assert.deepEqual(calendarDays, Array.from({ length: 30 }, (_, index) => index + 1));
    assert.deepEqual(initial.plan.days.find(project => project.day === 3).study.map(block => block.course),
      ['C22', 'C25', 'C24']);
    assert.equal(initial.plan.courses.some(c => c.id === 'C33'), false);
    const draft = { status: 'in-progress', published: false, summary: 'Private draft summary', notes: 'Private working notes', artifact_url: '', repo_url: '', evidence_url: '' };
    response = await request('/api/projects/1', { method: 'PUT', body: JSON.stringify(draft) });
    assert.equal(response.status, 401);
    response = await request('/api/auth/local', { method: 'POST' });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    response = await request('/api/projects/4', { method: 'PUT', headers: { Cookie: cookie }, body: JSON.stringify(draft) });
    assert.equal(response.status, 404);
    const ownerRequest = (path, options = {}) => request(path, { ...options, headers: { Cookie: cookie, ...options.headers } });
    response = await ownerRequest('/api/projects/1', { method: 'PUT', body: JSON.stringify(draft) });
    assert.equal(response.status, 200);
    const privateView = await (await ownerRequest('/api/portfolio')).json();
    assert.equal(privateView.progress[0].notes, 'Private working notes');
    const event = { id: 'test-event', title: 'Owner-only test event', location: 'Bend, OR',
      state: 'OR', interest: 'photo', status: 'scheduled', start: '2027-01-14', end: '2027-01-15',
      coordinates: [44.06, -121.31], url: 'https://example.com/event', note: '' };
    const planner = { version: 1, events: [event] };
    response = await request('/events', { redirect: 'manual' });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/?owner=events');
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    assert.equal((await request('/api/event-planner')).status, 401);
    assert.equal((await request('/api/event-planner', { method: 'PUT', body: JSON.stringify(planner) })).status, 401);
    assert.equal((await ownerRequest('/api/event-planner', { method: 'PUT', body: JSON.stringify(planner) })).status, 200);
    response = await ownerRequest('/api/event-planner', { method: 'PUT', body: JSON.stringify({ version: 1, events: [{ ...event, start: '2027-02-29' }] }) });
    assert.equal(response.status, 400);
    response = await ownerRequest('/api/event-planner');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), planner);
    assert.equal((await request('/api/event-planner')).status, 401);
    const publicView = await (await request('/api/portfolio')).json();
    assert.equal(publicView.progress[0].notes, undefined);
    assert.equal(publicView.progress[0].summary, '');
    assert.equal(JSON.stringify(publicView).includes(event.title), false);
    response = await ownerRequest('/api/projects/1', { method: 'PUT', body: JSON.stringify({ ...draft, status: 'complete', published: true }) });
    assert.equal(response.status, 400);
    response = await ownerRequest('/api/projects/1', { method: 'PUT', body: JSON.stringify({ ...draft, artifact_url: 'javascript:alert(1)' }) });
    assert.equal(response.status, 400);
    response = await ownerRequest('/api/projects/1', { method: 'PUT', body: JSON.stringify({ ...draft, status: 'complete', published: true, artifact_url: 'https://example.com/chart', summary: 'Public finding' }) });
    assert.equal(response.status, 200);
    const published = await (await request('/api/portfolio')).json();
    assert.equal(published.progress[0].summary, 'Public finding');
    assert.equal(published.progress[0].notes, undefined);
    response = await ownerRequest('/api/projects/1', { method: 'PUT', headers: { Origin: 'https://untrusted.example' }, body: JSON.stringify(draft) });
    assert.equal(response.status, 403);
    const form = new FormData();
    form.append('file', new Blob(['<svg><script>alert(1)</script></svg>'], { type: 'image/svg+xml' }), 'chart.svg');
    response = await fetch(origin + '/api/uploads', { method: 'POST', headers: { Origin: origin, Cookie: cookie }, body: form });
    assert.equal(response.status, 400);
    const image = new FormData();
    image.append('file', new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' }), 'chart.png');
    response = await fetch(origin + '/api/uploads', { method: 'POST', headers: { Origin: origin, Cookie: cookie }, body: image });
    assert.equal(response.status, 200);
    const asset = await response.json();
    assert.equal((await request(asset.url)).status, 404);
    assert.equal((await ownerRequest(asset.url)).status, 200);
    await ownerRequest('/api/projects/1', { method: 'PUT', body: JSON.stringify({ ...draft, status: 'complete', published: true, artifact_url: asset.url }) });
    assert.equal((await request(asset.url)).status, 200);
  } finally {
    server.kill('SIGTERM');
    await once(server, 'exit');
    rmSync(directory, { recursive: true, force: true });
  }
});
