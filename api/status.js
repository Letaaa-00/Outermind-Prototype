import { json, cookies } from './_lib/http.js';
import { pinterestOAuthReady } from './_lib/pinterest.js';
import { notionOAuthReady } from './_lib/notion.js';

// What this deployment can do, and what this browser is connected to.
export default function handler(req, res) {
  const jar = cookies(req);
  json(res, 200, {
    pinterest: { publicFeeds: true, oauth: pinterestOAuthReady(), connected: !!jar.om_pinterest },
    notion: { oauth: notionOAuthReady(), workspaceToken: !!process.env.NOTION_TOKEN, connected: !!(jar.om_notion || process.env.NOTION_TOKEN), workspace: jar.om_notion_ws || (process.env.NOTION_TOKEN ? 'Your Notion workspace' : '') },
  });
}
