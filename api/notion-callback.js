import { redirect, origin, cookies, setCookie, query } from './_lib/http.js';

export default async function handler(req, res) {
  const q = query(req);
  const back = `${origin(req)}/app?import=notion`;
  if (!q.code || q.state !== cookies(req).om_notion_state) return redirect(res, `${back}&error=${encodeURIComponent(q.error || 'Notion sign-in was cancelled.')}`);
  const basic = Buffer.from(`${process.env.NOTION_CLIENT_ID}:${process.env.NOTION_CLIENT_SECRET}`).toString('base64');
  const r = await fetch('https://api.notion.com/v1/oauth/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/json', 'Notion-Version': '2022-06-28' },
    body: JSON.stringify({ grant_type: 'authorization_code', code: q.code, redirect_uri: `${origin(req)}/api/notion-callback` }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) return redirect(res, `${back}&error=${encodeURIComponent(data.message || 'Notion did not issue a token.')}`);
  const year = 31536000;
  setCookie(res, 'om_notion', data.access_token, year);
  setCookie(res, 'om_notion_ws', data.workspace_name || 'Notion', year);
  setCookie(res, 'om_notion_state', '', 0);
  redirect(res, back);
}
