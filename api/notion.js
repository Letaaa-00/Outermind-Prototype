import { json, cookies, query } from './_lib/http.js';
import { notionToken, searchPages, readPage } from './_lib/notion.js';

// GET ?pages=1&q=<text>   pages the connection can see
// GET ?page=<id>          one page as text plus its images
export default async function handler(req, res) {
  const q = query(req);
  const token = notionToken(cookies(req));
  if (!token) return json(res, 401, { error: 'Connect Notion first.' });
  try {
    if (q.page) return json(res, 200, await readPage(token, q.page));
    return json(res, 200, { pages: await searchPages(token, q.q) });
  } catch (err) {
    return json(res, err.status || 500, { error: err.message || 'Notion could not be reached.' });
  }
}
