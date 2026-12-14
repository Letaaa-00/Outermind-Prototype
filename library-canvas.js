'use strict';

const canvasCardWidth = 174;
const canvasCardHeight = 108;
let canvasSelected = '';
let canvasConnecting = false;
let canvasFrom = '';
let canvasDrag = null;
let canvasIgnoreClickUntil = 0;
let canvasShelfOpen = false;
let canvasPoint = null;
let canvasMenuOpen = false;
let canvasDraft = '';
let canvasFeedback = '';
let canvasDragReference = '';
let canvasExpanded = false;
let canvasSavedLinksOpen = false;
let canvasLogicId = '';
let previewLogicId = '';
let previewLens = 'By part';

function closeCanvasTools() {
  canvasShelfOpen = false;
  canvasMenuOpen = false;
  canvasPoint = null;
  canvasDraft = '';
  canvasFeedback = '';
  canvasExpanded = false;
  canvasSavedLinksOpen = false;
  canvasLogicId = '';
  previewLogicId = '';
  previewLens = 'By part';
}

const canvasScope = () => activeModule || 'library';
const logicLinkPrefix = () => canvasScope() + ':logic:';
const canvasKey = () => canvasLogicId ? logicLinkPrefix() + canvasLogicId : canvasScope();
const currentCanvas = () => db.canvases?.[canvasKey()] || {nodes:[], links:[]};
const canvasButton = (label, action, id = '', attrs = '') =>
  `<button type="button" data-canvas="${action}"${id ? ` id="${id}"` : ''} ${attrs}>${label}</button>`;

function resetCanvasInteraction() {
  canvasSelected = '';
  canvasFrom = '';
  canvasConnecting = false;
}

function canvasNodeTitle(node) {
  return node.refId ? db.refs.find(ref => ref.id === node.refId)?.title : (node.note || 'Note').slice(0,65);
}

function visibleCanvasNodes(board) {
  const references = new Set(db.refs.map(ref => ref.id));
  return board.nodes.filter(node => !node.refId || references.has(node.refId));
}

function canvasLinkGeometry(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const offset = Math.min(.43,(canvasCardWidth / 2) / Math.abs(dx),(canvasCardHeight / 2) / Math.abs(dy));
  return {
    x:from.x + canvasCardWidth / 2 + dx * offset,
    y:from.y + canvasCardHeight / 2 + dy * offset,
    length:Math.max(1, Math.hypot(dx,dy) * (1 - offset * 2)),
    angle:Math.atan2(dy,dx),
    mx:(from.x + to.x + canvasCardWidth) / 2,
    my:(from.y + to.y + canvasCardHeight) / 2
  };
}

function canvasLinkStyle(line) {
  return `--edge-x:${line.x}px;--edge-y:${line.y}px;--edge-width:${line.length}px;--edge-angle:${line.angle}rad;`;
}

function renderCanvasLink(link, nodes) {
  const from = nodes.get(link.from), to = nodes.get(link.to);
  if (!from || !to) return '';
  const geometry = canvasLinkGeometry(from,to);
  const description = `Edit connection from ${canvasNodeTitle(from)} to ${canvasNodeTitle(to)}`;
  return `<div class="board-connection" data-edge-id="${escape(link.id)}">
    <button class="board-arrow" type="button" data-canvas="edge" aria-label="${escape(description)}" style="${canvasLinkStyle(geometry)}"></button>
    ${link.label ? `<span class="board-edge-label" style="left:${geometry.mx}px;top:${geometry.my}px">${escape(link.label)}</span>` : ''}
  </div>`;
}

function renderCanvasCard(node) {
  const ref = db.refs.find(item => item.id === node.refId);
  const isNote = !node.refId;
  const preview = ref ? `<span class="board-card-preview" aria-hidden="true">${organizeArt(ref)}</span>` : '';
  return `<article class="board-node ${isNote ? (node.plain ? 'board-text' : 'board-note') : 'board-reference'}" data-node-id="${escape(node.id)}" style="left:${node.x}px;top:${node.y}px">
    <button type="button" class="board-card" data-canvas="card" aria-pressed="${node.id === (canvasFrom || canvasSelected)}">${isNote ?
      `<small>${node.plain ? 'Text' : 'Note'}</small><span>${escape(node.note)}</span>` :
      `<small>${escape(workspaceModules[ref.moduleId]?.[0] || ref.kind || 'Reference')}</small><span class="board-card-content">${preview}<span class="board-card-caption"><strong>${escape(ref.title)}</strong><span>${escape(ref.kind || 'Reference')}</span></span></span>`}</button>
  </article>`;
}

