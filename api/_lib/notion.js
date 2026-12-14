// Notion API: OAuth (public integration) or an internal integration token.

const VERSION = '2022-06-28';

export const notionOAuthReady = () => !!(process.env.NOTION_CLIENT_ID && process.env.NOTION_CLIENT_SECRET);

export function notionToken(cookieJar) {
  return cookieJar.om_notion || process.env.NOTION_TOKEN || '';
}

export async function notion(token, path, { method = 'GET', body } = {}) {
  const res = await fetch(`https://api.notion.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Notion-Version': VERSION, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || `Notion API ${res.status}`), { status: res.status === 401 ? 401 : res.status === 404 ? 404 : 502 });
  return data;
}

const plain = rich => (rich || []).map(r => r.plain_text || '').join('');

export function pageTitle(page) {
  for (const prop of Object.values(page.properties || {})) if (prop.type === 'title') return plain(prop.title) || 'Untitled';
  return 'Untitled';
}

export function pageIcon(page) {
  if (page.icon?.type === 'emoji') return page.icon.emoji;
  return '';
}

/** Pages the integration can see, newest edit first. */
export async function searchPages(token, q = '') {
  const out = [];
  let cursor;
  do {
    const data = await notion(token, '/search', { method: 'POST', body: { query: q || undefined, filter: { property: 'object', value: 'page' }, sort: { direction: 'descending', timestamp: 'last_edited_time' }, page_size: 100, start_cursor: cursor } });
    for (const p of data.results || []) {
      if (p.archived || p.in_trash) continue;
      out.push({ id: p.id, title: pageTitle(p), icon: pageIcon(p), url: p.url, edited: p.last_edited_time, cover: p.cover ? coverUrl(p) : '' });
    }
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor && out.length < 300);
  return out;
}

function coverUrl(p) {
  return p.cover.type === 'external' ? p.cover.external.url : `/api/notion-image?page=${p.id}`;
}

const TEXT_TYPES = ['paragraph', 'heading_1', 'heading_2', 'heading_3', 'bulleted_list_item', 'numbered_list_item', 'quote', 'callout', 'to_do', 'toggle'];
const PREFIX = { heading_1: '# ', heading_2: '## ', heading_3: '### ', bulleted_list_item: '- ', numbered_list_item: '1. ', quote: '> ', to_do: '- [ ] ' };

/** Walks a page's blocks (two levels deep) and returns its text as Markdown plus its images. */
export async function readPage(token, pageId) {
  const page = await notion(token, `/pages/${pageId}`);
  const lines = [];
  const images = [];
  async function walk(blockId, depth) {
    let cursor;
    do {
      const data = await notion(token, `/blocks/${blockId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`);
      for (const b of data.results || []) {
        if (TEXT_TYPES.includes(b.type)) {
          const text = plain(b[b.type].rich_text);
          if (text) lines.push((PREFIX[b.type] || '') + text);
        } else if (b.type === 'image') {
          const img = b.image;
          images.push({ id: b.id, caption: plain(img.caption), url: img.type === 'external' ? img.external.url : `/api/notion-image?block=${b.id}` });
        }
        if (b.has_children && depth < 2 && !['child_page', 'child_database'].includes(b.type)) await walk(b.id, depth + 1);
      }
      cursor = data.has_more ? data.next_cursor : undefined;
    } while (cursor);
  }
  await walk(pageId, 0);
  return { id: page.id, title: pageTitle(page), icon: pageIcon(page), url: page.url, edited: page.last_edited_time, text: lines.join('\n\n'), images, cover: page.cover ? coverUrl(page) : '' };
}

/** Notion-hosted files are signed URLs that expire after an hour, so the app asks for a fresh one each time. */
export async function freshFileUrl(token, { block, page }) {
  if (block) {
    const b = await notion(token, `/blocks/${block}`);
    const img = b.image || b.file;
    return img?.type === 'external' ? img.external.url : img?.file?.url || '';
  }
  const p = await notion(token, `/pages/${page}`);
  return p.cover?.type === 'external' ? p.cover.external.url : p.cover?.file?.url || '';
}
