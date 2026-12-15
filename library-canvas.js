'use strict';

// Canvas: a freeform board for laying out references and linking them together.
// Pan and zoom, drag references in from the Library panel, draw arrows from one to
// another, add plain text, tidy into a grid. Everything saves as you go.
//
// Data (db.canvases[key]): {v:3, nodes:[{id, x, y, refId, w} | {id, x, y, refId, w, sample:{row, w}} | {id, x, y, note, plain:true}],
//   (a node with `sample` is a cropped part of a reference, from the details page; see projects.js)
//   links:[{id, from, to, label}], view:{x, y, z}}. Older boards are upgraded on open.

const CVS_MIN_ZOOM = .25, CVS_MAX_ZOOM = 2, CVS_CARD_W = 280;

// Kept for other files that still look these up.
let canvasShelfOpen = false, canvasDraft = '', canvasConnecting = false, canvasExpanded = false;
function sizeCanvasComposer() {}
function filterCanvasShelf() {}

let canvasBoardKey = ''; // the open board; empty shows the list of boards
const canvasKey = () => canvasBoardKey;
const currentCanvas = () => db.canvases?.[canvasKey()] || {nodes:[], links:[]};
const cvsIcon = d => `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

let cvs = null; // the board that is on screen right now
let cvsPendingFocus = '';

function closeCanvasTools() { cvs = null; }
function showCanvasIndex() { canvasBoardKey = ''; cvs = null; }
function resetCanvasInteraction() { if (cvs) { cvs.sel.clear(); cvs.selEdge = ''; cvs.tool = 'select'; } }

function visibleCanvasNodes(board) {
  const references = new Set(db.refs.map(ref => ref.id));
  return board.nodes.filter(node => !node.refId || references.has(node.refId));
}

function focusCanvasNode(id) {
  if (!cvs?.root?.isConnected) return null;
  const node = cvs.nodeEls.get(id);
  if (!node) return null;
  cvs.sel = new Set([id]);
  cvs.selEdge = '';
  cvsPaintSelection();
  const box = cvsNodeBox(id);
  const rect = cvs.stage.getBoundingClientRect();
  const sx = box.x * cvs.view.z + cvs.view.x, sy = box.y * cvs.view.z + cvs.view.y;
  if (sx < 40 || sy < 40 || sx + box.w * cvs.view.z > rect.width - 40 || sy + box.h * cvs.view.z > rect.height - 40) {
    cvs.view.x = rect.width / 2 - (box.x + box.w / 2) * cvs.view.z;
    cvs.view.y = rect.height / 2 - (box.y + box.h / 2) * cvs.view.z;
    cvsApplyView();
  }
  return node;
}

/* ── Board data ─────────────────────────────────────────────────────────── */

function cvsUpgrade(board) {
  if (board.v === 3) return board;
  // Older boards used smaller cards on a tighter grid; give the bigger cards room.
  const scale = board.v === 2 ? 1.4 : 2;
  return {...board, v:3, links:board.links || [], nodes:(board.nodes || []).map(node => ({...node, x:Math.round(node.x * scale), y:Math.round(node.y * scale), ...(node.refId ? {w:(node.w && node.w !== 200) ? node.w : CVS_CARD_W} : {})}))};
}

function cvsPersist(next, {history = true} = {}) {
  if (history) { cvs.history.push(cvs.board); if (cvs.history.length > 60) cvs.history.shift(); next = {...next, updatedAt:Date.now()}; }
  cvs.board = next;
  const previous = db.canvases;
  db.canvases = {...previous, [cvs.key]:next};
  if (!save()) db.canvases = previous;
}

// Rough height of a reference card before it is drawn: the picture at its own proportions plus the caption.
function cvsEstimateHeight(node) {
  if (node.sample) return Math.round((node.w || 220) * .75 + 56);
  const ref = db.refs.find(item => item.id === node.refId);
  const w = node.w || CVS_CARD_W;
  const size = ref?.photo ? photoSizes.get(ref.photo) : null;
  return Math.round((size ? w * size[1] / size[0] : w * .75) + 60);
}

function cvsFreeSpot(board, near, w = CVS_CARD_W, h = 230) {
  const taken = visibleCanvasNodes(board).map(node => {
    const el = cvs?.nodeEls?.get(node.id);
    const box = {x:node.x, y:node.y, w:el?.offsetWidth || node.w || CVS_CARD_W, h:el?.offsetHeight || (node.refId ? cvsEstimateHeight(node) : 40)};
    // A card showing its traits takes up room on both sides and above.
    const pad = typeof cvsTraitPad === 'function' ? cvsTraitPad(node) : {side:0, top:0, bottom:0};
    return {x:box.x - pad.side, y:box.y - pad.top, w:box.w + 2 * pad.side, h:box.h + pad.top + pad.bottom};
  });
  // The new card shows its traits too, so it needs the same room on both sides and above.
  const side = typeof CVS_TRAIT_SIDE === 'number' && w >= CVS_CARD_W ? CVS_TRAIT_SIDE : 0, top = side ? CVS_TRAIT_TOP : 0, bottom = side ? 150 : 0;
  const hit = (x, y) => taken.some(box => x - side < box.x + box.w + 32 && x + w + side + 32 > box.x && y - top < box.y + box.h + 32 && y + h + bottom + 32 > box.y);
  // Nearest free spot, preferring to sit beside what is already there rather than above or below it.
  const stepX = w + 2 * side + 48, stepY = Math.max(h, 200) + top + bottom + 48;
  const slots = [];
  for (let i = -6; i <= 6; i++) for (let j = -3; j <= 3; j++) slots.push([i, j, Math.abs(j) * 2.4 + Math.abs(i) + (i < 0 ? .3 : 0)]);
  slots.sort((p, q) => p[2] - q[2]);
  for (const [i, j] of slots) {
    const x = Math.round(near.x + i * stepX), y = Math.round(near.y + j * stepY);
    if (!hit(x, y)) return {x, y};
  }
  return near;
}

function cvsViewCenter() {
  if (!cvs?.stage?.isConnected) { const view = currentCanvas().view; return view ? {x:(380 - view.x) / view.z, y:(260 - view.y) / view.z} : {x:240, y:160}; }
  const rect = cvs.stage.getBoundingClientRect();
  return {x:(rect.width / 2 - cvs.view.x) / cvs.view.z - CVS_CARD_W / 2, y:(rect.height / 2 - cvs.view.y) / cvs.view.z - 140};
}

// Put references on the board. With a point, a single reference lands there; otherwise
// each goes to the nearest free space around the middle of the view.
function addReferencesToCanvas(refIds, position = null) {
  const live = cvs?.root?.isConnected;
  const board = live ? cvs.board : cvsUpgrade(currentCanvas());
  if (!live && !canvasKey()) return false;
  const onBoard = new Set(board.nodes.filter(node => !node.sample).map(node => node.refId));
  const ids = [...new Set(refIds)].filter(id => !onBoard.has(id) && db.refs.some(ref => ref.id === id));
  if (!ids.length) return true;
  const saved = live ? cvs : null;
  const nodes = [...board.nodes];
  const center = cvsViewCenter();
  ids.forEach((refId, i) => {
    const fresh = {id:uid(), refId, w:CVS_CARD_W};
    const spot = position && ids.length === 1 ? position : cvsFreeSpot({...board, nodes}, {x:center.x, y:center.y}, CVS_CARD_W, cvsEstimateHeight(fresh));
    nodes.push({...fresh, x:Math.round(spot.x), y:Math.round(spot.y)});
  });
  const next = {...board, v:3, nodes, links:board.links || []};
  if (saved) { cvsPersist(next); cvsRenderAll(); cvs.sel = new Set([nodes.at(-1).id]); cvsPaintSelection(); }
  else { const previous = db.canvases; db.canvases = {...previous, [canvasKey()]:next}; if (!save()) db.canvases = previous; cvsPendingFocus = nodes.at(-1).id; }
  if (typeof onOrganizeCanvasAction === 'function') onOrganizeCanvasAction('add');
  return true;
}

/* ── Markup ─────────────────────────────────────────────────────────────── */

/* ── Boards: named, independent, listed on the Canvas tab ───────────────── */

const cvsBoardTitle = (key, board) => board.title || (key === 'library' ? 'Library board' : (workspaceModules[key]?.[0] ? workspaceModules[key][0] + ' board' : 'Untitled board'));

// Every saved board (not the saved Knowledge Links), newest first. Boards from the old
// per-module canvases appear too, once they hold something.
function cvsBoardList() {
  return Object.entries(db.canvases || {})
    .filter(([key, board]) => !key.includes(':logic:') && (key.startsWith('board:') || board.nodes?.length))
    .map(([key, board]) => ({key, board, title:cvsBoardTitle(key, board), nodes:visibleCanvasNodes({nodes:board.nodes || []}), updated:board.updatedAt || board.createdAt || 0}))
    .sort((a, b) => b.updated - a.updated);
}

function cvsCreateBoard(title = 'Untitled board') {
  const key = 'board:' + uid();
  const previous = db.canvases;
  db.canvases = {...previous, [key]:{v:3, title, nodes:[], links:[], createdAt:Date.now(), updatedAt:Date.now()}};
  if (!save()) { db.canvases = previous; return ''; }
  return key;
}

function cvsAgo(time) {
  if (!time) return '';
  const days = Math.floor((Date.now() - time) / 864e5);
  return days < 1 ? 'today' : days === 1 ? 'yesterday' : days < 30 ? days + ' days ago' : new Date(time).toLocaleDateString(undefined, {month:'short', day:'numeric'});
}

function cvsIndex() {
  const boards = cvsBoardList();
  const cards = boards.map(({key, title, nodes, board, updated}) => {
    const covers = nodes.filter(node => node.refId).slice(0, 3).map(node => db.refs.find(ref => ref.id === node.refId)).filter(Boolean);
    const count = nodes.filter(node => node.refId).length;
    const slots = [0, 1, 2].map(i => `<span>${covers[i] ? organizeArt(covers[i]) : ''}</span>`).join('');
    return `<button type="button" class="cvs-board-card" data-cvsnav="open" data-key="${escape(key)}">
      <span class="cvs-cover">${slots}</span>
      <strong>${escape(title)}</strong>
      <small>${count} ${count === 1 ? 'reference' : 'references'}${updated ? `<em>${cvsAgo(updated)}</em>` : ''}</small></button>`;
  }).join('');
  return `<section class="cvs-index" aria-label="Boards">
    
    <div class="cvs-grid">${cards}<button type="button" class="cvs-board-card cvs-new" data-cvsnav="new"><span class="cvs-cover cvs-cover-new" aria-hidden="true">${cvsIcon('<path d="M8 3.5v9M3.5 8h9"/>')}</span><strong>New board</strong><small>Start from a blank canvas</small></button></div>
  </section>`;
}

const cvsBackArrow = '<svg class="back-arrow" width="11" height="8" viewBox="0 0 11 8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H1.5M4.2 1.3 1.5 4l2.7 2.7"/></svg>';

document.addEventListener('click', event => {
  const control = event.target.closest('[data-cvsnav]');
  if (!control || $('om-workspace').hidden) return;
  const action = control.dataset.cvsnav;
  if (action === 'open') { canvasBoardKey = control.dataset.key; cvs = null; render(); }
  else if (action === 'new') { const key = cvsCreateBoard(); if (key) { canvasBoardKey = key; cvs = null; render(); setTimeout(() => $('main').querySelector('.cvs-title')?.select(), 60); } }
  else if (action === 'back') { showCanvasIndex(); render(); }
  else if (action === 'delete') {
    const board = db.canvases?.[canvasBoardKey];
    if (!board) return;
    const key = canvasBoardKey;
    dialog(`<div class="stack"><h2>Delete this board?</h2><p class="cvs-confirm">“${escape(cvsBoardTitle(key, board))}” and its arrows will be removed. Your references stay in the Library.</p>
      <div class="row right"><button type="button" data-close>Cancel</button><button class="primary danger-fill">Delete board</button></div></div>`, () => {
      const next = {...db.canvases}; delete next[key];
      const previous = db.canvases; db.canvases = next;
      if (!save()) { db.canvases = previous; return false; }
      showCanvasIndex(); render();
      return true;
    });
  }
});

document.addEventListener('change', event => {
  const input = event.target.closest?.('.cvs-title');
  if (!input || !cvs) return;
  const title = input.value.trim() || 'Untitled board';
  input.value = title;
  cvsPersist({...cvs.board, title}, {history:false});
});
document.addEventListener('keydown', event => {
  if (event.target.classList?.contains('cvs-title') && (event.key === 'Enter' || event.key === 'Escape')) { event.preventDefault(); event.target.blur(); }
});

// "Open in canvas" from a reference: pick the board to put it on.
function openReferenceInCanvas(ref) {
  const go_ = key => { if (!key) return; canvasBoardKey = key; cvs = null; moduleView = 'Canvas'; go('Modules'); addReferencesToCanvas([ref.id]); };
  const boards = cvsBoardList();
  if (!boards.length) return go_(cvsCreateBoard());
  dialog(`<div class="stack"><h2>Add to a board</h2><div class="cvs-pick">${boards.map(({key, title, nodes}) =>
    `<button type="button" data-pick="${escape(key)}"><strong>${escape(title)}</strong><small>${nodes.filter(node => node.refId).length} references</small></button>`).join('')}
    <button type="button" data-pick="new" class="cvs-pick-new">${cvsIcon('<path d="M8 3.5v9M3.5 8h9"/>')}<strong>New board</strong></button></div>
    <div class="row right"><button type="button" data-close>Cancel</button></div></div>`);
  $('form').querySelectorAll('[data-pick]').forEach(button => button.onclick = () => { $('dialog').close(); go_(button.dataset.pick === 'new' ? cvsCreateBoard() : button.dataset.pick); });
}

function libraryCanvas() {
  const board = db.canvases?.[canvasBoardKey];
  if (!canvasBoardKey || !board) { canvasBoardKey = ''; return cvsIndex(); }
  return `<div class="cvs-head">
      <button type="button" class="cvs-crumb" data-cvsnav="back">Boards</button><span class="cvs-sep" aria-hidden="true">/</span>
      <input class="cvs-title" value="${escape(cvsBoardTitle(canvasBoardKey, board))}" maxlength="60" aria-label="Board name" spellcheck="false">
      <button type="button" class="cvs-quiet" data-cvsnav="delete">Delete board</button>
    </div>${cvsBoard()}`;
}

function cvsBoard() {
  queueMicrotask(cvsMount);
  const tool = (name, label, key, icon) => `<button type="button" data-cvs="tool:${name}" id="board-${name}" aria-pressed="false" aria-label="${label} (${key})" title="${label} (${key})">${cvsIcon(icon)}</button>`;
  return `<section class="cvs" id="cvs" aria-label="Reference canvas" tabindex="-1">
    <div class="cvs-stage" id="cvs-stage">
      <div class="cvs-world" id="cvs-world">
        <svg class="cvs-edges" id="cvs-edges" aria-hidden="true"><defs>
          <marker id="cvs-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M1.5 1.5 8.5 5l-7 3.5" fill="none" stroke="#7a7a82" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></marker>
          <marker id="cvs-arrow-on" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M1.5 1.5 8.5 5l-7 3.5" fill="none" stroke="#24222b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker>
        </defs><g id="cvs-paths"></g><path id="cvs-temp" class="cvs-temp" hidden/></svg>
        <div id="cvs-labels"></div><div id="cvs-nodes"></div>
      </div>
      <div class="cvs-marquee" id="cvs-marquee" hidden></div>
      <div class="cvs-context" id="cvs-context" hidden></div>
    </div>
    <div class="cvs-empty" id="cvs-empty" hidden><div><h2>Lay out your references</h2>
      <p>Drag references in from the panel, then drag from the edge of one to another to link them.</p></div></div>
    <aside class="cvs-panel" id="board-library" aria-label="Library" hidden>
      <header><div class="cvs-panel-tabs" role="group" aria-label="Show"><button type="button" data-cvs="panel-tab" data-tab="refs" aria-pressed="true">References</button><button type="button" data-cvs="panel-tab" data-tab="samples" aria-pressed="false">Samples</button></div><button type="button" data-cvs="library" aria-label="Close library">${cvsIcon('<path d="M4 4l8 8M12 4l-8 8"/>')}</button></header>
      <input type="search" id="cvs-search" placeholder="Search references" aria-label="Search references" autocomplete="off">
      <div class="cvs-panel-list" id="cvs-panel-list"></div>
    </aside>
    <p class="cvs-hint" id="cvs-hint" hidden></p>
    <div class="cvs-toolbar" role="toolbar" aria-label="Canvas tools">
      ${tool('select','Select and move','V','<path d="M3.5 2.5 12 7l-4.2 1.3L6.3 12.5z"/>')}
      ${tool('hand','Pan','H','<path d="M5.5 8V3.8a1 1 0 0 1 2 0V7m0-3.2a1 1 0 0 1 2 0V7m0-2.2a1 1 0 0 1 2 0V9.5c0 2.2-1.3 3.5-3.3 3.5-1.6 0-2.5-.7-3.4-2L3.4 8.8a1 1 0 0 1 1.6-1.2L5.5 8"/>')}
      ${tool('arrow','Arrow','A','<path d="M3 13 13 3M6 3h7v7"/>')}
      ${tool('text','Text','T','<path d="M3.5 4.5v-1h9v1M8 3.5v9M6.2 12.5h3.6"/>')}
      <i class="cvs-divider" aria-hidden="true"></i>
      <button type="button" class="cvs-add" id="board-add" data-cvs="library" aria-expanded="false" aria-controls="board-library" title="Add references (R)">${cvsIcon('<path d="M8 3.5v9M3.5 8h9"/>')}<span>References</span></button>
      <i class="cvs-divider" aria-hidden="true"></i>
      <button type="button" data-cvs="tidy" title="Arrange in a grid (selected items, or everything)">${cvsIcon('<rect x="2.5" y="2.5" width="4.5" height="4.5" rx=".8"/><rect x="9" y="2.5" width="4.5" height="4.5" rx=".8"/><rect x="2.5" y="9" width="4.5" height="4.5" rx=".8"/><rect x="9" y="9" width="4.5" height="4.5" rx=".8"/>')}<span>Tidy up</span></button>
      <button type="button" data-cvs="agent" title="Send the selection (or the whole board) to a coding agent">${cvsIcon('<path d="M3 8h8M8 4.5 11.5 8 8 11.5"/><path d="M13.5 3.5v9"/>')}<span>Send to agent</span></button>
      <button type="button" data-cvs="undo" id="cvs-undo" aria-label="Undo (⌘Z)" title="Undo (⌘Z)">${cvsIcon('<path d="M5.5 3.5 2.5 6.5l3 3M2.8 6.5H10a3.2 3.2 0 0 1 0 6.4H7"/>')}</button>
    </div>
  </section>`;
}

/* ── Mount ──────────────────────────────────────────────────────────────── */

function cvsMount() {
  const root = document.getElementById('cvs');
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = '1';
  const key = canvasKey();
  const board = cvsUpgrade(db.canvases?.[key] || {nodes:[], links:[]});
  cvs = {
    root, key, board, history:[], sel:new Set(), selEdge:'', tool:'select', editing:null, drag:null, spaceDown:false,
    stage:root.querySelector('#cvs-stage'), world:root.querySelector('#cvs-world'), nodesEl:root.querySelector('#cvs-nodes'),
    pathsEl:root.querySelector('#cvs-paths'), labelsEl:root.querySelector('#cvs-labels'), nodeEls:new Map(),
    view:board.view || null, panelOpen:false
  };
  const first = !cvs.view;
  cvs.view = cvs.view || {x:60, y:60, z:1};
  cvs.panelOpen = !visibleCanvasNodes(board).length;
  cvsRenderAll();
  cvsApplyView();
  if (first && visibleCanvasNodes(board).length) requestAnimationFrame(() => cvsFit(true));
  cvsRenderPanel();
  cvsSyncChrome();
  cvsBind();
  if (cvsPendingFocus) { const id = cvsPendingFocus; cvsPendingFocus = ''; requestAnimationFrame(() => { if (cvs?.nodeEls.has(id)) { cvs.panelOpen = false; cvsSyncChrome(); focusCanvasNode(id); } }); }
}

function cvsRenderAll() {
  cvsRenderNodes();
  cvsRenderEdges();
  cvsSyncChrome();
}

function cvsNodeEl(node) {
  const el = document.createElement('div');
  el.dataset.id = node.id;
  const handles = ['t','r','b','l'].map(side => `<i class="cvs-handle" data-side="${side}" title="Drag to another item to link"></i>`).join('');
  if (node.sample && typeof sampleCardHtml === 'function') {
    el.className = 'cvs-node cvs-ref cvs-sample';
    el.style.width = (node.w || 220) + 'px';
    el.innerHTML = sampleCardHtml(node) + handles + '<i class="cvs-resize" title="Drag to resize"></i>';
  } else if (node.refId && node.role && node.role !== 'whole' && typeof roleCardHtml === 'function') {
    el.className = 'cvs-node cvs-ref cvs-role is-' + node.role;
    el.style.width = (node.w || CVS_CARD_W) + 'px';
    el.innerHTML = roleCardHtml(node) + handles + '<i class="cvs-resize" title="Drag to resize"></i>';
  } else if (node.refId) {
    const ref = db.refs.find(item => item.id === node.refId);
    const credit = [ref.source && ref.source !== 'OuterMind starter' ? ref.source : '', ref.year].filter(Boolean).join(', ');
    el.className = 'cvs-node cvs-ref' + (typeof cvsTraitsOpen === 'function' && cvsTraitsOpen(node) ? ' has-traits' : '');
    el.style.width = (node.w || CVS_CARD_W) + 'px';
    el.innerHTML = (typeof roleTag === 'function' ? roleTag('whole') : '') + `<div class="cvs-art">${organizeArt(ref)}</div><div class="cvs-caption"><strong>${escape(ref.title)}</strong>${credit ? `<span>${escape(credit)}</span>` : ''}</div>${typeof cvsTraitsHtml === 'function' ? cvsTraitsHtml(node) : ''}${handles}<i class="cvs-resize" title="Drag to resize"></i>`;
  } else {
    el.className = 'cvs-node cvs-text';
    el.innerHTML = `<div class="cvs-text-body">${escape(node.note || '')}</div>${handles}`;
  }
  el.style.left = node.x + 'px';
  el.style.top = node.y + 'px';
  return el;
}

function cvsRenderNodes() {
  const nodes = visibleCanvasNodes(cvs.board);
  cvs.nodesEl.replaceChildren();
  cvs.nodeEls = new Map();
  for (const node of nodes) {
    const el = cvsNodeEl(node);
    cvs.nodesEl.append(el);
    cvs.nodeEls.set(node.id, el);
  }
  cvs.sel = new Set([...cvs.sel].filter(id => cvs.nodeEls.has(id)));
  cvsPaintSelection();
}

const cvsNode = id => cvs.board.nodes.find(node => node.id === id);

function cvsNodeBox(id) {
  const node = cvsNode(id), el = cvs.nodeEls.get(id);
  return {x:node.x, y:node.y, w:el?.offsetWidth || node.w || CVS_CARD_W, h:el?.offsetHeight || 120};
}

function cvsClip(box, toward) {
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const dx = toward.x - cx, dy = toward.y - cy;
  const t = Math.min(dx ? (box.w / 2) / Math.abs(dx) : Infinity, dy ? (box.h / 2) / Math.abs(dy) : Infinity);
  return {x:cx + dx * t, y:cy + dy * t};
}

function cvsEdgeLine(link) {
  if (!cvs.nodeEls.has(link.from) || !cvs.nodeEls.has(link.to)) return null;
  const a = cvsNodeBox(link.from), b = cvsNodeBox(link.to);
  const ca = {x:a.x + a.w / 2, y:a.y + a.h / 2}, cb = {x:b.x + b.w / 2, y:b.y + b.h / 2};
  const start = cvsClip(a, cb), end = cvsClip(b, ca);
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  if (length < 12 || Math.hypot(cb.x - ca.x, cb.y - ca.y) < Math.hypot(start.x - ca.x, start.y - ca.y) + Math.hypot(end.x - cb.x, end.y - cb.y)) return null;
  // Leave a small gap so the arrowhead does not touch the card.
  const ux = (end.x - start.x) / length, uy = (end.y - start.y) / length;
  return {x1:start.x + ux * 4, y1:start.y + uy * 4, x2:end.x - ux * 6, y2:end.y - uy * 6, mx:(start.x + end.x) / 2, my:(start.y + end.y) / 2};
}

function cvsRenderEdges() {
  const paths = [], labels = [];
  for (const link of cvs.board.links) {
    const line = cvsEdgeLine(link);
    if (!line) continue;
    const d = `M${line.x1} ${line.y1}L${line.x2} ${line.y2}`;
    paths.push(`<g class="cvs-edge" data-edge="${escape(link.id)}"><path class="cvs-edge-hit" d="${d}"/><path class="cvs-edge-line" d="${d}" /></g>`);
    if (link.label) labels.push(`<div class="cvs-edge-label" data-edge="${escape(link.id)}" style="left:${line.mx}px;top:${line.my}px">${escape(link.label)}</div>`);
  }
  cvs.pathsEl.innerHTML = paths.join('');
  cvs.labelsEl.querySelectorAll('.cvs-edge-label').forEach(label => label.remove());
  cvs.labelsEl.insertAdjacentHTML('beforeend', labels.join(''));
  cvsPaintSelection();
}

// During a drag only the arrows touching the moved cards change.
function cvsUpdateEdgesFor(ids) {
  for (const link of cvs.board.links) {
    if (!ids.has(link.from) && !ids.has(link.to)) continue;
    const group = cvs.pathsEl.querySelector(`[data-edge="${CSS.escape(link.id)}"]`);
    const line = cvsEdgeLine(link);
    if (!group) { if (line) { cvsRenderEdges(); return; } continue; }
    if (!line) { cvsRenderEdges(); return; }
    const d = `M${line.x1} ${line.y1}L${line.x2} ${line.y2}`;
    group.querySelectorAll('path').forEach(path => path.setAttribute('d', d));
    const label = cvs.labelsEl.querySelector(`[data-edge="${CSS.escape(link.id)}"]`);
    if (label) { label.style.left = line.mx + 'px'; label.style.top = line.my + 'px'; }
  }
}

function cvsPaintSelection() {
  if (!cvs) return;
  for (const [id, el] of cvs.nodeEls) el.classList.toggle('is-selected', cvs.sel.has(id));
  cvs.pathsEl.querySelectorAll('.cvs-edge').forEach(g => g.classList.toggle('is-selected', g.dataset.edge === cvs.selEdge));
  cvs.labelsEl.querySelectorAll('.cvs-edge-label').forEach(l => l.classList.toggle('is-selected', l.dataset.edge === cvs.selEdge));
  cvsPlaceContext();
}

/* ── View: pan, zoom, fit ───────────────────────────────────────────────── */

let cvsViewTimer = 0;
function cvsApplyView() {
  const {x, y, z} = cvs.view;
  cvs.world.style.transform = `translate(${x}px,${y}px) scale(${z})`;
  const label = cvs.root.querySelector('#cvs-zoom-label');
  if (label) label.textContent = Math.round(z * 100) + '%';
  cvsPlaceContext();
  clearTimeout(cvsViewTimer);
  cvsViewTimer = setTimeout(() => { if (cvs?.root.isConnected) cvsPersist({...cvs.board, view:{...cvs.view}}, {history:false}); }, 350);
}

function cvsZoomAt(factor, point) {
  const z = Math.min(CVS_MAX_ZOOM, Math.max(CVS_MIN_ZOOM, cvs.view.z * factor));
  const k = z / cvs.view.z;
  cvs.view = {x:point.x - (point.x - cvs.view.x) * k, y:point.y - (point.y - cvs.view.y) * k, z};
  cvsApplyView();
}

function cvsFit(quiet = false) {
  const nodes = visibleCanvasNodes(cvs.board);
  const rect = cvs.stage.getBoundingClientRect();
  if (!nodes.length) { cvs.view = {x:60, y:60, z:1}; return cvsApplyView(); }
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const node of nodes) { const b = cvsNodeBox(node.id); if (typeof cvsTraitPad === 'function') { const p = cvsTraitPad(node); b.x -= p.side; b.w += 2 * p.side; b.y -= p.top; b.h += p.top + p.bottom; } x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); }
  const pad = 90, left = cvs.panelOpen ? 330 : 0, bottom = 90;
  const aw = rect.width - left, ah = rect.height - bottom;
  const z = Math.min(1, Math.max(.4, Math.min((aw - pad * 2) / (x2 - x1), (ah - pad * 2) / (y2 - y1))));
  cvs.view = {z, x:left + (aw - (x2 - x1) * z) / 2 - x1 * z, y:(ah - (y2 - y1) * z) / 2 - y1 * z};
  cvsApplyView();
}

const cvsWorldPoint = event => {
  const rect = cvs.stage.getBoundingClientRect();
  return {x:(event.clientX - rect.left - cvs.view.x) / cvs.view.z, y:(event.clientY - rect.top - cvs.view.y) / cvs.view.z};
};
const cvsStagePoint = event => { const rect = cvs.stage.getBoundingClientRect(); return {x:event.clientX - rect.left, y:event.clientY - rect.top}; };

/* ── Chrome: tool state, hints, empty state, panel ─────────────────────── */

const cvsHints = {
  hand:'Drag to move around the board.',
  arrow:'Drag from one item to another to link them.',
  text:'Click anywhere to add text.'
};

function cvsSyncChrome() {
  if (!cvs?.root.isConnected) return;
  const root = cvs.root;
  const hand = cvs.tool === 'hand' || cvs.spaceDown;
  root.dataset.tool = hand ? 'hand' : cvs.tool;
  root.querySelectorAll('[data-cvs^="tool:"]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.cvs === 'tool:' + cvs.tool)));
  const empty = !visibleCanvasNodes(cvs.board).length;
  root.querySelector('#cvs-empty').hidden = !empty;
  const panel = root.querySelector('#board-library');
  panel.hidden = !cvs.panelOpen;
  root.querySelector('#board-add').setAttribute('aria-expanded', String(cvs.panelOpen));
  root.querySelector('#board-add').classList.toggle('is-on', cvs.panelOpen);
  root.classList.toggle('has-panel', cvs.panelOpen);
  root.querySelector('#cvs-undo').disabled = !cvs.history.length;
  const hint = root.querySelector('#cvs-hint');
  hint.textContent = cvsHints[cvs.tool] || '';
  hint.hidden = !cvsHints[cvs.tool];
  canvasShelfOpen = cvs.panelOpen;
}

function cvsRenderPanel() {
  const list = cvs.root.querySelector('#cvs-panel-list');
  const term = (cvs.root.querySelector('#cvs-search').value || '').trim().toLowerCase();
  cvs.root.querySelectorAll('[data-cvs=panel-tab]').forEach(tab => tab.setAttribute('aria-pressed', String((cvs.panelTab || 'refs') === tab.dataset.tab)));
  if (cvs.panelTab === 'samples' && typeof samplesPanelHtml === 'function') { list.innerHTML = samplesPanelHtml(cvs.board, term); return; }
  if (typeof partsPanelHtml === 'function') { list.innerHTML = partsPanelHtml(cvs.board, term); return; }
  const onBoard = new Set(cvs.board.nodes.filter(node => !node.sample).map(node => node.refId));
  const matches = db.refs.filter(ref => !term || term.split(/[\s,]+/).filter(Boolean).every(word => referenceSearchText(ref).includes(word)));
  list.innerHTML = matches.map(ref => {
    const placed = onBoard.has(ref.id);
    return `<button type="button" class="cvs-item${placed ? ' is-placed' : ''}" data-cvs="place" data-ref-id="${escape(ref.id)}" draggable="${!placed}" title="${escape(placed ? ref.title + ' (already on this board)' : ref.title)}">
      <span class="cvs-thumb">${organizeArt(ref)}</span><span class="cvs-item-text"><strong>${escape(ref.title)}</strong></span></button>`;
  }).join('') || '<p class="cvs-none">No matching references.</p>';
}

/* ── Contextual bar above the selection ─────────────────────────────────── */

function cvsPlaceContext() {
  const bar = cvs?.root?.querySelector('#cvs-context');
  if (!bar) return;
  let anchor = null, html = '';
  if (cvs.selEdge) {
    const link = cvs.board.links.find(item => item.id === cvs.selEdge), line = link && cvsEdgeLine(link);
    if (line) { anchor = {x:line.mx, y:line.my - 14}; html = `<button type="button" data-cvs="label">${link.label ? 'Edit label' : 'Add label'}</button><button type="button" data-cvs="reverse">Reverse</button><button type="button" data-cvs="remove">Remove</button>`; }
  } else if (cvs.sel.size === 1 && !cvs.drag?.moved) {
    const id = [...cvs.sel][0], node = cvsNode(id);
    if (node && cvs.nodeEls.has(id)) {
      const box = cvsNodeBox(id);
      anchor = {x:box.x + box.w / 2, y:box.y - 12};
      html = (node.refId && !node.sample && typeof roleContextHtml === 'function' ? roleContextHtml(node) : '') + (node.refId ? '<button type="button" data-cvs="open">Open</button>' : '<button type="button" data-cvs="edit-text">Edit</button>') + '<button type="button" data-cvs="remove">Remove</button>';
    }
  } else if (cvs.sel.size > 1 && !cvs.drag?.moved) {
    let x1 = Infinity, x2 = -Infinity, y1 = Infinity;
    for (const id of cvs.sel) { const b = cvsNodeBox(id); x1 = Math.min(x1, b.x); x2 = Math.max(x2, b.x + b.w); y1 = Math.min(y1, b.y); }
    anchor = {x:(x1 + x2) / 2, y:y1 - 12};
    html = '<button type="button" data-cvs="agent">Send to agent</button><button type="button" data-cvs="tidy">Tidy up</button><button type="button" data-cvs="remove">Remove</button>';
  }
  if (!anchor || cvs.editing) { bar.hidden = true; return; }
  if (bar.dataset.html !== html) { bar.innerHTML = html; bar.dataset.html = html; }
  bar.hidden = false;
  bar.style.left = (anchor.x * cvs.view.z + cvs.view.x) + 'px';
  bar.style.top = Math.max(8, anchor.y * cvs.view.z + cvs.view.y) + 'px';
}

/* ── Send to agent: a markdown handoff of the selection (or the whole board) ── */

function cvsHandoff(ids) {
  const board = cvs.board, nodes = visibleCanvasNodes(board).filter(node => !ids || ids.has(node.id));
  const keep = new Set(nodes.map(node => node.id));
  const name = node => { const ref = node.refId && db.refs.find(item => item.id === node.refId); return node.sample ? `${node.sample.w} (${ref?.title || 'sample'})` : ref ? ref.title : (node.note || 'Note').split('\n')[0].slice(0, 60); };
  const lines = [`# ${cvsBoardTitle(canvasBoardKey, board)}`, '', 'Design references laid out in OuterMind. Use them as context for the work below: study each one, and follow the connections between them.', ''];
  if (typeof roleSummaryLine === 'function') { const line = roleSummaryLine(nodes); if (line) lines.push('## What to take from where', '', line, ''); }
  lines.push('## References', '');
  for (const node of nodes.filter(item => item.refId && !item.sample)) {
    const ref = db.refs.find(item => item.id === node.refId); if (!ref) continue;
    const credit = [ref.source, ref.year].filter(Boolean).join(', ');
    lines.push(`### ${ref.title}${credit ? ` (${credit})` : ''}`);
    if (ref.kind) lines.push(`Kind: ${ref.kind}`);
    if (ref.url) lines.push(`Link: ${ref.url}`);
    if (typeof roleTakeLine === 'function') { const take = roleTakeLine(node); if (take) lines.push(take); }
    const why = ref.note || ref.reason; if (why) lines.push('', why);
    lines.push('');
  }
  const samples = nodes.filter(item => item.sample);
  if (samples.length && typeof sampleHandoffLines === 'function') lines.push(...sampleHandoffLines(samples));
  const notes = nodes.filter(item => item.plain && item.note);
  if (notes.length) lines.push('## Notes', '', ...notes.map(item => `- ${item.note.replace(/\n+/g, ' ')}`), '');
  const links = board.links.filter(link => keep.has(link.from) && keep.has(link.to));
  if (links.length) {
    const byId = new Map(nodes.map(node => [node.id, node]));
    lines.push('## Connections', '', ...links.map(link => `- ${name(byId.get(link.from))} → ${name(byId.get(link.to))}${link.label ? ` (${link.label})` : ''}`), '');
  }
  return lines.join('\n').trim() + '\n';
}