function canvasShelf() {
  const onBoard = new Set(currentCanvas().nodes.map(node => node.refId));
  const folders = new Map(starterModuleIds.map(id => [id,[]]));
  for (const ref of db.refs) {
    const folder = ref.moduleId || moduleForReference(ref);
    if (!folders.has(folder)) folders.set(folder,[]);
    folders.get(folder).push(ref);
  }
  return `<aside id="board-library" class="board-library" aria-label="Canvas library" ${canvasShelfOpen ? '' : 'hidden'}>
    <header><div><h2>Library</h2><small>Drag a reference onto the board.</small></div>${canvasButton('×','close-library','','aria-label="Close library"')}</header>
    <div class="board-shelf-groups">${[...folders].map(([folder,refs]) => `<details open class="board-shelf-group"><summary>${escape(workspaceModules[folder]?.[0] || 'Other references')} <small>${refs.length}</small></summary>
    <div>${refs.map(ref => {
      const placed = onBoard.has(ref.id);
      return `<div class="board-shelf-row" data-search="${escape([ref.title,ref.source,ref.kind,workspaceModules[folder]?.[0]].join(' ').toLowerCase())}">
      <button type="button" data-canvas="place-ref" data-ref-id="${escape(ref.id)}" draggable="${!placed}" ${placed ? 'disabled' : ''} title="${escape(ref.title)}">
        <span class="board-shelf-thumb">${organizeArt(ref)}</span><span><strong>${escape(ref.title)}</strong><small>${placed ? 'On canvas' : escape(ref.kind || 'Reference')}</small></span></button>
      <button type="button" data-canvas="mention" data-ref-id="${escape(ref.id)}" aria-label="Mention ${escape(ref.title)}" title="Mention in prompt">@</button></div>`;
    }).join('') || '<small class="board-shelf-empty">No references yet</small>'}</div></details>`).join('')}</div>
    <p id="board-shelf-no-results" class="muted" hidden>No matching references.</p></aside>`;
}

function canvasMenu() {
  const point = canvasPoint || {x:30,y:30};
  return `<div id="board-insert-menu" class="board-insert-menu" style="left:${point.x}px;top:${point.y}px" ${canvasMenuOpen ? '' : 'hidden'}>
    ${canvasButton('Add from Library','library')}
    ${canvasButton('Add text','note','board-note-add')}
  </div>`;
}

const knowledgeLenses = ['By part','By why','By use','By move'];

function knowledgeGroupTitle(ref, node) {
  if (!ref) return node.refId ? 'Unavailable reference' : 'Text';
  if (previewLens === 'By why') return ref.why || 'No reason tagged';
  if (previewLens === 'By use') return ref.use || 'No use tagged';
  if (previewLens === 'By move') return ref.moves?.join(' · ') || 'No move tagged';
  return referenceParts(ref).map(part => part.kind).filter(Boolean).join(' · ') || 'Reference';
}

function knowledgeBranches(weights) {
  const total = weights.reduce((sum,n) => sum + n,0);
  let offset = 0;
  const paths = weights.map(weight => {
    const x = (offset + weight / 2) * 100 / total;
    offset += weight;
    return `<path d="M50 0 C50 11 ${x} 9 ${x} 22"/>`;
  });
  return `<svg class="knowledge-branches" aria-hidden="true" viewBox="0 0 100 22" preserveAspectRatio="none">${paths.join('')}</svg>`;
}

function knowledgeExample(node, ref) {
  const title = ref?.title || node.note || 'Unavailable reference';
  return `<div class="knowledge-example" title="${escape(title)}">
    ${ref ? organizeArt(ref) : `<span class="knowledge-text">${escape(title)}</span>`}
    ${ref ? `<strong>${escape(ref.title)}</strong>` : ''}
  </div>`;
}

