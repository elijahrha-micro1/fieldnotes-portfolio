import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

test('owner writes persist, drafts remain private, and publication requires a real artifact', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'fieldnotes-test-'));
  mkdirSync(join(directory, 'dist'));
  writeFileSync(join(directory, 'dist', 'index.html'), '<!doctype html><title>Fieldnotes</title>');
  const origin = 'http://127.0.0.1:3087';
  const calendarSlug = '12'.repeat(24);
  const server = spawn(process.execPath, [fileURLToPath(new URL('../server/index.mjs', import.meta.url))], {
    cwd: directory,
    env: {
      ...process.env, NODE_ENV: 'test', PORT: '3087', DATABASE_URL: '', SQLITE_PATH: join(directory, 'test.db'),
      FIELDNOTES_CALENDAR_SLUG: calendarSlug,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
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
    assert.equal((await request('/api/auth/login', { method: 'POST' })).status, 404);
    assert.equal((await request('/?owner=events', { redirect: 'manual' })).headers.get('location'), '/events');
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
    const event = { id: 'test-event', title: 'Test event', location: 'Bend, OR',
      state: 'OR', interest: 'photo', status: 'scheduled', start: '2027-01-14', end: '2027-01-15',
      coordinates: [44.06, -121.31], url: 'https://example.com/event', note: 'Private event note', publicDetails: '7 PM PST' };
    const lodging = { ...event, id: '2027-lodging-island', title: 'Personal stay', status: 'tentative',
      url: 'https://example.com/stay' };
    delete lodging.publicDetails;
    const confirmed = { ...lodging, id: '2027-lodging-confirmed', title: 'Bend stay', status: 'scheduled',
      url: 'https://example.com/reservation', priority: true };
    const tentative = { ...lodging, id: '2027-lodging-idaho', title: 'Idaho stay', location: 'Idaho', state: 'ID', shareTentativeStay: true };
    const planner = { version: 1, events: [{ ...event, priority: true }, lodging, confirmed, tentative] };
    const baseIds = planner.events.map(entry => entry.id);
    assert.equal((await request('/events/' + 'ab'.repeat(24))).status, 404);
    assert.equal((await request('/events/' + calendarSlug)).status, 200);
    response = await request('/events', { redirect: 'manual' });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.match(await response.text(), /<title>Fieldnotes<\/title>/);
    assert.equal((await request('/api/event-planner')).status, 401);
    assert.equal((await request('/api/event-planner', { method: 'PUT', body: JSON.stringify(planner) })).status, 401);
    assert.equal((await ownerRequest('/api/event-planner', { method: 'PUT', body: JSON.stringify(planner) })).status, 200);
    response = await ownerRequest('/api/event-planner', { method: 'PUT', body: JSON.stringify({ version: 1, events: [{ ...event, start: '2027-02-29' }] }) });
    assert.equal(response.status, 400);
    response = await ownerRequest('/api/event-planner');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), planner);
    assert.equal((await request('/api/event-planner')).status, 401);
    assert.equal((await request('/api/event-calendar/' + 'ab'.repeat(24))).status, 404);
    response = await request('/api/event-calendar');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    assert.match(response.headers.get('vary'), /cookie/i);
    const { priority, ...shareableStay } = confirmed;
    const { shareTentativeStay, ...shareableTentative } = tentative;
    assert.deepEqual(await response.json(), { owner: false, events: [{ ...event, note: '' }, {
      ...shareableStay, coordinates: null, url: 'https://www.google.com/maps/search/?api=1&query=Bend%2C%20OR', note: '',
    }, {
      ...shareableTentative, coordinates: null, url: 'https://www.google.com/maps/search/?api=1&query=Idaho', note: '',
    }] });
    assert.deepEqual(await (await ownerRequest('/api/event-calendar')).json(), { owner: true, events: planner.events });
    const stayId = 'lodging-12345678-1234-4123-8123-123456789abc';
    const stayRoute = '/api/event-planner/stays/' + stayId;
    const draftStay = { title: '', location: 'Boise', state: 'ID', status: 'tentative',
      start: '2027-04-19', end: '2027-04-21', note: 'Private stay note', shareTentativeStay: false };
    const saveOptions = { method: 'POST', body: JSON.stringify(draftStay) };
    assert.equal((await request(stayRoute, saveOptions)).status, 401);
    const savedStay = await (await ownerRequest(stayRoute, saveOptions)).json();
    assert.equal(savedStay.event.title, 'Boise stay');
    assert.deepEqual(await (await ownerRequest(stayRoute, saveOptions)).json(), savedStay);
    const ownerStays = await (await ownerRequest('/api/event-planner')).json();
    assert.equal(ownerStays.events.filter(entry => entry.id === stayId).length, 1);
    const guestStays = await (await request('/api/event-calendar')).json();
    assert.equal(guestStays.events.some(entry => entry.id === stayId), false);
    const updateOptions = changes => ({ method: 'PUT', body: JSON.stringify({ ...draftStay, ...changes }) });
    assert.equal((await request(stayRoute, updateOptions({ status: 'scheduled' }))).status, 401);
    assert.equal((await ownerRequest(stayRoute, updateOptions({ end: '2027-04-18' }))).status, 400);
    assert.equal((await ownerRequest('/api/event-planner/stays/' + event.id, updateOptions({}))).status, 404);
    const confirmedUpdate = await (await ownerRequest(stayRoute, updateOptions({
      location: 'Missoula', state: 'MT', start: '2027-04-20', end: '2027-04-23', status: 'scheduled',
    }))).json();
    assert.equal(confirmedUpdate.event.id, stayId);
    assert.equal(confirmedUpdate.event.end, '2027-04-23');
    const sharedUpdate = (await (await request('/api/event-calendar')).json()).events.find(entry => entry.id === stayId);
    assert.deepEqual([sharedUpdate.location, sharedUpdate.status, sharedUpdate.note], ['Missoula', 'scheduled', '']);
    assert.equal((await ownerRequest('/api/event-planner/events/' + stayId, { method: 'DELETE' })).status, 200);
    const manual = '/api/event-planner/events/manual-0b795e37-e40e-4386-9aab-21b06f24a0aa';
    const manualDraft = { ...event, title: 'Photography walk', start: '2027-03-18', end: '2027-03-18', url: '' };
    const saveManual = { method: 'POST', body: JSON.stringify(manualDraft) };
    assert.equal((await request(manual, saveManual)).status, 401);
    const createdManual = (await (await ownerRequest(manual, saveManual)).json()).event;
    assert.equal(createdManual.title, 'Photography walk');
    assert.match(createdManual.url, /^https:\/\/www.google.com\/maps/);
    assert.deepEqual(await (await ownerRequest(manual, saveManual)).json(), { event: createdManual });
    assert.equal((await ownerRequest(manual, { method: 'PATCH', body: JSON.stringify({ priority: true }) })).status, 200);
    const revisedManual = (await (await ownerRequest(manual, updateOptions({ ...manualDraft, title: 'Evening photo walk' }))).json()).event;
    assert.equal(revisedManual.title, 'Evening photo walk');
    assert.equal(revisedManual.priority, true);
    assert.equal((await ownerRequest(manual, { method: 'DELETE' })).status, 200);
    const appendRoute = '/api/event-planner/append';
    const accessRoute = '/api/event-planner/alert-access';
    const token = 'ab'.repeat(32);
    const digest = createHash('sha256').update(token).digest('hex');
    const alertHeaders = { Authorization: 'Bearer ' + token };
    const append = events => request(appendRoute, { method: 'POST', headers: alertHeaders, body: JSON.stringify({ version: 1, events }) });
    const newEvent = { ...event, id: 'fb-test-post', title: 'New group meetup', url: 'https://www.facebook.com/groups/test/posts/1234/' };
    assert.equal((await append([newEvent])).status, 401);
    assert.equal((await request(accessRoute, { method: 'PUT', headers: alertHeaders, body: JSON.stringify({ digest }) })).status, 401);
    assert.equal((await ownerRequest(accessRoute, { method: 'PUT', body: JSON.stringify({ digest }) })).status, 200);
    assert.equal((await request('/api/event-planner', { headers: alertHeaders })).status, 401);
    assert.equal((await request('/api/event-planner', { method: 'PUT', headers: alertHeaders, body: JSON.stringify(planner) })).status, 401);
    assert.equal((await append([event])).status, 400);
    assert.deepEqual(await (await append([])).json(), { added: [] });
    const [sameA, sameB] = await Promise.all([append([newEvent]), append([newEvent])]);
    assert.ok(sameA.ok && sameB.ok);
    const saved = [...(await sameA.json()).added, ...(await sameB.json()).added];
    assert.deepEqual(saved, [newEvent]);
    assert.deepEqual(await (await append([{ ...newEvent, id: 'same-post', url: 'https://m.facebook.com/groups/test/posts/1234/?ref=group' }])).json(), { added: [] });
    const nextEvent = { ...newEvent, id: 'fb-next', title: 'Meetup two', url: 'https://www.facebook.com/events/4422/' };
    const lastEvent = { ...newEvent, id: 'fb-last', title: 'Meetup three', url: 'https://www.facebook.com/events/4433/' };
    const distinct = await Promise.all([append([nextEvent]), append([lastEvent])]);
    assert.ok(distinct.every(result => result.ok));
    const persisted = await (await ownerRequest('/api/event-planner')).json();
    assert.deepEqual(persisted.events.map(entry => entry.id).sort(), [...baseIds, newEvent.id, nextEvent.id, lastEvent.id].sort());
    const editRoute = '/api/event-planner/events/' + newEvent.id;
    const prioritize = { method: 'PATCH', body: JSON.stringify({ priority: true }) };
    assert.equal((await request(editRoute, { ...prioritize, headers: alertHeaders })).status, 401);
    assert.equal((await request(editRoute, { method: 'DELETE', headers: alertHeaders })).status, 401);
    assert.equal((await (await ownerRequest(editRoute, prioritize)).json()).event.priority, true);
    const reread = await (await ownerRequest('/api/event-planner')).json();
    assert.equal(reread.events.find(item => item.id === newEvent.id).priority, true);
    assert.equal((await (await ownerRequest(editRoute, { ...prioritize, body: JSON.stringify({ priority: false }) })).json()).event.priority, false);
    assert.equal((await ownerRequest(editRoute, { method: 'DELETE' })).status, 200);
    assert.deepEqual(await (await append([{ ...newEvent, id: 'reposted', url: 'https://m.facebook.com/groups/test/posts/1234/?ref=group' }])).json(), { added: [] });
    const afterRemoval = await (await ownerRequest('/api/event-planner')).json();
    assert.deepEqual(afterRemoval.events.map(entry => entry.id).sort(), [...baseIds, nextEvent.id, lastEvent.id].sort());
    const canadianEvent = { ...event, id: 'jasper-spring', title: 'Jasper spring gathering', state: 'AB', location: 'Jasper, AB',
      coordinates: [52.88, -118.08], url: 'https://example.com/jasper-spring' };
    const ownerAppend = { method: 'POST', body: JSON.stringify({ version: 1, events: [canadianEvent, newEvent] }) };
    assert.equal((await request('/api/event-planner', { ...ownerAppend, headers: alertHeaders })).status, 401);
    assert.deepEqual(await (await ownerRequest('/api/event-planner', ownerAppend)).json(), { added: [canadianEvent] });
    const afterAppend = await (await ownerRequest('/api/event-planner')).json();
    assert.deepEqual(afterAppend.events, [...afterRemoval.events, canadianEvent]);
    assert.deepEqual(await (await ownerRequest('/api/event-planner', ownerAppend)).json(), { added: [] });
    assert.equal((await ownerRequest(accessRoute, { method: 'PUT', body: JSON.stringify({ digest: null }) })).status, 200);
    assert.equal((await append([newEvent])).status, 401);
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
