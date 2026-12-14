import { redirect, origin, setCookie, randomState, json } from './_lib/http.js';
import { pinterestOAuthReady } from './_lib/pinterest.js';

export default function handler(req, res) {
  if (!pinterestOAuthReady()) return json(res, 501, { error: 'Pinterest sign-in is not set up on this deployment. Add PINTEREST_APP_ID and PINTEREST_APP_SECRET.' });
  const state = randomState();
  setCookie(res, 'om_pin_state', state, 600);
  const params = new URLSearchParams({ client_id: process.env.PINTEREST_APP_ID, redirect_uri: `${origin(req)}/api/pinterest-callback`, response_type: 'code', scope: 'boards:read,pins:read,user_accounts:read', state });
  redirect(res, `https://www.pinterest.com/oauth/?${params}`);
}