function knowledgeMap(board, id) {
  const refs = new Map(db.refs.map(ref => [ref.id,ref]));
  const nodes = new Map(board.nodes.map(node => [node.id,node]));
  const connected = new Set();
  const sources = new Map();
  for (const edge of board.links) {
    const target = nodes.get(edge.to);
    if (!nodes.has(edge.from) || !target) continue;
    connected.add(edge.from);
    connected.add(edge.to);
    if (!sources.has(edge.from)) sources.set(edge.from,new Map());
    const groups = sources.get(edge.from);
    const label = knowledgeGroupTitle(refs.get(target.refId),target);
    if (!groups.has(label)) groups.set(label,[]);
    groups.get(label).push({edge,target});
  }
  const trees = [...sources].map(([sourceId,groups]) => {
    const source = nodes.get(sourceId);
    const title = refs.get(source.refId)?.title || source.note || 'Unavailable reference';
    const weights = [...groups.values()].map(edges => edges.length);
    const count = weights.reduce((sum,n) => sum+n,0);
    return `<section class="knowledge-tree" style="--leaves:${count}" aria-label="Connections from ${escape(title)}">
      <div class="knowledge-origin" title="${escape(title)}"><strong>${escape(title)}</strong></div>
      ${knowledgeBranches(weights)}
      <div class="knowledge-columns">${[...groups].map(([label,edges]) => `<div class="knowledge-group" style="--leaves:${edges.length}">
        <span class="knowledge-category">${escape(label)}</span>${knowledgeBranches(edges.map(() => 1))}
        <div class="knowledge-columns">${edges.map(({edge,target}) => `<div class="knowledge-path">
          <span class="knowledge-relation">${escape(edge.label || 'Connects to')}</span>
          ${knowledgeExample(target,refs.get(target.refId))}
        </div>`).join('')}</div>
      </div>`).join('')}</div>
    </section>`;
  }).join('');
  const loose = board.nodes.filter(node => !connected.has(node.id));
  return `<section class="knowledge-map" aria-label="${escape(board.title)} relationship map">
    <div class="knowledge-map-controls"><div class="knowledge-lenses" role="group" aria-label="Group linked material">${knowledgeLenses.map(lens => canvasButton(lens,'knowledge-lens','',`value="${lens}" aria-pressed="${lens === previewLens}"`)).join('')}</div>
    <div class="row"><button type="button" data-create-codex="${escape(logicLinkPrefix() + id)}">Create with AI ↗</button>${canvasButton('Edit on canvas','open-logic','',`data-logic-id="${escape(id)}"`)}</div></div>
    <div class="knowledge-map-scroll" tabindex="0" aria-label="Saved connections"><div class="knowledge-forest">${trees}</div></div>
    ${loose.length ? `<details class="knowledge-loose"><summary>Unconnected items (${loose.length})</summary><div>${loose.map(node => knowledgeExample(node,refs.get(node.refId))).join('')}</div></details>` : ''}
  </section>`;
}

function canvasLogicLinks(board) {
  const prefix = logicLinkPrefix();
  const saved = Object.entries(db.canvases || {}).filter(([key,item]) => key.startsWith(prefix) && item.title)
    .sort(([,a],[,b]) => b.savedAt - a.savedAt);
  const draftExists = db.canvases?.[canvasScope()]?.nodes.length;
  const showSaved = !canvasExpanded || canvasSavedLinksOpen;
  return `<section class="logic-links" aria-labelledby="logic-links-title">
    <header><h2 id="logic-links-title">Knowledge Links</h2><div class="row">
      ${canvasExpanded && saved.length ? canvasButton('Saved links (' + saved.length + ')','toggle-saved','board-saved-links',`aria-expanded="${showSaved}" aria-controls="saved-knowledge-links"`) : ''}
      ${canvasLogicId || (previewLogicId && showSaved) ? canvasButton(draftExists ? 'Back to draft' : 'New Knowledge Link','new-logic','board-new-logic') : ''}
      ${canvasButton(board.title ? 'Save &amp; close' : 'Save Knowledge Link','save-logic','board-save-logic',board.title || hasCanvasConnections() ? '' : 'disabled')}
    </div></header>
    ${saved.length ? `<div id="saved-knowledge-links"${showSaved ? '' : ' hidden'}>${showSaved ? `<ul class="logic-links-list" aria-label="Saved Knowledge Links">${saved.map(([key,item]) => {
      const id = key.slice(prefix.length);
      const open = previewLogicId === id;
      const first = item.links[0];
      const source = first && item.nodes.find(node => node.id === first.from);
      const target = first && item.nodes.find(node => node.id === first.to);
      const path = source && target ? [canvasNodeTitle(source), first.label || '→',canvasNodeTitle(target)].join(' ') : '';
      return `<li>${canvasButton(`<span class="knowledge-chevron" aria-hidden="true">›</span><strong>${escape(item.title)}</strong><span class="knowledge-summary">${escape(path)}</span><small>${item.links.length} ${item.links.length === 1 ? 'connection' : 'connections'}</small>`,
        'preview-logic','',`class="knowledge-row" data-logic-id="${escape(id)}" aria-expanded="${open}"`)}
        ${open ? knowledgeMap(item,id) : ''}</li>`;
    }).join('')}</ul>` : ''}</div>` : ''}
    ${canvasLogicId ? `<p class="knowledge-editing">Editing <strong>${escape(board.title)}</strong></p>` : ''}
  </section>`;
}