function refsHandoff(title, refs) {
  const lines = [`# ${title}`, '', 'Design references from OuterMind. Use them as context for the work below: study each one for what it does well.', '', '## References', ''];
  for (const ref of refs) {
    const credit = [ref.source, ref.year].filter(Boolean).join(', ');
    lines.push(`### ${ref.title}${credit ? ` (${credit})` : ''}`);
    if (ref.kind) lines.push(`Kind: ${ref.kind}`);
    if (ref.url) lines.push(`Link: ${ref.url}`);
    const why = ref.note || ref.reason; if (why) lines.push('', why);
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

// The shared "Send to agent" dialog: a markdown brief to copy or download.
function showAgentBrief(text, scope, filename) {
  dialog(`<div class="stack"><h2>Send to agent</h2>
    <p class="cvs-confirm">A brief of ${scope}: the references and why they matter. Paste it into Claude Code, Codex or any coding agent.</p>
    <textarea class="cvs-handoff" readonly rows="12" spellcheck="false">${escape(text)}</textarea>
    <div class="row right"><button type="button" data-close>Close</button><button type="button" id="cvs-download">Download .md</button><button class="primary">Copy</button></div></div>`,
    async () => { try { await navigator.clipboard.writeText(text); } catch { const area = $('form').querySelector('textarea'); area.select(); document.execCommand('copy'); } return true; });
  $('form').querySelector('#cvs-download').onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], {type:'text/markdown'}));
    link.download = filename.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.md';
    link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
}

