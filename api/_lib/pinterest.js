// Pinterest: public RSS feeds (no keys) and the v5 API (when an app is configured).

const UA = 'Mozilla/5.0 (compatible; OuterMind/1.0; +https://github.com/Saoumyamandy/Outermind--Saoumya-version)';

/** Accepts a username, a profile link or a board link. Returns {user, board} or null. */
export function parsePinterestTarget(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  if (/^[A-Za-z0-9_]{3,30}$/.test(raw)) return { user: raw.toLowerCase(), board: '' };
  let url;
  try { url = new URL(/^https?:/i.test(raw) ? raw : `https://${raw}`); } catch { return null; }
  if (!/(^|\.)pinterest\.[a-z.]+$/i.test(url.hostname)) return null;
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (!parts.length || ['pin', 'search', 'ideas', 'today', 'business'].includes(parts[0])) return null;
  const user = parts[0].toLowerCase();
  const board = parts[1] && !parts[1].startsWith('_') ? parts[1] : '';
  return { user, board };
}

const decode = s => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]).trim() : ''; };

/** Turns a 236x RSS thumbnail into the largest size Pinterest serves for that pin. */
export function largeImage(src) {
  return src.replace(/\/\d+x(\d+)?\//, '/736x/');
}

export function parseRss(xml) {
  const channel = tag(xml.split('<item>')[0], 'title');
  const items = xml.split('<item>').slice(1).map(chunk => {
    const desc = tag(chunk, 'description');
    const img = (desc.match(/src="([^"]+)"/) || [])[1] || '';
    const link = tag(chunk, 'link');
    const id = (link.match(/\/pin\/(\d+)/) || [])[1] || link;
    const text = desc.replace(/<[^>]+>/g, '').trim();
    const title = tag(chunk, 'title') || text.slice(0, 90);
    return {
      id,
      title,
      note: text.length > title.length ? text : '',
      image: img ? largeImage(img) : '',
      thumb: img,
      link,
      savedAt: new Date(tag(chunk, 'pubDate') || Date.now()).toISOString(),
    };
  }).filter(pin => pin.image);
  return { channel, items };
}

export async function fetchPublic(target) {
  const path = target.board ? `${target.user}/${target.board}.rss` : `${target.user}/feed.rss`;
  const res = await fetch(`https://www.pinterest.com/${path}`, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml,text/xml' } });
  if (res.status === 404) throw Object.assign(new Error(target.board ? 'That board is private or does not exist.' : 'No public Pinterest profile with that name.'), { status: 404 });
  if (!res.ok) throw Object.assign(new Error(`Pinterest answered ${res.status}.`), { status: 502 });
  const { channel, items } = parseRss(await res.text());
  return {
    mode: 'public',
    user: target.user,
    board: target.board ? { slug: target.board, name: channel || target.board.replace(/-/g, ' '), url: `https://www.pinterest.com/${target.user}/${target.board}/` } : null,
    profileName: channel,
    pins: items,
  };
}

// ---------- v5 API (OAuth) ----------

export const pinterestApp = () => ({ id: process.env.PINTEREST_APP_ID, secret: process.env.PINTEREST_APP_SECRET });
export const pinterestOAuthReady = () => !!(process.env.PINTEREST_APP_ID && process.env.PINTEREST_APP_SECRET);

export async function apiGet(token, path) {
  const res = await fetch(`https://api.pinterest.com/v5${path}`, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.message || `Pinterest API ${res.status}`), { status: res.status === 401 ? 401 : 502 });
  return body;
}

const bestImage = media => {
  const imgs = media?.images || {};
  const pick = imgs['1200x'] || imgs['600x'] || imgs['400x300'] || Object.values(imgs)[0];
  return pick?.url || '';
};

export async function listBoards(token) {
  const out = [];
  let bookmark = '';
  do {
    const page = await apiGet(token, `/boards?page_size=100${bookmark ? `&bookmark=${bookmark}` : ''}`);
    for (const b of page.items || []) out.push({ id: b.id, name: b.name, pins: b.pin_count ?? null, cover: b.media?.image_cover_url || '', privacy: b.privacy });
    bookmark = page.bookmark || '';
  } while (bookmark && out.length < 500);
  return out;
}

export async function listBoardPins(token, boardId) {
  const out = [];
  let bookmark = '';
  do {
    const page = await apiGet(token, `/boards/${encodeURIComponent(boardId)}/pins?page_size=100${bookmark ? `&bookmark=${bookmark}` : ''}`);
    for (const p of page.items || []) {
      const image = bestImage(p.media);
      if (!image) continue;
      out.push({ id: p.id, title: p.title || (p.description || '').slice(0, 90), note: p.description || '', image, thumb: image, link: `https://www.pinterest.com/pin/${p.id}/`, sourceLink: p.link || '', savedAt: p.created_at || new Date().toISOString() });
    }
    bookmark = page.bookmark || '';
  } while (bookmark && out.length < 1000);
  return out;
}
