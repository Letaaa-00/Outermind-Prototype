import { redirect, origin, cookies, setCookie, query } from './_lib/http.js';
import { pinterestApp } from './_lib/pinterest.js';

export default async function handler(req, res) {
  const q = query(req);
  const back = `${origin(req)}/app?import=pinterest`;
  if (!q.code || q.state !== cookies(req).om_pin_state) return redirect(res, `${back}&error=${encodeURIComponent(q.error || 'Pinterest sign-in was cancelled.')}`);
  const { id, secret } = pinterestApp();
  const r = await fetch('https://api.pinterest.com/v5/oauth/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: q.code, redirect_uri: `${origin(req)}/api/pinterest-callback` }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) return redirect(res, `${back}&error=${encodeURIComponent(data.message || 'Pinterest did not issue a token.')}`);
  setCookie(res, 'om_pinterest', data.access_token, Math.min(data.expires_in || 2592000, 2592000));
  setCookie(res, 'om_pin_state', '', 0);
  redirect(res, back);
}