function cvsSendToAgent() {
  // A project's board sends the whole project: brief, rules, style and the board (projects.js).
  const owner = !cvs.sel.size && (db.omProjects || []).find(p => p.boardKey === cvs.key);
  if (owner && typeof sendProject === 'function') return sendProject(owner);
  const picked = cvs.sel.size ? new Set(cvs.sel) : null;
  const title = cvsBoardTitle(canvasBoardKey, cvs.board);
  showAgentBrief(cvsHandoff(picked), picked ? `${picked.size} selected` : 'the whole board', title);
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-agent]');
  if (!control || $('om-workspace').hidden) return;
  if (control.dataset.agent === 'collection') {
    const refs = db.refs.filter(ref => ref.moduleId === activeModule), title = workspaceModules[activeModule]?.[0] || 'Collection';
    showAgentBrief(refsHandoff(title, refs), `${refs.length} ${refs.length === 1 ? 'reference' : 'references'} in ${title}`, title);
  } else if (control.dataset.agent === 'community') {
    const sample = communityAll().find(item => item.id === communityModuleId); if (!sample) return;
    const refs = communityRefs(sample);
    showAgentBrief(refsHandoff(sample.title, refs), `${refs.length} references in ${sample.title}`, sample.title);
  }
});

/* ── Editing: text, labels, removal ─────────────────────────────────────── */