function libraryCanvas() {
  const board = currentCanvas();
  const visible = visibleCanvasNodes(board);
  const nodes = new Map(visible.map(node => [node.id,node]));
  const selected = nodes.get(canvasSelected);
  const status = canvasConnecting ? canvasFrom ? 'Select the card the arrow points to.' : 'Select the card where the arrow starts.' : canvasFeedback;
  const width = Math.max(360,...visible.map(node => node.x + canvasCardWidth + 26));
  const height = Math.max(435,...visible.map(node => node.y + canvasCardHeight + 26));
  return `<section class="library-board${canvasExpanded ? ' is-expanded' : ''}" aria-label="Reference canvas">
    ${canvasLogicLinks(board)}
    <div class="board-toolbar" id="board-toolbar"><div class="board-tool-modes">
      ${canvasButton('<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 2.5 12 7l-4.2 1.3L6.3 12.5z"/></svg>','select','board-select',`aria-label="Select and move" title="Select and move" aria-pressed="${!canvasConnecting}"`)}
      ${canvasButton('<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5"/></svg>','connect','board-connect',`aria-label="Connect with arrows" title="Connect with arrows" aria-pressed="${canvasConnecting}" ${visible.length < 2 ? 'disabled' : ''}`)}
      ${canvasButton('<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 4.5v-1h9v1M8 3.5v9M6.2 12.5h3.6"/></svg>','note','board-text', 'aria-label="Add plain text" title="Add plain text"')}
    </div><div id="board-composer" class="board-composer">
      <textarea id="board-prompt" rows="1" maxlength="6000" placeholder="Search or describe links with @references" aria-label="Search or describe links with @references">${escape(canvasDraft)}</textarea>
      ${canvasButton('Generate links','generate','board-generate')}
    </div>${canvasButton('<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9"/></svg>','add','board-add',`aria-label="Add content" title="Add content" aria-expanded="${canvasShelfOpen}" aria-controls="board-library"`)}
    ${canvasButton(`<span aria-hidden="true">${canvasExpanded ? '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3v3H3M10 3v3h3M6 13v-3H3M10 13v-3h3"/></svg>' : '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6V3h3M13 6V3h-3M3 10v3h3M13 10v3h-3"/></svg>'}</span><span>${canvasExpanded ? 'Exit full size' : 'Go full size'}</span>`,'expand','board-expand',`aria-pressed="${canvasExpanded}"`)}</div>
    ${selected ? `<div class="row board-selection-tools">${canvasButton(selected.refId ? 'Open reference' : 'Edit text','edit')}${canvasButton('Remove from canvas','remove')}</div>` : ''}
    <div class="board-body">
    <div id="board-viewport" class="board-viewport" tabindex="0" aria-label="Canvas board">
      <div id="board-surface" class="board-surface" style="min-width:${width}px;--board-height:${height}px">
        ${visible.length ? board.links.map(link => renderCanvasLink(link,nodes)).join('') + visible.map(renderCanvasCard).join('') :
          '<div class="board-empty"><h2>Start with a reference or text</h2><p>Click anywhere on the canvas to add something.</p></div>'}
        ${canvasMenu()}
      </div>
    </div>${canvasShelf()}</div><p class="board-status" id="board-status" aria-live="polite">${escape(status)}</p>
  </section>`;
}

function focusCanvasNode(id) {
  const node = [...document.querySelectorAll('.board-node')].find(element => element.dataset.nodeId === id);
  node?.querySelector('button').focus();
  return node;
}

function openCanvasLogicLink(id, previewId = '') {
  const expanded = canvasExpanded;
  closeCanvasTools();
  resetCanvasInteraction();
  canvasExpanded = expanded;
  canvasLogicId = id;
  previewLogicId = previewId;
  render();
  $('board-viewport').focus({preventScroll:true});
}

function saveCanvasLogicLink(board) {
  dialog(`<div class="stack"><h2>Save Knowledge Link</h2>
    <label>Name<input name="title" maxlength="90" required value="${escape(board.title)}" placeholder="e.g. Market discovery and pickup"></label>
    ${dialogButtons('Save Knowledge Link')}</div>`, data => {
    const title = data.get('title').trim();
    if (!title) return false;
    const id = canvasLogicId || uid();
    const previous = db.canvases;
    db.canvases = {...previous,[logicLinkPrefix() + id]:{...board,title,savedAt:Date.now()}};
    if (!canvasLogicId) delete db.canvases[canvasScope()];
    if (!save()) {
      db.canvases = previous;
      return false;
    }
    openCanvasLogicLink('',id);
    onOrganizeCanvasAction('save');
    $('dialog').addEventListener('close',() => $('board-viewport')?.focus({preventScroll:true}),{once:true});
    show('Knowledge Link saved.');
    return true;
  });
}

function toggleCanvasSize() {
  canvasExpanded = !canvasExpanded;
  canvasSavedLinksOpen = false;
  renderCanvasSelection();
  $('board-expand').focus({preventScroll:true});
}

function updateCanvas(board, focus) {
  const previous = db.canvases;
  db.canvases = {...previous, [canvasKey()]:board};
  if (!save()) {
    db.canvases = previous;
    return false;
  }
  const viewport = $('board-viewport');
  const scroll = viewport ? {left:viewport.scrollLeft,top:viewport.scrollTop} : null;
  render();
  if (scroll && $('board-viewport')) $('board-viewport').scrollTo(scroll);
  if (focus) {
    const reveal = () => focusCanvasNode(focus)?.scrollIntoView({block:'nearest',inline:'nearest'});
    if ($('dialog').open) $('dialog').addEventListener('close',reveal,{once:true});
    else reveal();
  }
  return true;
}

