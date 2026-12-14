import { cookies, query, json } from './_lib/http.js';
import { notionToken, freshFileUrl } from './_lib/notion.js';

// Same-origin copy of a saved image, so the app can read its pixels (palettes, crops, painting).
// Only serves hosts OuterMind imports from.
const ALLOWED = [/^i\.pinimg\.com$/, /\.amazonaws\.com$/, /^file\.notion\.so$/, /^images\.unsplash\.com$/];

export default async function handler(req, res) {
  const q = query(req);
  try {
    let src = q.src || '';
    const notionBlock = src.match(/^\/api\/notion-image\?(block|page)=([\w-]+)/);
    if (notionBlock) {
      const token = notionToken(cookies(req));
      if (!token) return json(res, 401, { error: 'Connect Notion first.' });
      src = await freshFileUrl(token, { [notionBlock[1]]: notionBlock[2] });
    }
    const url = new URL(src);
    if (url.protocol !== 'https:' || !ALLOWED.some(rx => rx.test(url.hostname))) return json(res, 400, { error: 'That image host is not supported.' });
    const upstream = await fetch(url, { headers: { 'User-Agent': 'OuterMind/1.0' } });
    if (!upstream.ok) return json(res, 502, { error: `Image host answered ${upstream.status}.` });
    const type = upstream.headers.get('content-type') || 'image/jpeg';
    if (!type.startsWith('image/')) return json(res, 400, { error: 'Not an image.' });
    res.statusCode = 200;
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', notionBlock ? 'private, max-age=1800' : 'public, max-age=86400, s-maxage=604800');
    res.end(Buffer.from(await upstream.arrayBuffer()));
  } catch (err) {
    json(res, err.status || 500, { error: err.message || 'Image could not be loaded.' });
  }
}