function cvsAddText(point) {
  const node = {id:uid(), x:Math.round(point.x), y:Math.round(point.y), note:'', plain:true};
  const before = cvs.board;
  cvs.board = {...cvs.board, nodes:[...cvs.board.nodes, node]};
  cvsRenderNodes();
  cvs.sel = new Set([node.id]);
  cvsEditText(node.id, before);
}

// `fresh` is the board as it was before this text was added (nothing is saved until it has words).
function cvsEditText(id, fresh = null) {
  const el = cvs.nodeEls.get(id);
  const body = el?.querySelector('.cvs-text-body');
  if (!body) return;
  cvs.editing = id;
  cvs.sel = new Set([id]);
  cvsPaintSelection();
  el.classList.add('is-editing');
  body.contentEditable = 'plaintext-only';
  if (body.contentEditable !== 'plaintext-only') body.contentEditable = 'true';
  body.focus();
  const range = document.createRange(); range.selectNodeContents(body);
  const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range);
  let done = false, cancelled = false;
  const finish = () => {
    if (done) return; done = true;
    cvs.editing = null;
    body.removeEventListener('blur', finish); body.removeEventListener('keydown', onKey);
    body.contentEditable = 'false';
    el.classList.remove('is-editing');
    const text = cancelled ? '' : body.innerText.replace(/\n+$/, '').trim();
    const node = cvsNode(id);
    if (!node) return;
    if (fresh) {
      if (!text) { cvs.board = fresh; cvs.sel = new Set(); }
      else { cvs.history.push(fresh); cvsPersist({...cvs.board, nodes:cvs.board.nodes.map(item => item.id === id ? {...item, note:text} : item)}, {history:false}); }
    } else if (cancelled) { /* keep what was there */ }
    else if (!text) { cvsPersist({...cvs.board, nodes:cvs.board.nodes.filter(item => item.id !== id), links:cvs.board.links.filter(l => l.from !== id && l.to !== id)}); cvs.sel = new Set(); }
    else if (text !== node.note) cvsPersist({...cvs.board, nodes:cvs.board.nodes.map(item => item.id === id ? {...item, note:text} : item)});
    cvsRenderAll(); cvsRenderPanel();
  };
  const onKey = event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); cancelled = true; body.blur(); }
    else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); body.blur(); }
  };
  body.addEventListener('blur', finish);
  body.addEventListener('keydown', onKey);
}

