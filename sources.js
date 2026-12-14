'use strict';
// Real imports: Pinterest (public feeds or the v5 API) and Notion (API), plus sync on open.
// Talks to the serverless routes in /api. Loads after app.js, collect.js and organize.js.
// Imports land in the library next to the sample references; nothing is replaced.

const sourceState = {
  status: null,           // /api/status, or false when the server is unreachable
  pinterest: { input: '', loading: false, error: '', result: null, selected: new Set(), keepSynced: true, boards: null, boardSel: new Set() },
  notion: { loading: false, error: '', pages: null, query: '', selected: new Set(), progress: '' },
};
if (!Array.isArray(db.syncSources)) db.syncSources = [];

collectModes.push(
  ['pinterest', 'Import from Pinterest', 'Bring in pins from your profile or a board. Credits come with every pin.'],
  ['notion', 'Import from Notion', 'Bring in pages, their text and their images.']
);

// ---------- shared ----------

async function api(path) {
  const res = await fetch(path, { credentials: 'same-origin' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

async function loadSourceStatus() {
  try { sourceState.status = await api('/api/status'); }
  catch { sourceState.status = false; }
  if (page === 'Collect' || page === 'Modules') render();
}

const knownIds = () => new Set(db.refs.map(ref => ref.externalId).filter(Boolean));
const fmtDay = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Adds records (with ids already set) to the library and saves. Returns the added records. */
function addToLibrary(records) {
  const known = knownIds();
  const fresh = records.filter(record => !record.externalId || !known.has(record.externalId));
  if (!fresh.length) return [];
  const collectedAt = new Date().toISOString();
  const previous = db.refs;
  db.refs = [...fresh.map(record => ({ ...record, moduleId: moduleForReference(record), collectedAt })), ...previous];
  if (!save()) { db.refs = previous; return []; }
  return fresh;
}

function rememberSource(entry) {
  db.syncSources = db.syncSources.filter(item => item.key !== entry.key);
  db.syncSources.push({ ...entry, syncedAt: new Date().toISOString() });
  save();
}

function pinRecord(pin, origin) {
  return {
    id: uid(),
    externalId: 'pinterest:' + pin.id,
    title: pin.title || `Pinterest save · ${fmtDay(pin.savedAt)}`,
    kind: 'Image',
    photo: pin.image,
    source: 'Pinterest',
    credit: origin.credit,
    sourceContext: origin.context,
    sourceUrl: pin.link,
    reason: pin.note || '',
    capture: 'Pinterest',
    savedAt: pin.savedAt,
  };
}

function pinOrigin(result) {
  if (result.mode === 'account') return { credit: 'Your Pinterest board', context: 'Pinterest · ' + (result.boardName || 'board') };
  const who = result.profileName || result.user;
  return result.board
    ? { credit: `Saved by ${who} on Pinterest`, context: `Pinterest board · ${result.board.name}` }
    : { credit: `Saved by ${who} on Pinterest`, context: `Pinterest · ${who}'s saves` };
}

function goToLibraryAfterImport(added, where) {
  moduleView = 'Module';
  resetOrganizeBrowse();
  collectMode = null;
  go('Modules', '');
  show(added.length ? `Imported ${added.length} ${added.length === 1 ? 'reference' : 'references'} from ${where}.` : `Everything from ${where} is already in your library.`);
}

// ---------- Pinterest ----------

async function findPins() {
  const s = sourceState.pinterest;
  s.loading = true; s.error = ''; s.result = null; render();
  try {
    const data = await api('/api/pinterest?url=' + encodeURIComponent(s.input));
    const known = knownIds();
    s.result = data;
    s.selected = new Set(data.pins.filter(pin => !known.has('pinterest:' + pin.id)).map(pin => pin.id));
  } catch (err) { s.error = err.message; }
  s.loading = false; render();
  document.getElementById('pinterest-results')?.focus({ preventScroll: true });
}

function importPins() {
  const s = sourceState.pinterest;
  const origin = pinOrigin(s.result);
  const added = addToLibrary(s.result.pins.filter(pin => s.selected.has(pin.id)).map(pin => pinRecord(pin, origin)));
  if (s.keepSynced && s.result.mode === 'public') {
    const label = s.result.board ? `${s.result.board.name} board` : `${s.result.profileName || s.result.user}'s saves`;
    rememberSource({ key: 'pinterest:' + s.input.trim().toLowerCase(), type: 'pinterest', url: s.input.trim(), label });
  }
  s.result = null;
  goToLibraryAfterImport(added, 'Pinterest');
}

async function loadBoards() {
  const s = sourceState.pinterest;
  s.loading = true; s.error = ''; render();
  try { s.boards = (await api('/api/pinterest?boards=1')).boards; }
  catch (err) { s.error = err.message; }
  s.loading = false; render();
}

async function importBoards() {
  const s = sourceState.pinterest;
  s.loading = true; render();
  const added = [];
  try {
    for (const board of s.boards.filter(b => s.boardSel.has(b.id))) {
      const { pins } = await api('/api/pinterest?board_id=' + encodeURIComponent(board.id));
      added.push(...addToLibrary(pins.map(pin => pinRecord(pin, pinOrigin({ mode: 'account', boardName: board.name })))));
      rememberSource({ key: 'pinterest-board:' + board.id, type: 'pinterest-board', boardId: board.id, label: board.name });
    }
  } catch (err) { s.error = err.message; }
  s.loading = false;
  if (!s.error) goToLibraryAfterImport(added, 'Pinterest'); else render();
}

function pinterestCapture() {
  const s = sourceState.pinterest;
  const st = sourceState.status;
  const account = st && st.pinterest.oauth ? `<section class="om-src-block">
      <header><h2>Your Pinterest account</h2><p class="muted">Every board, including secret ones you choose.</p></header>
      ${st.pinterest.connected ? (s.boards ? boardPicker(s) : `<div class="row"><button type="button" class="primary" data-src="boards">Show my boards</button><button type="button" data-src="disconnect" data-value="pinterest">Disconnect</button></div>`)
        : '<div class="row"><a class="button primary" href="/api/pinterest-connect">Connect Pinterest</a></div>'}
    </section>` : '';
  const results = s.result ? pinResults(s) : '';
  return `${account}
    <section class="om-src-block">
      <header><h2>${st && st.pinterest.oauth ? 'Or paste a public link' : 'Paste your Pinterest link'}</h2>
        <p class="muted">A profile link brings in your latest public saves. A board link brings in that board.</p></header>
      <form class="om-src-form" data-src-form="pinterest">
        <label class="visually-hidden" for="pinterest-link">Pinterest profile or board link</label>
        <input id="pinterest-link" name="url" type="text" inputmode="url" autocomplete="off" spellcheck="false" required
          placeholder="pinterest.com/yourname or pinterest.com/yourname/board" value="${escape(s.input)}">
        <button type="submit" class="primary" ${s.loading ? 'disabled' : ''}>${s.loading ? 'Finding pins…' : 'Find pins'}</button>
      </form>
      ${s.error ? `<p class="om-src-error" role="alert">${escape(s.error)}</p>` : ''}
      ${st === false ? '<p class="om-src-error" role="alert">This copy of OuterMind is running without its server, so it can’t reach Pinterest. Open the deployed version.</p>' : ''}
    </section>
    ${results}`;
}

function pinResults(s) {
  const known = knownIds();
  const r = s.result;
  const name = r.board ? r.board.name : `${r.profileName || r.user}’s latest saves`;
  const fresh = r.pins.filter(pin => !known.has('pinterest:' + pin.id));
  return `<section class="om-src-block" id="pinterest-results" tabindex="-1" aria-labelledby="pin-results-title">
    <header class="om-src-results-head"><div><h2 id="pin-results-title">${escape(name)}</h2>
      <p class="muted">${r.pins.length} pins found${fresh.length < r.pins.length ? ` · ${r.pins.length - fresh.length} already in your library` : ''}</p></div>
      <div class="row"><button type="button" data-src="pins-all">Select all</button><button type="button" data-src="pins-none">Clear</button></div></header>
    ${r.pins.length ? `<div class="om-pin-grid">${r.pins.map(pin => {
      const have = known.has('pinterest:' + pin.id);
      return `<label class="om-pin ${have ? 'is-known' : ''}"><input type="checkbox" data-pin="${escape(pin.id)}" ${s.selected.has(pin.id) ? 'checked' : ''} ${have ? 'disabled' : ''}>
        <img src="${escape(pin.thumb || pin.image)}" alt="${escape(pin.title || 'Pin')}" loading="lazy" referrerpolicy="no-referrer">
        <span>${have ? 'In library' : escape(pin.title || fmtDay(pin.savedAt))}</span></label>`;
    }).join('')}</div>` : '<p class="muted">No public pins here yet.</p>'}
    <footer class="om-src-foot">
      <label class="check"><input type="checkbox" data-src="sync" ${s.keepSynced ? 'checked' : ''}> Check for new pins each time I open OuterMind</label>
      <button type="button" class="primary" data-src="import-pins" ${s.selected.size ? '' : 'disabled'}>Import ${s.selected.size} ${s.selected.size === 1 ? 'pin' : 'pins'}</button>
    </footer></section>`;
}

function boardPicker(s) {
  if (!s.boards.length) return '<p class="muted">This account has no boards yet.</p>';
  return `<div class="om-board-grid">${s.boards.map(b => `<label class="om-board"><input type="checkbox" data-board="${escape(b.id)}" ${s.boardSel.has(b.id) ? 'checked' : ''}>
      ${b.cover ? `<img src="${escape(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="om-board-blank" aria-hidden="true"></span>'}
      <strong>${escape(b.name)}</strong><small>${b.pins ?? '–'} pins${b.privacy === 'SECRET' ? ' · secret' : ''}</small></label>`).join('')}</div>
    <div class="row right"><button type="button" class="primary" data-src="import-boards" ${s.boardSel.size && !s.loading ? '' : 'disabled'}>${s.loading ? 'Importing…' : `Import ${s.boardSel.size} ${s.boardSel.size === 1 ? 'board' : 'boards'}`}</button></div>`;
}

// ---------- Notion ----------

async function loadNotionPages() {
  const n = sourceState.notion;
  n.loading = true; n.error = ''; render();
  try { n.pages = (await api('/api/notion?pages=1&q=' + encodeURIComponent(n.query))).pages; }
  catch (err) { n.error = err.message; }
  n.loading = false; render();
}

function notionRecords(pageData) {
  const pageUrl = pageData.url;
  const images = pageData.images.map((img, i) => ({
    id: uid(), externalId: 'notion-image:' + img.id, kind: 'Image', photo: img.url,
    title: img.caption || `${pageData.title} · image ${i + 1}`, source: 'Notion', credit: 'Your Notion page',
    sourceContext: `From the Notion page “${pageData.title}”`, sourceUrl: pageUrl, reason: '', capture: 'Notion image',
  }));
  const note = {
    id: uid(), externalId: 'notion-page:' + pageData.id, kind: 'Research', title: pageData.title,
    source: 'Notion', credit: 'Your Notion page', sourceContext: 'Notion page' + (pageData.edited ? ` · edited ${fmtDay(pageData.edited)}` : ''),
    sourceUrl: pageUrl, text: pageData.text, reason: '', capture: 'Notion page', linked: images.map(img => img.id),
    ...(pageData.cover ? { photo: pageData.cover } : {}),
  };
  return [note, ...images];
}

async function importNotionPages() {
  const n = sourceState.notion;
  const picked = n.pages.filter(p => n.selected.has(p.id));
  n.loading = true; n.error = '';
  const added = [];
  try {
    for (const [i, p] of picked.entries()) {
      n.progress = `Reading ${i + 1} of ${picked.length}: ${p.title}`; render();
      const data = await api('/api/notion?page=' + encodeURIComponent(p.id));
      added.push(...addToLibrary(notionRecords(data)));
      rememberSource({ key: 'notion-page:' + p.id, type: 'notion-page', pageId: p.id, label: p.title });
    }
  } catch (err) { n.error = err.message; }
  n.loading = false; n.progress = '';
  if (n.error) return render();
  n.selected.clear();
  goToLibraryAfterImport(added, 'Notion');
}

function notionCapture() {
  const n = sourceState.notion;
  const st = sourceState.status;
  if (st === null) { loadSourceStatus(); return '<p class="muted">Checking your connections…</p>'; }
  if (st === false) return '<p class="om-src-error" role="alert">This copy of OuterMind is running without its server, so it can’t reach Notion. Open the deployed version.</p>';
  if (!st.notion.connected) {
    return st.notion.oauth ? `<section class="om-src-block"><header><h2>Connect your workspace</h2>
        <p class="muted">Notion asks which pages to share with OuterMind. Only those pages come in, and you can change them later in Notion.</p></header>
        <div class="row"><a class="button primary" href="/api/notion-connect">Connect Notion</a></div></section>`
      : `<section class="om-src-block"><header><h2>Notion isn’t set up here yet</h2>
        <p class="muted">Whoever runs this deployment needs to add a Notion integration. The steps are in the README, under “Notion”.</p></header></section>`;
  }
  if (!n.pages && !n.loading && !n.error) { loadNotionPages(); }
  const list = n.pages ? (n.pages.length ? `<ul class="om-page-list">${n.pages.map(p => {
      const have = knownIds().has('notion-page:' + p.id);
      return `<li><label class="${have ? 'is-known' : ''}"><input type="checkbox" data-npage="${escape(p.id)}" ${n.selected.has(p.id) ? 'checked' : ''} ${have ? 'disabled' : ''}>
        <span class="om-page-icon" aria-hidden="true">${escape(p.icon || '▤')}</span><span><strong>${escape(p.title)}</strong>
        <small>${have ? 'In library' : 'Edited ' + fmtDay(p.edited)}</small></span></label></li>`;
    }).join('')}</ul>` : '<p class="muted">No pages are shared with OuterMind. In Notion, open a page, choose ••• then Connections, and add OuterMind.</p>') : '';
  return `<section class="om-src-block">
      <header class="om-src-results-head"><div><h2>${escape(st.notion.workspace || 'Your Notion')}</h2><p class="muted">Pages shared with OuterMind. Each page comes in as a note, with its images as references linked to it.</p></div>
        ${st.notion.oauth && !st.notion.workspaceToken ? '<button type="button" data-src="disconnect" data-value="notion">Disconnect</button>' : ''}</header>
      <form class="om-src-form" data-src-form="notion"><label class="visually-hidden" for="notion-q">Search pages</label>
        <input id="notion-q" name="q" type="search" placeholder="Search pages" value="${escape(n.query)}"><button type="submit">Search</button></form>
      ${n.error ? `<p class="om-src-error" role="alert">${escape(n.error)}</p>` : ''}
      ${n.loading && !n.progress ? '<p class="muted">Loading pages…</p>' : list}
      ${n.pages?.length ? `<footer class="om-src-foot"><span class="muted">${escape(n.progress)}</span>
        <button type="button" class="primary" data-src="import-notion" ${n.selected.size && !n.loading ? '' : 'disabled'}>${n.loading ? 'Importing…' : `Import ${n.selected.size} ${n.selected.size === 1 ? 'page' : 'pages'}`}</button></footer>` : ''}
    </section>`;
}

captureViews.pinterest = pinterestCapture;
captureViews.notion = notionCapture;

// ---------- Import page: real sources first ----------

function realSourceRows() {
  const brand = file => `<img src="onboarding-assets/brands/${file}" alt="">`;
  return [
    sourceImportButton('pinterest', brand('pinterest.svg'), 'Pinterest', 'Your profile or any board'),
    sourceImportButton('notion', brand('notion.svg'), 'Notion', 'Pages, notes and their images'),
  ].join('');
}

function syncedSourceList() {
  if (!db.syncSources.length) return '';
  return `<section class="import-group" aria-labelledby="synced-title"><div class="import-section-heading"><h2 id="synced-title">Kept in sync</h2>
      <button type="button" data-src="sync-now">Sync now</button></div>
    <ul class="om-synced">${db.syncSources.map(item => `<li><img src="onboarding-assets/brands/${item.type.startsWith('notion') ? 'notion' : 'pinterest'}.svg" alt="">
      <span><strong>${escape(item.label)}</strong><small>Checked ${fmtDay(item.syncedAt)}</small></span>
      <button type="button" data-src="unsync" data-value="${escape(item.key)}" aria-label="Stop syncing ${escape(item.label)}">Stop syncing</button></li>`).join('')}</ul></section>`;
}

// ---------- Sync on open ----------

async function syncSources({ quiet = true } = {}) {
  if (!db.syncSources.length || sourceState.status === false) return;
  let added = 0;
  for (const item of db.syncSources) {
    try {
      if (item.type === 'pinterest') {
        const data = await api('/api/pinterest?url=' + encodeURIComponent(item.url));
        added += addToLibrary(data.pins.map(pin => pinRecord(pin, pinOrigin(data)))).length;
      } else if (item.type === 'pinterest-board') {
        const { pins } = await api('/api/pinterest?board_id=' + encodeURIComponent(item.boardId));
        added += addToLibrary(pins.map(pin => pinRecord(pin, pinOrigin({ mode: 'account', boardName: item.label })))).length;
      } else if (item.type === 'notion-page') {
        const data = await api('/api/notion?page=' + encodeURIComponent(item.pageId));
        const records = notionRecords(data);
        const note = db.refs.find(ref => ref.externalId === 'notion-page:' + item.pageId);
        const newImages = addToLibrary(records.slice(1));
        if (note) { note.text = data.text; note.title = data.title; note.linked = [...new Set([...(note.linked || []), ...newImages.map(img => img.id)])]; save(); }
        added += newImages.length;
      }
      item.syncedAt = new Date().toISOString();
    } catch { /* a source that fails stays listed and is tried next time */ }
  }
  save();
  render();
  if (added || !quiet) show(added ? `Synced ${added} new ${added === 1 ? 'reference' : 'references'}.` : 'Your sources are up to date.');
}

// ---------- events ----------

document.addEventListener('submit', event => {
  const form = event.target.closest('[data-src-form]');
  if (!form) return;
  event.preventDefault();
  event.stopPropagation();
  const kind = form.dataset.srcForm;
  if (kind === 'pinterest' || kind === 'pinterest-onramp') {
    sourceState.pinterest.input = form.elements.url.value.trim();
    collectMode = 'pinterest'; importProvider = '';
    if (kind === 'pinterest-onramp') go('Collect', activeModule);
    findPins();
  }
  if (kind === 'notion') { sourceState.notion.query = form.elements.q.value.trim(); loadNotionPages(); }
}, true);

document.addEventListener('change', event => {
  const t = event.target;
  if (t.dataset.pin) { const s = sourceState.pinterest.selected; t.checked ? s.add(t.dataset.pin) : s.delete(t.dataset.pin); refreshCount(); }
  if (t.dataset.board) { const s = sourceState.pinterest.boardSel; t.checked ? s.add(t.dataset.board) : s.delete(t.dataset.board); render(); }
  if (t.dataset.npage) { const s = sourceState.notion.selected; t.checked ? s.add(t.dataset.npage) : s.delete(t.dataset.npage); render(); }
  if (t.dataset.src === 'sync') sourceState.pinterest.keepSynced = t.checked;
});

function refreshCount() {
  const n = sourceState.pinterest.selected.size;
  const button = document.querySelector('[data-src="import-pins"]');
  if (button) { button.textContent = `Import ${n} ${n === 1 ? 'pin' : 'pins'}`; button.disabled = !n; }
}

document.addEventListener('click', async event => {
  const el = event.target.closest('[data-src]');
  if (!el || el.matches('input')) return;
  const action = el.dataset.src;
  const s = sourceState.pinterest;
  if (action === 'pins-all') { s.result.pins.forEach(pin => !knownIds().has('pinterest:' + pin.id) && s.selected.add(pin.id)); render(); }
  if (action === 'pins-none') { s.selected.clear(); render(); }
  if (action === 'import-pins') importPins();
  if (action === 'boards') loadBoards();
  if (action === 'import-boards') importBoards();
  if (action === 'import-notion') importNotionPages();
  if (action === 'sync-now') syncSources({ quiet: false });
  if (action === 'unsync') { db.syncSources = db.syncSources.filter(item => item.key !== el.dataset.value); save(); render(); }
  if (action === 'disconnect') { await fetch('/api/disconnect?service=' + el.dataset.value); await loadSourceStatus(); if (el.dataset.value === 'notion') sourceState.notion.pages = null; render(); }
});

// Coming back from a Pinterest or Notion sign-in lands on that import.
(() => {
  const params = new URLSearchParams(location.search);
  const back = params.get('import');
  if (back === 'pinterest' || back === 'notion') {
    collectMode = back; importProvider = '';
    if (params.get('error')) sourceState[back].error = params.get('error');
    history.replaceState(null, '', location.pathname);
    window.addEventListener('load', () => go('Collect', ''), { once: true });
  }
})();

loadSourceStatus().then(() => syncSources());