function canvasInsertPositions(board, additions) {
  const nodes = [...board.nodes];
  const visible = visibleCanvasNodes(board);
  const columns = Math.max(1,Math.floor((($('board-viewport')?.clientWidth || 760) - 26) / 201));
  let slot = 0;
  for (const addition of additions) {
    for (;;) {
      const x = 26 + (slot % columns) * 201;
      const y = 26 + Math.floor(slot / columns) * 138;
      slot++;
      if (visible.some(node => Math.abs(x - node.x) < canvasCardWidth + 12 && Math.abs(y - node.y) < canvasCardHeight + 12)) continue;
      const node = {...addition, id:uid(), x, y};
      nodes.push(node);
      visible.push(node);
      break;
    }
  }
  return nodes;
}

function addReferencesToCanvas(refIds, position = null) {
  const board = currentCanvas();
  const onBoard = new Set(board.nodes.map(node => node.refId));
  const additions = [...new Set(refIds)].filter(id => !onBoard.has(id) && db.refs.some(ref => ref.id === id)).map(refId => ({refId}));
  if (!additions.length) return true;
  const nodes = position && additions.length === 1 ?
    [...board.nodes,{...additions[0],id:uid(),x:position.x,y:position.y}] : canvasInsertPositions(board,additions);
  canvasMenuOpen = false;
  canvasPoint = null;
  const saved = updateCanvas({...board,nodes},nodes.at(-additions.length).id);
  if (saved) onOrganizeCanvasAction('add');
  return saved;
}

function showCanvasShelf(open = true) {
  canvasShelfOpen = open;
  $('board-library').hidden = !open;
  $('board-add').setAttribute('aria-expanded',String(open));
  if (open) filterCanvasShelf();
}

function chooseCanvasReferences() {
  leaveCanvasConnectMode();
  canvasMenuOpen = false;
  $('board-insert-menu').hidden = true;
  showCanvasShelf();
  onOrganizeCanvasAction('shelf');
}

function canvasPointAt(event, inset = 0) {
  const rect = $('board-surface').getBoundingClientRect();
  return {x:Math.max(8,Math.round(event.clientX - rect.left - inset)),y:Math.max(8,Math.round(event.clientY - rect.top - inset))};
}

function openCanvasMenu(point) {
  canvasPoint = point;
  canvasMenuOpen = true;
  const menu = $('board-insert-menu');
  const viewport = $('board-viewport');
  menu.style.left = Math.max(8,Math.min(point.x, viewport.scrollLeft + viewport.clientWidth - 158)) + 'px';
  menu.style.top = Math.max(8,Math.min(point.y, viewport.scrollTop + viewport.clientHeight - 80)) + 'px';
  menu.hidden = false;
  menu.querySelector('button').focus({preventScroll:true});
}

function sizeCanvasComposer() {
  const input = $('board-prompt');
  input.style.height = 'auto';
  input.style.height = Math.min(120,input.scrollHeight) + 'px';
}

