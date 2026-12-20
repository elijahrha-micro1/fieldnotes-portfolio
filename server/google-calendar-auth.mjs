import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

const loginCookie = '__Host-fieldnotes_google_login';
const editorCookie = '__Host-fieldnotes_calendar_editor';
const cookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };
const loginLifetime = 10 * 60 * 1000;
const editorLifetime = 12 * 60 * 60 * 1000;
const randomToken = () => randomBytes(32).toString('base64url');

function sameToken(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function googleCalendarAuth({ clientId, clientSecret, editorEmail, sessionSecret, publicUrl }, providedClient) {
  if (!clientId || !clientSecret || !editorEmail || !sessionSecret || !publicUrl?.startsWith('https://')) return null;
  const email = editorEmail.trim().toLowerCase();
  const redirectUri = new URL('/api/auth/calendar/google/callback', publicUrl).href;
  const client = providedClient ?? new OAuth2Client({ clientId, clientSecret, redirectUri });
  const sign = (name, value) => createHmac('sha256', sessionSecret)
    .update(JSON.stringify([name, clientId, email, value])).digest('base64url');

  function writeCookie(res, name, data, lifetime) {
    const body = Buffer.from(JSON.stringify({ ...data, expires: Date.now() + lifetime })).toString('base64url');
    res.cookie(name, `${body}.${sign(name, body)}`, { ...cookieOptions, maxAge: lifetime });
  }

  function readCookie(req, name) {
    const value = req.get('cookie')?.split(';').map(cookie => cookie.trim()).find(cookie => cookie.startsWith(`${name}=`));
    const [body, signature] = value?.slice(name.length + 1).split('.') ?? [];
    if (!body || !sameToken(sign(name, body), signature)) return null;
    const data = JSON.parse(Buffer.from(body, 'base64url').toString());
    return data.expires > Date.now() ? data : null;
  }

  return {
    isEditor: req => Boolean(readCookie(req, editorCookie)?.subject),
    async start(_req, res) {
      const state = randomToken();
      const nonce = randomToken();
      const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
      writeCookie(res, loginCookie, { state, nonce, codeVerifier }, loginLifetime);
      res.set('Referrer-Policy', 'no-referrer').redirect(client.generateAuthUrl({
        scope: ['openid', 'email'], state, nonce, code_challenge: codeChallenge, code_challenge_method: 'S256',
      }));
    },
    async finish(req, res) {
      res.set('Referrer-Policy', 'no-referrer');
      const login = readCookie(req, loginCookie);
      res.clearCookie(loginCookie, cookieOptions);
      if (!login || !sameToken(login.state, req.query.state)) return res.redirect('/events?editing=retry');
      if (req.query.error || typeof req.query.code !== 'string') return res.redirect('/events?editing=cancelled');

      try {
        const { tokens } = await client.getToken({ code: req.query.code, codeVerifier: login.codeVerifier });
        const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
        const identity = ticket.getPayload();
        if (!sameToken(identity?.nonce, login.nonce)) return res.redirect('/events?editing=retry');
        if (identity.email_verified !== true || !identity.sub || identity.email?.toLowerCase() !== email ||
            !(email.endsWith('@gmail.com') || identity.hd)) return res.redirect('/events?editing=denied');
        writeCookie(res, editorCookie, { subject: identity.sub }, editorLifetime);
        return res.redirect('/events');
      } catch {
        return res.redirect('/events?editing=retry');
      }
    },
    signOut(_req, res) {
      res.clearCookie(editorCookie, cookieOptions).json({ owner: false });
    },
  };
}