function cvsEditLabel(id) {
  const link = cvs.board.links.find(item => item.id === id);
  const line = link && cvsEdgeLine(link);
  if (!line) return;
  cvs.selEdge = id; cvsPaintSelection();
  // A searchable list of useful words, like a node menu; anything typed works too.
  const words = typeof linkWords !== 'undefined' ? linkWords : [];
  const from = cvsNode(link.from), first = typeof roleLinkLabel === 'function' ? roleLinkLabel(from) : '';
  const ordered = [...new Set([first, ...words].filter(Boolean))];
  const box = document.createElement('div');
  box.className = 'cvs-label-picker';
  box.style.left = line.mx + 'px'; box.style.top = line.my + 'px';
  const bar = cvs.root.querySelector('#cvs-context'); if (bar) bar.hidden = true;
  box.innerHTML = '<input class="cvs-label-input" maxlength="100" placeholder="Search or type a label" aria-label="Connection label" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="cvs-label-list"><ul id="cvs-label-list" role="listbox" aria-label="Suggested labels"></ul>';
  const input = box.querySelector('input'), list = box.querySelector('ul');
  input.value = link.label || '';
  cvs.labelsEl.append(box);
  cvs.editing = 'label';
  let active = 0, done = false, typed = false, navigated = false;
  // What the list shows. Typed words that aren't on the list come first, so Enter keeps what you typed.
  const options = () => {
    const text = typed ? input.value.trim() : '', q = text.toLowerCase();
    if (!q) return ordered;
    const hits = ordered.filter(w => w.includes(q));
    return ordered.includes(q) ? hits : [text, ...hits];
  };
  const isCustom = (i, opts) => typed && i === 0 && !ordered.includes(opts[0]?.toLowerCase());
  // Stay readable at any zoom; sit below the connection, or above it when there isn't room.
  const place = () => {
    const z = cvs.view?.z || 1, stage = cvs.stage.getBoundingClientRect();
    list.style.maxHeight = '';
    box.style.transformOrigin = '50% 0';
    box.style.transform = `translate(-50%, -18px) scale(${1 / z})`;
    let r = box.getBoundingClientRect();
    const below = stage.bottom - r.top - 8, above = r.top - stage.top - 8;
    if (r.height > below && above > below) {
      box.style.transformOrigin = '50% 100%';
      box.style.transform = `translate(-50%, calc(-100% + 18px)) scale(${1 / z})`;
    }
    r = box.getBoundingClientRect();
    const room = r.height > below && above <= below ? below : (box.style.transformOrigin === '50% 100%' ? above : below);
    if (r.height > room) list.style.maxHeight = Math.max(90, (room - (r.height - list.getBoundingClientRect().height)) * z) + 'px';
  };
  const paint = () => {
    const opts = options();
    active = Math.max(0, Math.min(active, opts.length - 1));
    list.innerHTML = opts.map((w, i) => `<li role="option" id="cvs-label-opt-${i}" data-w="${escape(w)}" aria-selected="${i === active}"${isCustom(i, opts) ? ' class="is-typed"' : ''}>${isCustom(i, opts) ? `Use “${escape(w)}”` : escape(w)}</li>`).join('');
    input.setAttribute('aria-activedescendant', opts.length ? `cvs-label-opt-${active}` : '');
    list.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
    place();
  };
  const finish = (commit, value = input.value.trim()) => {
    if (done) return; done = true; cvs.editing = null;
    box.remove();
    if (commit && value !== (link.label || '')) cvsPersist({...cvs.board, links:cvs.board.links.map(item => item.id === id ? {...item, label:value} : item)});
    cvsRenderEdges(); cvsSyncChrome();
  };
  list.addEventListener('pointerdown', event => { const li = event.target.closest('li'); if (!li) return; event.preventDefault(); finish(true, li.dataset.w); });
  input.addEventListener('input', () => { typed = true; navigated = false; active = 0; paint(); });
  input.addEventListener('blur', () => finish(true));
  input.addEventListener('keydown', event => {
    event.stopPropagation();
    const opts = options();
    if (event.key === 'ArrowDown') { event.preventDefault(); navigated = true; active = Math.min(active + 1, opts.length - 1); paint(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); navigated = true; active = Math.max(active - 1, 0); paint(); }
    else if (event.key === 'Enter') {
      event.preventDefault();
      // An emptied box clears the label, as before. Otherwise take the highlighted line.
      if (typed && !input.value.trim() && !navigated) finish(true, '');
      else finish(true, opts[active] ?? input.value.trim());
    }
    else if (event.key === 'Escape') { event.preventDefault(); finish(false); }
  });
  active = Math.max(0, options().indexOf(link.label || first));
  paint();
  input.focus(); input.select();
}

