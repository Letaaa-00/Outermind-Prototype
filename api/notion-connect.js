import { redirect, origin, setCookie, randomState, json } from './_lib/http.js';
import { notionOAuthReady } from './_lib/notion.js';

export default function handler(req, res) {
  if (!notionOAuthReady()) return json(res, 501, { error: 'Notion sign-in is not set up on this deployment. Add NOTION_CLIENT_ID and NOTION_CLIENT_SECRET.' });
  const state = randomState();
  setCookie(res, 'om_notion_state', state, 600);
  const params = new URLSearchParams({ client_id: process.env.NOTION_CLIENT_ID, response_type: 'code', owner: 'user', redirect_uri: `${origin(req)}/api/notion-callback`, state });
  redirect(res, `https://api.notion.com/v1/oauth/authorize?${params}`);
}