function filterCanvasShelf() {
  const mention = canvasDraft.match(/(?:^|\s)@([^@"\n]*)$/);
  const term = (mention ? mention[1] : canvasDraft).trim().toLowerCase();
  const filters = mention || (!canvasDraft.includes('\n') && !canvasDraft.includes('@"') && term.length < 100);
  let shown = 0;
  for (const group of $('board-library').querySelectorAll('.board-shelf-group')) {
    const rows = [...group.querySelectorAll('.board-shelf-row')];
    for (const row of rows) {
      row.hidden = !!filters && !!term && !row.dataset.search.includes(term);
      shown += Number(!row.hidden);
    }
    group.hidden = !!term && !!filters && rows.every(row => row.hidden);
  }
  $('board-shelf-no-results').hidden = shown !== 0 || !term || !filters;
}

function mentionCanvasReference(id) {
  const ref = db.refs.find(item => item.id === id);
  if (!ref) return;
  const prompt = $('board-prompt');
  const caret = prompt.selectionStart;
  const before = canvasDraft.slice(0,caret).replace(/@[^@"\n]*$/, '');
  const mention = '@"' + ref.title.replaceAll('"','') + '" ';
  canvasDraft = before + mention + canvasDraft.slice(caret);
  prompt.value = canvasDraft;
  sizeCanvasComposer();
  prompt.focus();
  prompt.setSelectionRange(before.length + mention.length,before.length + mention.length);
  filterCanvasShelf();
}

function editCanvasNote(node) {
  leaveCanvasConnectMode();
  const position = canvasPoint;
  canvasPoint = null;
  canvasMenuOpen = false;
  $('board-insert-menu').hidden = true;
  dialog(`<div class="stack"><h2>${node ? 'Edit text' : 'Add text'}</h2>
    <label>Text<textarea name="note" required maxlength="400" placeholder="What does this reference make you think of?">${escape(node?.note)}</textarea></label>
    ${dialogButtons('Save text')}</div>`, data => {
      const note = data.get('note').trim();
      if (!note) return false;
      const board = currentCanvas();
      const nodes = node ? board.nodes.map(item => item.id === node.id ? {...item,note} : item) : position ?
        [...board.nodes,{id:uid(),note,plain:true,...position}] : canvasInsertPositions(board,[{note,plain:true}]);
      const saved = updateCanvas({...board,nodes},node?.id || nodes.at(-1).id);
      if (saved && !node) onOrganizeCanvasAction('note');
      return saved;
    });
}

function editCanvasLink(id) {
  const link = currentCanvas().links.find(edge => edge.id === id);
  if (!link) return;
  dialog(`<div class="stack"><h2>Connection note</h2>
    <label>Label<input name="label" maxlength="100" placeholder="How are these related?" value="${escape(link.label)}"></label>
    <div class="row"><button type="button" data-canvas="remove-edge" value="${escape(id)}">Remove arrow</button></div>
    ${dialogButtons('Save label')}</div>`, data => {
      const board = currentCanvas();
      return updateCanvas({...board,links:board.links.map(edge => edge.id === id ? {...edge,label:data.get('label').trim()} : edge)});
    });
}

function selectCanvasCard(id) {
  if (!canvasConnecting) {
    canvasSelected = canvasSelected === id ? '' : id;
    renderCanvasSelection(id);
    return;
  }
  if (canvasFrom === id) {
    canvasFrom = '';
    renderCanvasSelection(id);
    return;
  }
  if (!canvasFrom) {
    canvasFrom = id;
    renderCanvasSelection(id);
    return;
  }
  const board = currentCanvas();
  const from = canvasFrom;
  if (board.links.some(link => link.from === from && link.to === id)) {
    show('These cards already have this arrow.');
    return;
  }
  canvasFrom = '';
  if (updateCanvas({...board,links:[...board.links,{id:uid(),from,to:id,label:''}]},id)) onOrganizeCanvasAction('connect');
  else canvasFrom = from;
}

function leaveCanvasConnectMode() {
  if (!canvasConnecting) return;
  resetCanvasInteraction();
  renderCanvasSelection();
}

function renderCanvasSelection(focus) {
  const viewport = $('board-viewport');
  const scroll = {left:viewport.scrollLeft,top:viewport.scrollTop};
  render();
  $('board-viewport').scrollTo(scroll);
  if (focus) focusCanvasNode(focus);
}

function removeCanvasItem(nodeId, edgeId) {
  const board = currentCanvas();
  const nodes = board.nodes.filter(node => node.id !== nodeId);
  const links = board.links.filter(edge => edge.id !== edgeId && edge.from !== nodeId && edge.to !== nodeId);
  if (nodes.length === board.nodes.length && links.length === board.links.length) return false;
  if (nodeId === canvasSelected) canvasSelected = '';
  if (nodeId === canvasFrom) canvasFrom = '';
  const saved = updateCanvas({...board,nodes,links});
  if (saved) $('board-viewport').focus({preventScroll:true});
  return saved;
}

document.addEventListener('click',event => {
  const control = event.target.closest('[data-canvas]');
  if (!control) {
    if (event.target.closest('#board-surface') && !canvasConnecting && !event.target.closest('.board-node,.board-connection')) {
      openCanvasMenu(canvasPointAt(event));
      onOrganizeCanvasAction('point');
    }
    return;
  }
  const action = control.dataset.canvas;
  const board = currentCanvas();
  const selected = board.nodes.find(node => node.id === canvasSelected);
  if (action === 'card') {
    if (performance.now() >= canvasIgnoreClickUntil) selectCanvasCard(control.closest('.board-node').dataset.nodeId);
  } else if (action === 'add') {
    if (canvasShelfOpen) showCanvasShelf(false);
    else chooseCanvasReferences();
  } else if (action === 'library') {
    chooseCanvasReferences();
  } else if (action === 'close-library') {
    showCanvasShelf(false);
    $('board-add').focus();
  } else if (action === 'place-ref') {
    addReferencesToCanvas([control.dataset.refId],canvasPoint);
  } else if (action === 'mention') {
    mentionCanvasReference(control.dataset.refId);
  } else if (action === 'generate') {
    generateCanvasLinks();
  } else if (action === 'expand') {
    toggleCanvasSize();
  } else if (action === 'toggle-saved') {
    canvasSavedLinksOpen = !canvasSavedLinksOpen;
    renderCanvasSelection();
    $('board-saved-links').focus({preventScroll:true});
  } else if (action === 'new-logic') {
    openCanvasLogicLink('');
  } else if (action === 'preview-logic') {
    previewLogicId = previewLogicId === control.dataset.logicId ? '' : control.dataset.logicId;
    previewLens = 'By part';
    renderCanvasSelection();
    document.querySelector(`[data-canvas="preview-logic"][data-logic-id="${CSS.escape(control.dataset.logicId)}"]`)?.focus({preventScroll:true});
  } else if (action === 'knowledge-lens') {
    previewLens = control.value;
    renderCanvasSelection();
    document.querySelector('[data-canvas="knowledge-lens"][aria-pressed=true]')?.focus({preventScroll:true});
  } else if (action === 'open-logic') {
    openCanvasLogicLink(control.dataset.logicId);
  } else if (action === 'save-logic') {
    saveCanvasLogicLink(board);
  } else if (action === 'select') {
    resetCanvasInteraction();
    renderCanvasSelection();
    $('board-select').focus();
  } else if (action === 'note') {
    editCanvasNote();
  } else if (action === 'connect') {
    if (canvasConnecting) return;
    canvasConnecting = true;
    canvasMenuOpen = false;
    canvasPoint = null;
    canvasShelfOpen = false;
    canvasFrom = '';
    canvasSelected = '';
    renderCanvasSelection();
    $('board-connect').focus();
  } else if (action === 'edit' && selected) {
    if (selected.refId) openOrganizeReference(selected.refId);
    else editCanvasNote(selected);
  } else if (action === 'remove' && selected) {
    removeCanvasItem(selected.id);
  } else if (action === 'edge') {
    editCanvasLink(control.closest('.board-connection').dataset.edgeId);
  } else if (action === 'remove-edge') {
    if (updateCanvas({...board,links:board.links.filter(link => link.id !== control.value)})) $('dialog').close();
  }
});

function placeCanvasNode(id, x, y) {
  const board = currentCanvas();
  return updateCanvas({...board,nodes:board.nodes.map(node => node.id === id ? {...node,x,y} : node)},id);
}

document.addEventListener('keydown',event => {
  if ($('om-workspace').hidden || !$('board-surface') || $('dialog').open) return;
  if (event.target.id === 'board-prompt' && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    generateCanvasLinks();
    return;
  }
  if (event.key === 'Escape' && canvasMenuOpen) {
    canvasMenuOpen = false;
    $('board-insert-menu').hidden = true;
    $('board-viewport').focus();
    return;
  }
  if (event.key === 'Escape' && canvasConnecting) {
    resetCanvasInteraction();
    renderCanvasSelection();
    $('board-connect').focus();
    return;
  }
  if (event.key === 'Escape' && canvasExpanded) {
    toggleCanvasSize();
    return;
  }
  const card = event.target.closest('.board-card');
  if (['Delete','Backspace'].includes(event.key)) {
    const edgeId = event.target.closest('.board-arrow')?.closest('.board-connection').dataset.edgeId;
    const nodeId = card?.closest('.board-node').dataset.nodeId || (event.target.id === 'board-viewport' ? canvasSelected : '');
    if (nodeId || edgeId) {
      event.preventDefault();
      removeCanvasItem(nodeId,edgeId);
    }
    return;
  }
  const direction = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
  if (!card || !direction || canvasConnecting) return;
  const id = card.closest('.board-node').dataset.nodeId;
  const node = currentCanvas().nodes.find(item => item.id === id);
  if (!node) return;
  event.preventDefault();
  const step = event.shiftKey ? 24 : 8;
  placeCanvasNode(id,Math.max(8,node.x + direction[0]*step),Math.max(8,node.y + direction[1]*step));
});

document.addEventListener('pointerdown',event => {
  const card = event.target.closest('.board-card');
  if (!card || event.button !== 0 || canvasConnecting) return;
  const element = card.closest('.board-node');
  const node = currentCanvas().nodes.find(item => item.id === element.dataset.nodeId);
  if (!node) return;
  card.setPointerCapture(event.pointerId);
  canvasDrag = {card,element,node,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,x:node.x,y:node.y,moved:false};
});

document.addEventListener('pointermove',event => {
  const drag = canvasDrag;
  if (!drag || drag.pointer !== event.pointerId || !drag.element.isConnected) return;
  const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx,dy) < 4) return;
  drag.moved = true;
  drag.x = Math.max(8,Math.round(drag.node.x + dx));
  drag.y = Math.max(8,Math.round(drag.node.y + dy));
  drag.element.style.left = drag.x + 'px';
  drag.element.style.top = drag.y + 'px';
  const board = currentCanvas();
  const nodes = new Map(board.nodes.map(node => [node.id,node === drag.node ? {...node,x:drag.x,y:drag.y} : node]));
  for (const edge of document.querySelectorAll('.board-connection')) {
    const link = board.links.find(item => item.id === edge.dataset.edgeId);
    if (!link || (link.from !== drag.node.id && link.to !== drag.node.id)) continue;
    const line = canvasLinkGeometry(nodes.get(link.from),nodes.get(link.to));
    edge.querySelector('.board-arrow').style.cssText = canvasLinkStyle(line);
    const label = edge.querySelector('.board-edge-label');
    if (label) {
      label.style.left = line.mx + 'px';
      label.style.top = line.my + 'px';
    }
  }
});

function endCanvasDrag(event) {
  const drag = canvasDrag;
  if (!drag || drag.pointer !== event.pointerId) return;
  canvasDrag = null;
  if (!drag.moved || !drag.element.isConnected) return;
  canvasIgnoreClickUntil = performance.now() + 160;
  if (event.type === 'pointercancel' || !placeCanvasNode(drag.node.id,drag.x,drag.y)) renderCanvasSelection(drag.node.id);
}

document.addEventListener('pointerup',endCanvasDrag);
document.addEventListener('pointercancel',endCanvasDrag);

function canvasMentions(text) {
  const lower = text.toLowerCase();
  const quoted = [...text.matchAll(/@"([^"]+)"/g)];
  const matches = [];
  for (const token of quoted) {
    const title = token[1].toLowerCase();
    const ref = db.refs.find(item => item.title.replaceAll('"','').toLowerCase() === title);
    if (ref) matches.push({id:ref.id,start:token.index,end:token.index + token[0].length});
  }
  for (const ref of db.refs) {
    const title = ref.title.toLowerCase();
    if (!title) continue;
    for (let index = lower.indexOf(title); index !== -1; index = lower.indexOf(title,index + title.length)) {
      const end = index + title.length;
      if (quoted.some(token => index < token.index + token[0].length && end > token.index)) continue;
      if ((/\w/.test(title[0]) && /\w/.test(lower[index - 1] || '')) ||
          (/\w/.test(title.at(-1)) && /\w/.test(lower[end] || ''))) continue;
      matches.push({id:ref.id,start:index,end});
    }
  }
  return matches.sort((a,b) => a.start-b.start || b.end-a.end)
    .reduce((result,match) => {
      if (match.start >= (result.at(-1)?.end || 0)) result.push(match);
      return result;
    },[]);
}

function generateCanvasLinks() {
  leaveCanvasConnectMode();
  const prompt = canvasDraft.trim();
  const lines = prompt.split(/\n+/).map(line => ({text:line,refs:canvasMentions(line)}));
  const chains = lines.some(line => new Set(line.refs.map(ref => ref.id)).size > 1) ?
    lines.filter(line => line.refs.length > 1) : [{text:prompt,refs:canvasMentions(prompt)}];
  const ids = [...new Set(chains.flatMap(chain => chain.refs.map(ref => ref.id)))];
  if (ids.length < 2) {
    canvasFeedback = 'Mention at least two saved references. Use @ beside a Library item to add its name.';
    $('board-status').textContent = canvasFeedback;
    showCanvasShelf();
    return;
  }
  const board = currentCanvas();
  const inBoard = new Set(board.nodes.map(node => node.refId));
  const nodes = canvasInsertPositions(board,ids.filter(id => !inBoard.has(id)).map(refId => ({refId})));
  const byRef = new Map(nodes.filter(node => node.refId).map(node => [node.refId,node.id]));
  const links = [...board.links];
  let created = 0;
  for (const {text,refs} of chains) {
    for (let i = 1; i < refs.length; i++) {
      const previous = refs[i-1], next = refs[i];
      const from = byRef.get(previous.id), to = byRef.get(next.id);
      if (from === to || links.some(link => link.from === from && link.to === to)) continue;
      const label = text.slice(previous.end,next.start).replace(/^[\s,.:;，。；：→\-–>]+|[\s,.:;，。；：→\-–>]+$/g,'').slice(0,100);
      links.push({id:uid(),from,to,label});
      created++;
    }
  }
  canvasFeedback = created ? `Generated ${created} ${created === 1 ? 'link' : 'links'} from your text.` : 'Those references are already connected in that order.';
  canvasMenuOpen = false;
  canvasPoint = null;
  if (updateCanvas({...board,nodes,links},byRef.get(ids[0]))) onOrganizeCanvasAction('generate');
}

document.addEventListener('input',event => {
  if (event.target.id !== 'board-prompt') return;
  canvasDraft = event.target.value;
  sizeCanvasComposer();
  if (canvasDraft.trim()) showCanvasShelf();
  else if (canvasShelfOpen) filterCanvasShelf();
});

document.addEventListener('dragstart',event => {
  const item = event.target.closest('[data-canvas=place-ref][draggable=true]');
  if (!item) return;
  canvasDragReference = item.dataset.refId;
  event.dataTransfer.setData('text/plain',canvasDragReference);
  event.dataTransfer.effectAllowed = 'copy';
});
document.addEventListener('dragend',() => { canvasDragReference = ''; });
document.addEventListener('dragover',event => {
  if (!canvasDragReference || !event.target.closest('#board-surface')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
});
document.addEventListener('drop',event => {
  if (!canvasDragReference || !event.target.closest('#board-surface')) return;
  event.preventDefault();
  const ref = canvasDragReference;
  canvasDragReference = '';
  addReferencesToCanvas([ref],canvasPointAt(event,24));
});