function cvsRemoveSelection() {
  const board = cvs.board;
  if (cvs.selEdge) {
    cvsPersist({...board, links:board.links.filter(link => link.id !== cvs.selEdge)});
    cvs.selEdge = '';
  } else if (cvs.sel.size) {
    const ids = cvs.sel;
    cvsPersist({...board, nodes:board.nodes.filter(node => !ids.has(node.id)), links:board.links.filter(link => !ids.has(link.from) && !ids.has(link.to))});
    cvs.sel = new Set();
  } else return;
  cvsRenderAll();
  cvsRenderPanel();
}

function cvsUndo() {
  const previous = cvs.history.pop();
  if (!previous) return;
  cvs.board = {...previous, view:cvs.view};
  const stored = db.canvases;
  db.canvases = {...stored, [cvs.key]:cvs.board};
  if (!save()) db.canvases = stored;
  cvs.sel = new Set(); cvs.selEdge = '';
  cvsRenderAll(); cvsRenderPanel();
}

function cvsTidy() {
  const ids = cvs.sel.size > 1 ? [...cvs.sel] : visibleCanvasNodes(cvs.board).map(node => node.id);
  if (ids.length < 2) return;
  const boxes = ids.map(id => ({id, ...cvsNodeBox(id)})).sort((a, b) => Math.round(a.y / 120) - Math.round(b.y / 120) || a.x - b.x);
  const left = Math.min(...boxes.map(b => b.x)), top = Math.min(...boxes.map(b => b.y));
  const cols = Math.max(1, Math.round(Math.sqrt(boxes.length * 1.4)));
  const colW = Math.max(...boxes.map(b => b.w)) + 48;
  const rows = [];
  boxes.forEach((box, i) => { (rows[Math.floor(i / cols)] ||= []).push(box); });
  const positions = new Map();
  let y = top;
  for (const row of rows) {
    row.forEach((box, i) => positions.set(box.id, {x:Math.round(left + i * colW), y:Math.round(y)}));
    y += Math.max(...row.map(b => b.h)) + 56;
  }
  cvsPersist({...cvs.board, nodes:cvs.board.nodes.map(node => positions.has(node.id) ? {...node, ...positions.get(node.id)} : node)});
  for (const [id, p] of positions) { const el = cvs.nodeEls.get(id); el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; }
  cvsRenderEdges();
  if (ids.length === visibleCanvasNodes(cvs.board).length) cvsFit();
}

function cvsLink(from, to) {
  if (from === to || cvs.board.links.some(link => link.from === from && link.to === to)) return;
  const link = {id:uid(), from, to, label:typeof roleLinkLabel === 'function' ? roleLinkLabel(cvsNode(from)) : ''};
  cvsPersist({...cvs.board, links:[...cvs.board.links, link]});
  cvsRenderEdges();
  cvs.sel = new Set(); cvs.selEdge = link.id; cvsPaintSelection();
  if (typeof onOrganizeCanvasAction === 'function') onOrganizeCanvasAction('connect');
  requestAnimationFrame(() => cvsEditLabel(link.id));
}

/* ── Pointer handling ───────────────────────────────────────────────────── */

