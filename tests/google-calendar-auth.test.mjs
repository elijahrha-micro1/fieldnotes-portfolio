import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { googleCalendarAuth } from '../server/google-calendar-auth.mjs';

test('a verified Google Workspace account can edit only after a tied Google callback', async () => {
  const editorEmail = 'editor@example.org';
  let identity = { email: editorEmail, email_verified: true, sub: 'editor-account', hd: 'example.org' };
  let nonce;
  let exchanges = 0;
  const client = {
    async generateCodeVerifierAsync() { return { codeChallenge: 'challenge', codeVerifier: 'verifier' }; },
    generateAuthUrl(options) {
      assert.deepEqual(options.scope, ['openid', 'email']);
      assert.equal(options.code_challenge_method, 'S256');
      nonce = options.nonce;
      return 'https://accounts.google.com/?state=' + options.state;
    },
    async getToken({ code, codeVerifier }) {
      exchanges++;
      assert.equal(codeVerifier, 'verifier');
      assert.equal(code, 'code');
      return { tokens: { id_token: 'verified-by-library' } };
    },
    async verifyIdToken(options) {
      assert.deepEqual(options, { idToken: 'verified-by-library', audience: 'client-id' });
      return { getPayload: () => ({ nonce, ...identity }) };
    },
  };
  const auth = googleCalendarAuth({ clientId: 'client-id', clientSecret: 'client-secret', editorEmail,
    sessionSecret: 'test-session-secret', publicUrl: 'https://fieldnotes.example.com' }, client);
  const app = express();
  app.get('/start', auth.start);
  app.get('/callback', auth.finish);
  app.get('/can-edit', (req, res) => res.json(auth.isEditor(req)));
  app.post('/logout', auth.signOut);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const request = (path, cookie, method) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    redirect: 'manual', headers: cookie ? { cookie } : {}, method,
  });
  const signIn = async (changeState = false) => {
    const start = await request('/start');
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    const cookie = start.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/i);
    return request(`/callback?code=code&state=${changeState ? 'other' : state}`, cookie.split(';')[0]);
  };
  try {
    assert.equal(await (await request('/can-edit')).json(), false);
    assert.equal((await signIn(true)).headers.get('location'), '/events?editing=retry');
    assert.equal(exchanges, 0);

    identity.email = 'visitor@example.org';
    assert.equal((await signIn()).headers.get('location'), '/events?editing=denied');
    identity.email = editorEmail;
    identity.email_verified = false;
    assert.equal((await signIn()).headers.get('location'), '/events?editing=denied');
    identity.email_verified = true;
    identity.nonce = 'other-nonce';
    assert.equal((await signIn()).headers.get('location'), '/events?editing=retry');
    delete identity.nonce;

    const signedIn = await signIn();
    assert.equal(signedIn.headers.get('location'), '/events');
    const editorCookie = signedIn.headers.getSetCookie().find(value => value.startsWith('__Host-fieldnotes_calendar_editor='));
    assert.match(editorCookie, /HttpOnly; Secure; SameSite=Lax/i);
    const cookie = editorCookie.split(';')[0];
    assert.equal(await (await request('/can-edit', cookie)).json(), true);
    assert.equal(await (await request('/can-edit', `${cookie}changed`)).json(), false);
    assert.match((await request('/logout', cookie, 'POST')).headers.get('set-cookie'), /^__Host-fieldnotes_calendar_editor=;/);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
