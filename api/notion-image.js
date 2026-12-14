import { redirect, cookies, query, json } from './_lib/http.js';
import { notionToken, freshFileUrl } from './_lib/notion.js';

// Notion file links expire after an hour; this always redirects to a fresh one.
export default async function handler(req, res) {
  const q = query(req);
  const token = notionToken(cookies(req));
  if (!token) return json(res, 401, { error: 'Connect Notion first.' });
  try {
    const url = await freshFileUrl(token, { block: q.block, page: q.page });
    if (!url) return json(res, 404, { error: 'No image there.' });
    res.setHeader('Cache-Control', 'private, max-age=1800');
    redirect(res, url);
  } catch (err) {
    json(res, err.status || 500, { error: err.message });
  }
}