function cvsBind() {
  const {root, stage} = cvs;

  root.addEventListener('wheel', event => {
    if (event.target.closest('.cvs-panel')) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) cvsZoomAt(Math.exp(-event.deltaY * .01), cvsStagePoint(event));
    else { cvs.view = {...cvs.view, x:cvs.view.x - event.deltaX, y:cvs.view.y - event.deltaY}; cvsApplyView(); }
  }, {passive:false});

  root.addEventListener('pointerdown', event => {
    if (event.button > 1 || event.target.closest('.cvs-toolbar, .cvs-zoom, .cvs-panel, .cvs-context, .cvs-empty button, .cvs-label-input, .cvs-traits-toggle')) return;
    if (cvs.editing && !event.target.closest('.is-editing')) document.activeElement?.blur?.();
    root.focus({preventScroll:true});
    const point = cvsWorldPoint(event);
    const handle = event.target.closest('.cvs-handle');
    const nodeEl = event.target.closest('.cvs-node');
    const edgeEl = event.target.closest('.cvs-edge, .cvs-edge-label');
    const panning = event.button === 1 || cvs.tool === 'hand' || cvs.spaceDown;
    if (event.target.closest('.is-editing')) return;
    stage.setPointerCapture?.(event.pointerId);
    const base = {pointer:event.pointerId, startX:event.clientX, startY:event.clientY, moved:false};
    if (panning) {
      cvs.drag = {...base, type:'pan', view:{...cvs.view}};
      root.classList.add('is-panning');
    } else if (handle || (cvs.tool === 'arrow' && nodeEl)) {
      const id = (handle || nodeEl).closest('.cvs-node').dataset.id;
      cvs.drag = {...base, type:'link', from:id};
    } else if (event.target.closest('.cvs-resize')) {
      const id = nodeEl.dataset.id;
      cvs.drag = {...base, type:'resize', id, w:cvsNode(id).w || CVS_CARD_W};
    } else if (nodeEl) {
      const id = nodeEl.dataset.id;
      if (event.shiftKey) { cvs.sel.has(id) ? cvs.sel.delete(id) : cvs.sel.add(id); cvs.selEdge = ''; }
      else if (!cvs.sel.has(id)) { cvs.sel = new Set([id]); cvs.selEdge = ''; }
      cvsPaintSelection();
      const origins = new Map([...cvs.sel].map(sid => [sid, {x:cvsNode(sid).x, y:cvsNode(sid).y}]));
      cvs.drag = {...base, type:'move', origins, at:point, only:!event.shiftKey && cvs.sel.size > 1 ? id : ''};
    } else if (edgeEl) {
      cvs.sel = new Set(); cvs.selEdge = edgeEl.dataset.edge || edgeEl.closest('.cvs-edge')?.dataset.edge || '';
      cvsPaintSelection();
    } else if (cvs.tool === 'text') {
      cvs.tool = 'select';
      cvsSyncChrome();
      cvsAddText({x:point.x - 4, y:point.y - 12});
      event.preventDefault();
    } else {
      if (!event.shiftKey) { cvs.sel = new Set(); cvs.selEdge = ''; cvsPaintSelection(); }
      cvs.drag = {...base, type:'marquee', start:point, startScreen:cvsStagePoint(event), keep:new Set(event.shiftKey ? cvs.sel : [])};
    }
    if (cvs.panelOpen && !event.target.closest('.cvs-panel') && window.innerWidth < 900) { cvs.panelOpen = false; cvsSyncChrome(); }
  });

  root.addEventListener('pointermove', event => {
    const drag = cvs.drag;
    if (drag && drag.pointer === event.pointerId) {
      const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) < 3) return;
      if (!drag.moved) { drag.moved = true; cvsPlaceContext(); }
      if (drag.type === 'pan') { cvs.view = {...drag.view, x:drag.view.x + dx, y:drag.view.y + dy}; cvsApplyView(); }
      else if (drag.type === 'move') {
        const point = cvsWorldPoint(event);
        const moved = new Set();
        for (const [id, origin] of drag.origins) {
          const el = cvs.nodeEls.get(id);
          el.style.left = Math.round(origin.x + (point.x - drag.at.x)) + 'px';
          el.style.top = Math.round(origin.y + (point.y - drag.at.y)) + 'px';
          moved.add(id);
        }
        cvsUpdateEdgesFor(moved);
      } else if (drag.type === 'resize') {
        const w = Math.min(560, Math.max(120, Math.round(drag.w + dx / cvs.view.z)));
        cvs.nodeEls.get(drag.id).style.width = w + 'px';
        drag.next = w;
        cvsUpdateEdgesFor(new Set([drag.id]));
      } else if (drag.type === 'link') {
        const from = cvsNodeBox(drag.from), p = cvsWorldPoint(event);
        const s = cvsClip(from, p);
        const temp = cvs.root.querySelector('#cvs-temp');
        temp.hidden = false;
        temp.setAttribute('d', `M${s.x} ${s.y}L${p.x} ${p.y}`);
        cvs.nodeEls.forEach(el => el.classList.remove('is-target'));
        const over = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.cvs-node');
        if (over && over.dataset.id !== drag.from) over.classList.add('is-target');
      } else if (drag.type === 'marquee') {
        const here = cvsStagePoint(event), a = drag.startScreen;
        const box = cvs.root.querySelector('#cvs-marquee');
        box.hidden = false;
        Object.assign(box.style, {left:Math.min(a.x, here.x) + 'px', top:Math.min(a.y, here.y) + 'px', width:Math.abs(here.x - a.x) + 'px', height:Math.abs(here.y - a.y) + 'px'});
        const p = cvsWorldPoint(event);
        const x1 = Math.min(drag.start.x, p.x), x2 = Math.max(drag.start.x, p.x), y1 = Math.min(drag.start.y, p.y), y2 = Math.max(drag.start.y, p.y);
        const hit = new Set(drag.keep);
        for (const node of visibleCanvasNodes(cvs.board)) {
          const b = cvsNodeBox(node.id);
          if (b.x < x2 && b.x + b.w > x1 && b.y < y2 && b.y + b.h > y1) hit.add(node.id);
        }
        cvs.sel = hit; cvsPaintSelection();
      }
    }
  });

  const finish = event => {
    const drag = cvs.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    cvs.drag = null;
    root.classList.remove('is-panning');
    cvs.root.querySelector('#cvs-marquee').hidden = true;
    const temp = cvs.root.querySelector('#cvs-temp'); temp.hidden = true;
    cvs.nodeEls.forEach(el => el.classList.remove('is-target'));
    if (event.type === 'pointercancel') { cvsRenderAll(); return; }
    if (drag.type === 'move' && drag.moved) {
      const nodes = cvs.board.nodes.map(node => {
        const el = cvs.nodeEls.get(node.id);
        return drag.origins.has(node.id) ? {...node, x:parseInt(el.style.left, 10), y:parseInt(el.style.top, 10)} : node;
      });
      cvsPersist({...cvs.board, nodes});
      cvsRenderEdges();
    } else if (drag.type === 'move' && drag.only) {
      // A plain click on one item of a group selects just that item.
      cvs.sel = new Set([drag.only]); cvsPaintSelection();
    } else if (drag.type === 'resize' && drag.next) {
      cvsPersist({...cvs.board, nodes:cvs.board.nodes.map(node => node.id === drag.id ? {...node, w:drag.next} : node)});
      cvsRenderEdges();
    } else if (drag.type === 'link' && drag.moved) {
      const over = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.cvs-node');
      if (over && over.dataset.id !== drag.from) cvsLink(drag.from, over.dataset.id);
    }
    cvsPlaceContext();
    cvsSyncChrome();
  };
  root.addEventListener('pointerup', finish);
  root.addEventListener('pointercancel', finish);

  root.addEventListener('dblclick', event => {
    if (event.target.closest('.cvs-toolbar, .cvs-zoom, .cvs-panel, .cvs-context')) return;
    const nodeEl = event.target.closest('.cvs-node');
    const edgeEl = event.target.closest('.cvs-edge, .cvs-edge-label');
    if (nodeEl) {
      const node = cvsNode(nodeEl.dataset.id);
      if (node?.refId) openOrganizeReference(node.refId); else cvsEditText(node.id);
    } else if (edgeEl) cvsEditLabel(edgeEl.dataset.edge || edgeEl.closest('.cvs-edge').dataset.edge);
    else { const p = cvsWorldPoint(event); cvsAddText({x:p.x - 4, y:p.y - 12}); }
  });

  // Controls
  root.addEventListener('click', event => {
    const control = event.target.closest('[data-cvs]');
    if (!control) return;
    const action = control.dataset.cvs;
    if (action.startsWith('tool:')) { cvs.tool = action.slice(5); cvs.spaceDown = false; cvsSyncChrome(); }
    else if (action === 'library') { cvs.panelOpen = !cvs.panelOpen; cvsSyncChrome(); if (cvs.panelOpen) { cvsRenderPanel(); if (typeof onOrganizeCanvasAction === 'function') onOrganizeCanvasAction('shelf'); } }
    else if (action.startsWith('role:')) { setNodeRole([...cvs.sel][0], action.slice(5)); }
    else if (action === 'role-step' && typeof stepNodeRole === 'function') { stepNodeRole([...cvs.sel][0], Number(control.dataset.dir) || 1); }
    else if (action === 'take-another') { takeAnother([...cvs.sel][0]); }
    else if (action === 'traits') { cvsToggleTraits(control.dataset.node); }
    else if (action === 'place-part') { addPartToCanvas(control.dataset.part); cvsRenderPanel(); }
    else if (action === 'panel-tab') { cvs.panelTab = control.dataset.tab; cvsRenderPanel(); }
    else if (action === 'place-sample') { if (typeof addSampleToCanvas === 'function') addSampleToCanvas(control.dataset.sampleKey); cvsRenderPanel(); }
    else if (action === 'place') {
      const id = control.dataset.refId;
      if (cvs.board.nodes.some(node => node.refId === id)) { const node = cvs.board.nodes.find(n => n.refId === id); focusCanvasNode(node.id); }
      else { addReferencesToCanvas([id]); cvsRenderPanel(); }
    }
    else if (action === 'agent') cvsSendToAgent();
    else if (action === 'tidy') cvsTidy();
    else if (action === 'undo') cvsUndo();
    else if (action === 'zoom-in') { const r = stage.getBoundingClientRect(); cvsZoomAt(1.25, {x:r.width / 2, y:r.height / 2}); }
    else if (action === 'zoom-out') { const r = stage.getBoundingClientRect(); cvsZoomAt(.8, {x:r.width / 2, y:r.height / 2}); }
    else if (action === 'zoom-reset') { const r = stage.getBoundingClientRect(); cvsZoomAt(1 / cvs.view.z, {x:r.width / 2, y:r.height / 2}); }
    else if (action === 'fit') cvsFit();
    else if (action === 'remove') cvsRemoveSelection();
    else if (action === 'open') { const node = cvsNode([...cvs.sel][0]); if (node?.refId) openOrganizeReference(node.refId); }
    else if (action === 'edit-text') cvsEditText([...cvs.sel][0]);
    else if (action === 'label') cvsEditLabel(cvs.selEdge);
    else if (action === 'reverse') cvsPersist({...cvs.board, links:cvs.board.links.map(link => link.id === cvs.selEdge ? {...link, from:link.to, to:link.from} : link)}), cvsRenderEdges();
  });

  root.querySelector('#cvs-search').addEventListener('input', cvsRenderPanel);

  // Drag references in from the panel.
  root.addEventListener('dragstart', event => {
    const item = event.target.closest('[data-cvs=place][draggable=true],[data-cvs=place-sample][draggable=true],[data-cvs=place-part]');
    if (!item) return;
    event.stopPropagation();
    if (item.dataset.part) { event.dataTransfer.setData('text/plain', item.dataset.part); event.dataTransfer.effectAllowed = 'copy'; cvs.draggingPart = item.dataset.part; return; }
    event.dataTransfer.setData('text/plain', item.dataset.refId || item.dataset.sampleKey);
    event.dataTransfer.effectAllowed = 'copy';
    if (item.dataset.sampleKey) cvs.draggingSample = item.dataset.sampleKey; else cvs.draggingRef = item.dataset.refId;
  });
  stage.addEventListener('dragover', event => { if (cvs.draggingRef || cvs.draggingSample || cvs.draggingPart) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
  stage.addEventListener('drop', event => {
    if (cvs.draggingPart) {
      event.preventDefault();
      const point = cvsWorldPoint(event), part = cvs.draggingPart; cvs.draggingPart = '';
      addPartToCanvas(part, {x:point.x - 120, y:point.y - 40});
      cvsRenderPanel();
      return;
    }
    if (cvs.draggingSample) {
      event.preventDefault();
      const point = cvsWorldPoint(event), key = cvs.draggingSample; cvs.draggingSample = '';
      addSampleToCanvas(key, {x:point.x - 110, y:point.y - 40});
      cvsRenderPanel();
      return;
    }
    if (!cvs.draggingRef) return;
    event.preventDefault();
    const point = cvsWorldPoint(event);
    const id = cvs.draggingRef; cvs.draggingRef = '';
    addReferencesToCanvas([id], {x:point.x - CVS_CARD_W / 2, y:point.y - 40});
    cvsRenderPanel();
  });
  root.addEventListener('dragend', () => { cvs.draggingRef = ''; cvs.draggingSample = ''; cvs.draggingPart = ''; });

  // Arrows follow images as they load and change a card's height.
  root.addEventListener('load', () => cvsRenderEdges(), true);
}

document.addEventListener('keydown', event => {
  if (!cvs?.root?.isConnected || $('dialog').open) return;
  const typing = event.target.closest?.('input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]');
  if (typing) return;
  if (!cvs.root.contains(document.activeElement) && document.activeElement !== document.body) return;
  const mod = event.metaKey || event.ctrlKey;
  if (event.code === 'Space' && document.activeElement?.tagName === 'BUTTON') return;
  if (event.code === 'Space' && !event.repeat) { cvs.spaceDown = true; cvsSyncChrome(); event.preventDefault(); return; }
  if (event.key === 'Escape') {
    if (cvs.tool !== 'select') cvs.tool = 'select';
    else if (cvs.sel.size || cvs.selEdge) { cvs.sel = new Set(); cvs.selEdge = ''; }
    else if (cvs.panelOpen) cvs.panelOpen = false;
    cvsPaintSelection(); cvsSyncChrome(); return;
  }
  if ((event.key === 'Delete' || event.key === 'Backspace') && (cvs.sel.size || cvs.selEdge)) { event.preventDefault(); cvsRemoveSelection(); return; }
  if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); cvsUndo(); return; }
  if (mod && event.key.toLowerCase() === 'a') { event.preventDefault(); cvs.sel = new Set(visibleCanvasNodes(cvs.board).map(n => n.id)); cvs.selEdge = ''; cvsPaintSelection(); return; }
  if (mod) return;
  const tools = {v:'select', h:'hand', a:'arrow', t:'text'};
  const key = event.key.toLowerCase();
  if (tools[key]) { cvs.tool = tools[key]; cvsSyncChrome(); }
  else if (key === 'r') { cvs.panelOpen = !cvs.panelOpen; cvsSyncChrome(); if (cvs.panelOpen) cvsRenderPanel(); }
  else if (key === '1') cvsFit();
  else if (key === '+' || key === '=') { const r = cvs.stage.getBoundingClientRect(); cvsZoomAt(1.25, {x:r.width / 2, y:r.height / 2}); }
  else if (key === '-') { const r = cvs.stage.getBoundingClientRect(); cvsZoomAt(.8, {x:r.width / 2, y:r.height / 2}); }
  else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !event.altKey && cvs.sel.size === 1 && typeof stepNodeRole === 'function' && (() => { const n = cvsNode([...cvs.sel][0]); return n?.refId && !n.sample; })()) {
    // One reference card selected: left and right switch what you take from it. Option/Alt + arrows still nudge.
    event.preventDefault();
    stepNodeRole([...cvs.sel][0], event.key === 'ArrowLeft' ? -1 : 1);
  }
  else if (event.key.startsWith('Arrow') && cvs.sel.size) {
    event.preventDefault();
    const [dx, dy] = {ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1]}[event.key];
    const step = event.shiftKey ? 24 : 4;
    cvsPersist({...cvs.board, nodes:cvs.board.nodes.map(node => cvs.sel.has(node.id) ? {...node, x:node.x + dx * step, y:node.y + dy * step} : node)});
    for (const id of cvs.sel) { const n = cvsNode(id), el = cvs.nodeEls.get(id); el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; }
    cvsRenderEdges(); cvsPlaceContext();
  }
});
document.addEventListener('keyup', event => {
  if (event.code === 'Space' && cvs?.spaceDown) { cvs.spaceDown = false; cvsSyncChrome(); }
});
