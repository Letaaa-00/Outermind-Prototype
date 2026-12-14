'use strict';
const $ = id => document.getElementById(id);
const kinds = ['Palette', 'Layout', 'Type', 'Motion', 'Texture', 'Pattern', 'Image', 'Interface', 'Flow', 'Research', 'Ideation', 'Note', 'Illustration', 'Code', 'Skill', 'Markdown', 'Writing', 'Photography', 'Print', 'Identity', 'Painting', 'Drawing', 'Brand', 'Typeface', 'Color'];
const workspaceModules = {
    flows: ['Interface Flows', 'Compare onboarding, navigation, and interaction patterns.'],
    references: ['Design References', 'Save screenshots, layouts, and visual inspiration.'],
    research: ['Research & Ideation', 'Keep evidence, observations, and early concepts together.'],
    accessibility: ['Accessibility', 'Collect inclusive patterns, audit notes, and findings.'],
    ai: ['AI & Automation', 'Save prompts, agent workflows, and automations.'],
    skills: ['Skills', 'Organize reusable instructions, techniques, and playbooks.'],
    audio: ['Audio', 'Save voice notes, interviews, and sound references.'],
    motion: ['Motion', 'Collect animations, transitions, and timing references.'],
    brand: ['Brand & Type', 'Organize type, color, identity, and graphic assets.'],
    code: ['Code Snippets', 'Keep reusable components, code samples, and implementation notes.'],
    writing: ['Writing & Content', 'Collect interface copy, content examples, and tone guidelines.'],
    systems: ['Design Systems', 'Save component patterns, tokens, and documentation.']
  };

// Modules the owner added from the sidebar "+": predefined ids or custom ones with a name.
const extraModulesKey = 'outermind-extra-modules-v1';
function extraModules() {
  try { const list = JSON.parse(localStorage.getItem(extraModulesKey)); return Array.isArray(list) ? list : []; }
  catch { return []; }
}
extraModules().forEach(item => {
  if (item?.id && item.name && !Object.hasOwn(workspaceModules, item.id)) workspaceModules[item.id] = [item.name, item.desc || 'Your own collection.'];
});
const extraModuleIds = () => extraModules().map(item => item?.id).filter(id => Object.hasOwn(workspaceModules, id));
const demo = {
  refs: [
    {id:'rug',title:'Rug, gallery 3',source:'Museum visit',kind:'Palette',reason:'Keep the earthy tones and uneven stripes.'},
    {id:'flow',title:'Collection workflow',source:'Eagle · sprint research',kind:'Layout',reason:'Give saving a reference a clear next action.',photo:'collect.jpg'},
    {id:'sign',title:'Market sign',source:'Field notes',kind:'Type',reason:'Handwritten lettering makes the makers feel present.'},
    {id:'interview',title:'Stall owner interview',source:'Research notes',kind:'Note',reason:'Stall owners want pre-orders before the market opens.'},
    {id:'library',title:'Visual library',source:'Eagle · sprint research',kind:'Layout',reason:'Make scanning many saved items easy.',photo:'library.jpg'},
    {id:'warm',title:'Warm paper study',source:'Material notes',kind:'Texture',reason:'A warm paper texture gives the market an informal tone.'}
  ],
  projects:[{id:'market',title:'Craft market app',brief:'Help visitors find stalls, see what’s on today, and pre-order from makers. Give the market a warm, handmade feel.',
    routes:[{name:'Woven grid',rule:'Keep uneven edges. Avoid stock photos.',ids:['rug','flow'],off:[]},{name:'Stall cards',rule:'Keep cards legible on small phones.',ids:['sign','interview'],off:[]}]}],
  recipes:[]
};
let db = {refs: [], projects: [], recipes: []};
try {
  const stored = JSON.parse(localStorage.getItem('outermind-web-v1'));
  if (stored) {
    db = stored;
    const originalSamples = new Map(demo.refs.map(ref => [ref.id, JSON.stringify(ref)]));
    const removed = new Set(db.refs.filter(ref => originalSamples.get(ref.id) === JSON.stringify(ref) &&
      !db.refs.some(item => item.linked?.includes(ref.id))).map(ref => ref.id));
    db.refs = db.refs.filter(ref => !removed.has(ref.id));
    for (const project of db.projects) {
      for (const route of project.routes) {
        route.ids = route.ids.filter(id => !removed.has(id));
        route.off = route.off.filter(id => !removed.has(id));
      }
    }
  }
} catch { db = {refs: [], projects: [], recipes: []}; }
if (!db.starterLibraryVersion) {
  db.refs = db.refs.map(ref => {
    let kind = ref.kind;
    if (ref.capture === 'Mobbin flow') kind = 'Flow';
    else if (ref.fileName && kind === 'Note') kind = localReferenceKind({name:ref.fileName, type:''});
    const record = {...ref, kind};
    return {...record, moduleId:ref.moduleId || moduleForReference(record)};
  });
  const existingIds = new Set(db.refs.map(ref => ref.id));
  db.refs.push(...starterReferences.filter(ref => !existingIds.has(ref.id)));
  db.starterLibraryVersion = 2;
  try { localStorage.setItem('outermind-web-v1', JSON.stringify(db)); } catch {}
} else if (db.starterLibraryVersion === 1) {
  const skill = starterReferences.find(ref => ref.id === 'starter-pre-prototype');
  if (skill && !db.refs.some(ref => ref.id === skill.id)) db.refs.push({...skill});
  db.starterLibraryVersion = 2;
  try { localStorage.setItem('outermind-web-v1', JSON.stringify(db)); } catch {}
}
// Update the built-in demo examples only when their original wording is intact.
const guideSample=db.refs.find(ref=>ref.id==='starter-mcp-guide');
const guideText=starterReferences.find(ref=>ref.id==='starter-mcp-guide')?.text;
if(guideText&&guideSample?.text===guideText.replace('- '+prototypeSaveInstruction+'\n','')) guideSample.text=guideText;
const workflowSample = db.refs.find(ref => ref.id === 'starter-pre-prototype');
if (workflowSample?.text === "# Pre-prototype workflow\n\n1. Ask permission to read the selected Knowledge Link, its references and notes, and this skill.\n2. Read the link relationships. Show what each reference contributes and ask what to borrow.\n3. Assemble a moodboard from the confirmed material. Retain its original titles and credits.\n4. Prototype three connected views: discovery, detail, and task completion. Show how the moodboard informed the interface.\n5. Return the previews in the chat for review.") {
  workflowSample.text = starterReferences.find(ref => ref.id === workflowSample.id)?.text ?? workflowSample.text;
}
const agentSample = db.canvases?.['library:logic:agent-review-example'];
if (agentSample) {
  const sampleCopy = new Map([
    ["任务总览把等待人工审批的运行排在最前，保留运行编号。", "Task overview puts runs awaiting human approval first and keeps the run ID visible."],
    ["在执行轨迹里按时间展示已读取的来源、生成的草稿和待批准的写入。", "Show source reads, draft creation, and the pending write in chronological order."],
    ["审批页列出目标文件和变更范围，批准后回到同一次运行。", "Show the target file and proposed change. Return to the same run after the decision."],
    ["借用逐步确认的交互", "borrows progressive confirmation"],
    ["定位运行", "locates the run"],
    ["解释审批依据", "explains the permission request"],
    ["Agent 运行轨迹与人工审批", "Agent traces and approvals"]
  ]);
  agentSample.title = sampleCopy.get(agentSample.title) || agentSample.title;
  for (const node of agentSample.nodes || []) {
    if (sampleCopy.has(node.note)) node.note = sampleCopy.get(node.note);
  }
  for (const edge of agentSample.links || []) {
    if (sampleCopy.has(edge.label)) edge.label = sampleCopy.get(edge.label);
  }
}
let page = 'Modules', projectId = db.projects[0]?.id, tab = '', routeIndex = 0;
let activeModule = '';
let moduleView = 'Module';
let previewWorkspace = false;
const previewSourceKey = 'outermind-preview-sources';

function previewSources() {
  try { return JSON.parse(sessionStorage.getItem(previewSourceKey)) || ['Mobbin']; }
  catch { return ['Mobbin']; }
}

const workspaceSetupVersions = [8, 7, 6, 5, 4, 3, 2, 1];

function workspaceSetup() {
  if (previewWorkspace) return {
    modules:[...new Set([...starterModuleIds, ...extraModuleIds(), ...db.refs.map(ref => ref.moduleId).filter(id => Object.hasOwn(workspaceModules,id))])],
    sources:previewSources(), agents:['Codex']
  };
  try {
    for (const version of workspaceSetupVersions) {
      const saved = JSON.parse(localStorage.getItem('outermind-onboarding-v' + version));
      if (saved?.completed === false) break;
      if (saved?.completed) {
        const selected = Array.isArray(saved.modules) ? [...new Set(saved.modules)].filter(id => Object.hasOwn(workspaceModules, id)) : [];
        return {
          modules: [...new Set([
            ...(selected.length ? selected : starterModuleIds),
            ...extraModuleIds(),
            ...db.refs.map(ref => ref.moduleId).filter(id => Object.hasOwn(workspaceModules, id))
          ])],
          sources: Array.isArray(saved.sources) ? saved.sources.filter(name => typeof name === 'string') : [],
          agents: Array.isArray(saved.agents) ? saved.agents.filter(name => typeof name === 'string') : []
        };
      }
    }
  } catch {
    // The workspace can open without saved setup preferences.
  }
  return {modules: [], sources: [], agents: []};
}

function addImportSource() {
  const {sources} = workspaceSetup();
  // Pinterest and Notion are connected for real on the Import page (sources.js).
  const available = ['Mobbin', 'Figma', 'GitHub', 'Are.na', 'Behance', 'Linear']
    .filter(name => !sources.some(source => source.toLowerCase() === name.toLowerCase()));
  const options = available.map(name => `<option>${name}</option>`).join('');
  return dialog(`<div class="stack"><h2>Add a source</h2>${available.length ?
    `<p class="muted">Choose a source to add to this workspace demo.</p><label>Source<select name="source">${options}</select></label>${dialogButtons('Add demo source')}` :
    '<p class="muted">All available demo sources have been added.</p><button type="button" data-close>Done</button>'}</div>`, form => {
    const source = form.get('source');
    if (!available.includes(source)) return false;
    try {
      if (previewWorkspace) {
        sessionStorage.setItem(previewSourceKey, JSON.stringify([...sources, source]));
        render();
        show(source + ' added to Import.');
        return true;
      }
      for (const version of workspaceSetupVersions) {
        const key = 'outermind-onboarding-v' + version;
        const saved = JSON.parse(localStorage.getItem(key));
        if (!saved?.completed) continue;
        localStorage.setItem(key, JSON.stringify({...saved, sources:[...sources, source]}));
        render();
        show(source + ' added to Import.');
        return true;
      }
    } catch {
      // Report the save failure without closing the picker.
    }
    show('Could not save the source in this browser.');
    return false;
  });
}

function moduleField(current, automatic = false) {
  const ids = workspaceSetup().modules;
  if (current && Object.hasOwn(workspaceModules, current) && !ids.includes(current)) ids.push(current);
  return ids.length ? '<label>Module<select name="moduleId">' + (automatic ? '<option value="auto">Automatic</option>' : '<option value="">Uncategorized</option>') +
    ids.map(id => '<option value="' + id + '"' + (id === current ? ' selected' : '') + '>' + escape(workspaceModules[id][0]) + '</option>').join('') +
    '</select></label>' : '';
}
let timer;
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
const project = () => db.projects.find(p => p.id === projectId);
const route = () => project()?.routes[routeIndex];
const refsFor = (r = route()) => (r?.ids || []).map(id => db.refs.find(ref => ref.id === id)).filter(Boolean);
function show(text) {
  $('status').textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => $('status').textContent = '', 3300);
}
function save() {
  try { localStorage.setItem('outermind-web-v1',JSON.stringify(db)); return true; }
  catch { show('Browser storage is full or unavailable. This change is only in the current session.'); return false; }
}
function mergePreviewCanvases(older = {}, newer = {}) {
  const mergeById = (first, second) => [...new Map([...first,...second].map(item => [item.id,item])).values()];
  return Object.fromEntries([...new Set([...Object.keys(older),...Object.keys(newer)])].map(key => {
    const previous = older[key], current = newer[key];
    const board = previous && current ? {...previous,...current,
      nodes:mergeById(previous.nodes,current.nodes), links:mergeById(previous.links,current.links)
    } : current || previous;
    return [key,board];
  }));
}

function mergeMaintained(older=[],newer=[]) {
  return [...new Map([...older,...newer].map(project=>[project.id,project])).values()];
}
function archivePreviewImports() {
  const starterIds = new Set(starterReferences.map(ref => ref.id));
  const imports = db.refs.filter(ref => !starterIds.has(ref.id));
  const previous = db;
  const archive = new Map((db.archivedPreviewRefs || []).map(ref => [ref.id, ref]));
  for (const ref of imports) archive.set(ref.id, ref);
  const active = new Map(db.refs.map(ref => [ref.id,ref]));
  db = {...db, refs:starterReferences.map(ref => active.get(ref.id) || organizeStarter(ref)), archivedPreviewRefs:[...archive.values()], canvases:{},
    archivedPreviewCanvases:mergePreviewCanvases(db.archivedPreviewCanvases,db.canvases),
    maintainedProjects:[],archivedMaintain:mergeMaintained(db.archivedMaintain,db.maintainedProjects)};
  if (!save()) db = previous;
}

function restorePreviewImports() {
  const activeIds = new Set(db.refs.map(ref => ref.id));
  const archived = (db.archivedPreviewRefs || []).filter(ref => !activeIds.has(ref.id));
  const previous = db;
  db = {...db, refs:[...archived, ...db.refs], archivedPreviewRefs:[], maintainedProjects:mergeMaintained(db.archivedMaintain,db.maintainedProjects), archivedMaintain:[], canvases:mergePreviewCanvases(db.archivedPreviewCanvases,db.canvases),
    archivedPreviewCanvases:{}};
  if (!save()) {
    db = previous;
    return;
  }
  go('Modules');
  show('Previous session restored.');
}

function button(label, action, value = '', css = '') {
  return '<button type="button" class="'+css+'" data-action="'+action+'" data-value="'+escape(value)+'">'+escape(label)+'</button>';
}
function select(name, current, options) {
  return '<select name="'+name+'">'+options.map(v=>'<option'+(v===current?' selected':'')+'>'+escape(v)+'</option>').join('')+'</select>';
}
// Remember each photo's size, so a tile can reserve its height before the image loads.
// Without it the list shifts as images arrive, and "Back" lands, then jumps.
const photoSizes = new Map();
function probePhoto(src) {
  if (!src || photoSizes.has(src)) return;
  photoSizes.set(src, null);
  const probe = new Image();
  probe.onload = () => { if (probe.naturalWidth) photoSizes.set(src, [probe.naturalWidth, probe.naturalHeight]); };
  probe.src = src;
}
document.addEventListener('load', event => {
  const img = event.target;
  if (img?.tagName === 'IMG' && img.naturalWidth && !photoSizes.get(img.getAttribute('src'))) photoSizes.set(img.getAttribute('src'), [img.naturalWidth, img.naturalHeight]);
}, true);
function art(ref) {
  if (ref.photo) {
    const size = photoSizes.get(ref.photo);
    return '<img alt="" loading="lazy" src="'+escape(ref.photo)+'"'+(size ? ' width="'+size[0]+'" height="'+size[1]+'" style="aspect-ratio:'+size[0]+'/'+size[1]+'"' : '')+'>';
  }
  if (ref.kind === 'Palette') return '<div class="art palette" aria-hidden="true"><i style="background:#53332e"></i><i style="background:#94574b"></i><i style="background:#ce8c62"></i><i style="background:#f0d3aa"></i></div>';
  return '<div class="art '+(ref.kind === 'Type'?'type':'note')+'" aria-hidden="true">'+(ref.kind === 'Type'?'Aa':escape(ref.kind))+'</div>';
}
function cards(refs) {
  return '<div class="grid">'+refs.map(ref=>'<button class="card" type="button" data-action="inspect" data-value="'+escape(ref.id)+'">'+organizeArt(ref)+'<div class="info"><span class="tag">'+escape(ref.kind)+'</span><strong>'+escape(ref.title)+'</strong><small>'+escape(ref.source)+'</small><p>'+escape(ref.reason)+'</p></div></button>').join('')+'</div>';
}
/** Everything you can read about a reference, lower-cased, for search: its words, tags, traits, colours (names and hex), samples, readings, styles and boards. */
function referenceSearchText(ref) {
  const bits = [ref.title, ref.subject, ref.kind, ref.source, ref.sourceContext, ref.year, ref.reason, ref.note, ref.text, ref.credit, ref.capture, ref.fileName, ref.url, workspaceModules[ref.moduleId]?.[0]];
  if (typeof referenceParts === 'function') for (const part of referenceParts(ref)) bits.push(part.kind, part.note);
  if (typeof ensureTraits === 'function' && typeof liveTraits === 'function') {
    ensureTraits(ref);
    for (const row of traitRows) for (const t of liveTraits(ref, row)) bits.push(t.w, t.c, row === 'Colour' ? 'colour color' : row, ...Object.values(t.area || {}).flat());
  }
  for (const r of ref.readings || []) bits.push(r.audience, r.text);
  for (const style of db.styles || []) if (style.refs?.includes(ref.id)) bits.push(style.name);
  for (const p of db.omProjects || []) if ((db.canvases?.[p.boardKey]?.nodes || []).some(n => n.refId === ref.id)) bits.push(p.title);
  return bits.filter(Boolean).join(' ').toLowerCase();
}
function library(query) {
  const terms = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const scope = db.refs.filter(ref => !activeModule || ref.moduleId === activeModule);
  const refs = scope.filter(ref => (text => terms.every(term => text.includes(term)))(referenceSearchText(ref)));
  const title = query ? 'Search results' : workspaceModules[activeModule]?.[0] || 'All';
  const modes = !query && activeModule && refs.length ? '<button type="button" class="header-add" data-agent="collection">Send to agent<svg class="send-arrow" width="11" height="8" viewBox="0 0 11 8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4h8.5M6.8 1.3 9.5 4 6.8 6.7"/></svg></button>' : '';
  const heading = `<div class="heading library-heading"><div><h1 id="library-title">${escape(title)}</h1>
    <p class="muted">${refs.length} saved ${refs.length === 1 ? 'reference' : 'references'}</p></div>${modes}</div>`;
  if (page === 'Modules' && moduleView === 'Canvas' && !query) {
    const open = canvasBoardKey && db.canvases?.[canvasBoardKey];
    return (open ? '' : '<div class="heading library-heading"><div><h1 id="library-title">Boards</h1></div><button type="button" class="header-add" data-cvsnav="new">+ New board</button></div>') + libraryCanvas();
  }
  if (!activeModule || activeModule === 'references') return organizeLibrary(refs,heading,query,activeModule === 'references');
  if (!refs.length) return heading + (query ? '<p class="library-empty-note muted">No matching references.</p>' : moduleEmptyState(activeModule));
  if (activeModule !== 'research' || query) return organizeLibrary(refs,heading,query,true);
  const groups = [['Research',refs.filter(ref => ref.kind !== 'Ideation')],['Ideation',refs.filter(ref => ref.kind === 'Ideation')]];
  return heading + groups.filter(([,items]) => items.length).map(([name,items]) =>
    `<section class="group"><h2>${name}<small>${items.length}</small></h2>${cards(items)}</section>`).join('');
}
function brief(p = project(), r = route()) {
  const selected = refsFor(r).filter(ref=>!r.off.includes(ref.id));
  return ['# '+p.title,'## Brief\n'+p.brief,'## Direction\n'+r.name,'## Rules and audience\n'+r.rule,
    '## References and credits\n'+selected.map(ref=>'- **'+ref.kind+': '+ref.title+'** — '+ref.reason+(ref.source?' (Source: '+ref.source+')':'')).join('\n')].join('\n\n')+'\n';
}
function projects() {
  const p = project();
  if (!p || !tab) return '<div class="heading"><h1>Boards</h1>'+button('＋ New board','new','','primary')+'</div><div class="projectgrid">'+db.projects.map(item=>'<button data-action="project" data-value="'+escape(item.id)+'"><h2>'+escape(item.title)+'</h2><p class="muted">'+escape(item.brief||'Open board canvas')+'</p></button>').join('')+'</div>';
  if (tab === 'Home') return organizeProjectHome(p);
  const r = route();
  const collected = db.refs.filter(ref => ref.projectId === p.id);
  const collectedSection = collected.length ? '<section class="group"><h2>Collected references</h2>' + cards(collected) + '</section>' : '';
  const top = '<div class="heading"><div>'+organizeButton('← Project home','project',p.id)+'<h1>'+escape(p.title)+'</h1></div>'+button('Credits','credits')+'</div>'
    + '<div class="panel stack"><label>Project brief<textarea data-field="brief" placeholder="What are you building?">'+escape(p.brief)+'</textarea></label></div>'
    +'<div class="row tabs">'+['Route','Map','Gates'].map(v=>button(v,'tab',v,'pill '+(v===tab?'active':''))).join('')+'</div>';
  if (tab === 'Route') return top+'<section class="panel canvas"><h2>Project route</h2><div class="timeline">'+['Brief','Research','Direction','Build','Crit'].map(stage=>'<span>'+stage+'</span>').join('')+'</div><div class="projectgrid">'+p.routes.map((item,i)=>'<button class="branch '+(i===routeIndex?'active':'')+'" data-action="route" data-value="'+i+'" aria-pressed="'+(i===routeIndex)+'"><strong>'+escape(item.name)+'</strong><small>'+item.ids.length+' references</small></button>').join('')+'</div><div class="row right">'+button('Open selected direction →','tab','Map','primary')+'</div></section>'+collectedSection;
  if (tab === 'Map') return top+'<section class="panel canvas"><div class="map"><div class="panel goal"><h2>Direction</h2><strong>'+escape(r.name)+'</strong></div><div class="panel stack"><h2>Methods branch</h2><label>Name<input data-field="name" value="'+escape(r.name)+'"></label><label>Rules and audience<textarea data-field="rule">'+escape(r.rule)+'</textarea></label></div><div class="panel stack"><h2>References</h2>'+db.refs.map(ref=>'<label class="check"><input type="checkbox" data-attach="'+escape(ref.id)+'"'+(r.ids.includes(ref.id)?' checked':'')+'>'+escape(ref.title)+'</label>').join('')+'</div></div><div class="row right">'+button('Turn branch into prompt →','tab','Gates','primary')+'</div></section>';
  const refs = refsFor();
  return top+'<section class="split"><div class="panel"><h2>Prompt blocks</h2>'+(refs.length?refs.map((ref,i)=>'<div class="block panel"><label><input type="checkbox" data-enable="'+escape(ref.id)+'"'+(!r.off.includes(ref.id)?' checked':'')+'><span><strong>'+escape(ref.title)+'</strong><br><small>'+escape(ref.kind+' · '+ref.source)+'</small></span></label><button data-action="move" data-value="'+i+':-1" aria-label="Move '+escape(ref.title)+' up" '+(i===0?'disabled':'')+'>↑</button><button data-action="move" data-value="'+i+':1" aria-label="Move '+escape(ref.title)+' down" '+(i===refs.length-1?'disabled':'')+'>↓</button></div>').join(''):'<p class="muted">Choose references in Map to add prompt blocks.</p>')+'</div><div class="panel"><h2>Agent handoff</h2><pre id="preview">'+escape(brief())+'</pre><div class="row">'+button('Save as recipe','recipe')+button('Export Markdown','export')+button('Copy for agent','copy','','primary')+'</div></div></section>';
}
function renderModuleFolders(selected) {
  const counts = new Map(selected.map(id => [id, db.refs.filter(ref => ref.moduleId === id).length]));
  // Empty collections sit at the bottom, in their usual order.
  const ordered = [...selected.filter(id => counts.get(id)), ...selected.filter(id => !counts.get(id))];
  const rows = ordered.map(id => {
    const count = counts.get(id);
    return `<button data-action="module" data-value="${id}" title="${escape(workspaceModules[id][0])}" ${activeModule === id && page === 'Modules' ? 'aria-current="page"' : ''}>
      <span class="workspace-module-icon" aria-hidden="true"></span><span class="sidebar-label">${escape(workspaceModules[id][0])}</span><small>${count}</small></button>`;
  });
  return rows.join('');
}

function renderRecentReferences() {
  const recent = db.refs.filter(ref => !ref.starter).slice(0, 5);
  return recent.length ? recent.map(ref => `<button data-action="inspect" data-value="${escape(ref.id)}" title="${escape(ref.title)}">
    <span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /> <path d="M14 2v5a1 1 0 0 0 1 1h5" /> <path d="M10 9H8" /> <path d="M16 13H8" /> <path d="M16 17H8" /></svg></span><span class="sidebar-label">${escape(ref.title)}</span></button>`).join('') :
    '<p class="sidebar-empty">No recent references</p>';
}

// Maintain is saved but hidden for now. Flip this to bring the sidebar item and its links back.
const MAINTAIN_VISIBLE = false;

function render() {
  db.refs.forEach(ref => probePhoto(ref.photo));
  const query = $('search').value.trim();
  const setup = workspaceSetup();
  $('restore-preview-imports').hidden = !db.archivedMaintain?.length && !db.archivedPreviewRefs?.length &&
    !Object.values(db.archivedPreviewCanvases || {}).some(board => board.nodes.length);
  const moduleFolders = renderModuleFolders(setup.modules);
  $('nav').innerHTML = `<div class="workspace-nav-group">
    <button type="button" id="sidebar-import" data-import-shortcut="sources" ${page === 'Collect' ? 'aria-current="page"' : ''}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v12" /> <path d="m8 11 4 4 4-4" /> <path d="M8 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4" /></svg></span>Import</button>
    <button type="button" data-action="nav" data-value="Projects" ${page === 'Projects' && !organizeReferenceId ? 'aria-current="page"' : ''}><span aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" /> <circle cx="8.5" cy="9.5" r="1.5" /> <circle cx="15.5" cy="14.5" r="1.5" /> <path d="M9.6 10.6l4.8 2.8" /></svg></span>Boards</button>
    ${typeof samplesView === 'function' ? `<button type="button" data-action="nav" data-value="Samples" title="Parts you marked on your references" ${page === 'Samples' && !organizeReferenceId ? 'aria-current="page"' : ''}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 0 1 1-1h3" /> <path d="M16 4h3a1 1 0 0 1 1 1v3" /> <path d="M20 16v3a1 1 0 0 1-1 1h-3" /> <path d="M8 20H5a1 1 0 0 1-1-1v-3" /> <rect x="9" y="9" width="6" height="6" rx="1" /></svg></span>Samples</button>` : ''}
    ${typeof stylesView === 'function' ? `<button type="button" data-action="nav" data-value="Styles" title="What your work should look like, built from your references" ${page === 'Styles' && !organizeReferenceId ? 'aria-current="page"' : ''}><span aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="8" cy="9" r="4" /> <circle cx="16" cy="9" r="4" /> <circle cx="12" cy="15" r="4" /></svg></span>Styles</button>` : ''}
    
    ${MAINTAIN_VISIBLE ? `<button type="button" data-action="nav" data-value="Maintain" ${page === 'Maintain' ? 'aria-current="page"' : ''}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 5H3" /> <path d="M12 19H3" /> <path d="M14 3v4" /> <path d="M16 17v4" /> <path d="M21 12h-9" /> <path d="M21 19h-5" /> <path d="M21 5h-7" /> <path d="M8 10v4" /> <path d="M8 12H3" /></svg></span>Maintain</button>` : ''}
    <button type="button" data-action="nav" data-value="Community" ${page === 'Community' ? 'aria-current="page"' : ''}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /> <path d="M16 3.128a4 4 0 0 1 0 7.744" /> <path d="M22 21v-2a4 4 0 0 0-3-3.87" /> <circle cx="9" cy="7" r="4" /></svg></span>Community</button>
    </div>
    <div id="workspace-modules" class="workspace-nav-group sidebar-section"><p class="module-heading"><span>Collections</span><button type="button" class="module-add" data-action="add-module" aria-label="Add collection" title="Add collection"><svg width="9" height="9" viewBox="0 0 9 9" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" aria-hidden="true"><path d="M4.5 .5v8M.5 4.5h8"/></svg></button></p><div class="workspace-folder-tree"><button data-action="nav" data-value="Modules" title="Everything you saved" ${page === 'Modules' && !activeModule && moduleView !== 'Canvas' ? 'aria-current="page"' : ''}><span class="workspace-module-icon" aria-hidden="true"></span><span class="sidebar-label">All</span><small>${db.refs.length}</small></button>${moduleFolders}</div></div>
    ${db.refs.some(ref => !ref.starter) ? `<div class="workspace-nav-group sidebar-section"><p>Recent</p>${renderRecentReferences()}</div>` : ''}`;
  // No top-bar label: it repeated the page title (and called Import "Collect"). The sidebar shows location.
  let content;
  const openedReference = !query && db.refs.find(ref => ref.id === organizeReferenceId);
  if (openedReference) content = organizeDetail(openedReference);
  else if (query || page==='Modules') content = library(query);
  else if (page==='Collect') content = collectView();
  else if (page==='Maintain') content = maintain.view();
  else if (page==='Community') content = communityView();
  else if (page==='Styles' && typeof stylesView === 'function') content = stylesView();
  else if (page==='Projects') content = typeof projectsView === 'function' ? projectsView() : projects();
  else if (page==='Samples' && typeof samplesView === 'function') content = samplesView();
  else if (page==='Recipes') content = '<div class="heading"><h1>Recipes</h1></div><div class="stack">'+(db.recipes.map((item,i)=>'<article class="panel"><h2>'+escape(item.title)+'</h2><pre>'+escape(item.text)+'</pre>'+button('Copy recipe','copyrecipe',i)+'</article>').join('')||'<p class="panel muted">Save a prompt as a recipe from Gates.</p>')+'</div>';
  else content = '<div class="heading"><h1>Connections</h1></div><section class="panel stack"><h2>Connected tools</h2>' + connectedTools(setup) + '</section>';
  $('main').innerHTML = content;
  const fullSize = !!$('main').querySelector('.library-board.is-expanded');
  $('om-workspace').classList.toggle('canvas-full-size',fullSize);
  $('om-workspace').querySelector('.workspace-sidebar').inert = fullSize;
  $('search').closest('header,aside')?.setAttribute?.('data-search-host','');
  const heading = $('main').querySelector('.library-heading');
  if (heading) heading.inert = fullSize;
  if ($('board-prompt')) {
    sizeCanvasComposer();
    if (canvasShelfOpen) filterCanvasShelf();
  }
  fitOrganizeGraph();
  renderImportTutorial();
  if (page === 'Collect' && !query) updateCollectCount();
  // Lets later scripts (sources, details) react after each render.
  window.dispatchEvent(new Event('outermind:rendered'));
}
function dialog(html, submit) {
  const form = $('form');
  form.innerHTML = html;
  form.onsubmit = async event => { event.preventDefault(); if (await submit?.(new FormData(form))) $('dialog').close(); };
  form.querySelector('[data-close]').onclick = () => $('dialog').close();
  $('dialog').showModal();
}
const dialogButtons = label => '<div class="row right"><button type="button" data-close>Cancel</button><button class="primary">'+label+'</button></div>';
function edit(ref = {}) {
  $('form').onchange = event => {
    const field = event.target;
    if (field.name === 'kind') { const text = $('form').querySelector('.form-text'); if (text) text.hidden = field.value !== 'Writing' && !text.querySelector('textarea').value; }
    if (field.name === 'image') { const name = $('form').querySelector('.file-name'); if (name) name.textContent = field.files[0]?.name || 'No image'; }
  };
  const recordDetails = ref.capture && ref.capture !== 'Saved reference' ? '<div class="record-details"><p><strong>' + escape(ref.capture) + '</strong>' +
    (ref.projectId ? ' · ' + escape(db.projects.find(item => item.id === ref.projectId)?.title || 'Project') : '') +
    '</p>' + (ref.credit ? '<small>Credit · ' + escape(ref.credit) + '</small>' : '') +
    (collectSourceLink(referenceWebUrl(ref))) +
    (ref.parts?.length ? '<p>Parts · ' + escape(referenceParts(ref).map(part => part.kind).join(', ')) + '</p>' : '') +
    (ref.text ? '<pre>' + escape(ref.text) + '</pre>' : '') +
    (ref.linked?.length ? '<p>Linked references · ' + escape(ref.linked.map(id => db.refs.find(item => item.id === id)?.title).filter(Boolean).join(', ')) + '</p>' : '') +
    (ref.fileName ? button('Download ' + ref.fileName, 'collect-download', ref.id) : '') + '</div>' : '';
  const isWriting = (ref.kind === 'Writing') || !!ref.text;
  dialog('<div class="stack"><h2>'+ (ref.id?'Edit reference':'Add a reference')+'</h2>'+
    '<label>Name<input name="title" required maxlength="120" value="'+escape(ref.title)+'"></label>'+
    '<div class="form-pair"><label>Credit or source URL<input name="source" value="'+escape(ref.source)+'" placeholder="Artist, publication or link"></label><label>Year<input name="year" maxlength="12" value="'+escape(ref.year)+'" placeholder="1984"></label></div>'+
    '<div class="form-duo"><label>Kind'+select('kind',ref.kind || 'Layout',kinds)+'</label>'+moduleField(ref.moduleId, !ref.id)+'</div>'+
    '<label>Note<textarea placeholder="Why you saved it" name="reason" rows="2">'+escape(ref.reason)+'</textarea></label>'+
    '<label class="form-text" '+(isWriting?'':'hidden')+'>Passage<textarea name="text" rows="6" placeholder="Paste the text">'+escape(ref.text)+'</textarea></label>'+
    '<div class="form-image"><span class="form-label">Image</span><div class="file-row"><label class="file-button">'+(ref.photo?'Replace image':'Choose image')+'<input type="file" name="image" accept="image/*" hidden></label><span class="file-name">'+(ref.photo?'Current image kept':'No image')+'</span>'+(ref.photo?'<label class="check"><input type="checkbox" name="remove"> Remove</label>':'')+'</div></div>'+
    '<details class="form-more"><summary>Organize</summary><label>Why you saved it, as a group<input name="why" value="'+escape(ref.why)+'" placeholder="e.g. Clarify the next step"></label><label>Where you will use it<input name="use" value="'+escape(ref.use)+'" placeholder="e.g. Prototype"></label></details>'+
    recordDetails+'<small id="formError" role="alert"></small>'+dialogButtons(ref.id?'Save changes':'Add reference')+'</div>', async form=>{
    const title = form.get('title').trim();
    if (!title) { $('formError').textContent='Enter a name.'; return false; }
    const file = form.get('image');
    let photo = form.has('remove') ? undefined : ref.photo;
    if (file?.size) {
      if (!file.type.startsWith('image/') || file.size>1500000) { $('formError').textContent='Choose an image smaller than 1.5 MB.'; return false; }
      try { photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);}); }
      catch { $('formError').textContent='Could not read this image.'; return false; }
    }
    const result={...ref,id:ref.id||uid(),title,source:form.get('source').trim(),reason:form.get('reason').trim(),year:(form.get('year')||'').trim(),kind:form.get('kind'),why:form.get('why').trim(),use:form.get('use').trim(),photo};
    const bodyText=(form.get('text')||'').trim(); if(bodyText) result.text=bodyText; else delete result.text;
    if (referencePreview(ref)) result.previewKey = samplePreviewKey(ref);
    const destination = form.get('moduleId') ?? 'auto';
    result.moduleId = destination === 'auto' ? moduleForReference(result) : destination;
    const index=db.refs.findIndex(item=>item.id===result.id);
    if(index<0)db.refs.unshift(result);else db.refs[index]=result;
    save();
    if (!ref.id) {
      moduleView = 'Module';
      resetOrganizeBrowse();
      go('Modules', result.moduleId || '');
    }
    else render();
    return true;
  });
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); show('Prompt copied.'); }
  catch {
    dialog('<div class="stack"><h2>Copy prompt</h2><textarea readonly>'+escape(text)+'</textarea><div class="row right"><button type="button" data-close>Done</button></div></div>');
    $('form').querySelector('textarea').select();
  }
}
function exportBrief() {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([brief()],{type:'text/markdown;charset=utf-8'}));
  link.download = 'outermind-brief.md';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  show('Markdown exported.');
}
function go(next, module = '') {
  organizeReferenceId = '';
  closeCanvasTools();
  resetCanvasInteraction();
  page = next;
  activeModule = module;
  $('search').value = '';
  render();
}
window.addEventListener('outermind:library-updated',()=>render());
$('home').onclick = () => { resetOrganizeBrowse(); moduleView = 'Module'; go('Modules'); };
function setSidebar(collapsed) {
  $('workspace-sidebar-content').hidden = collapsed;
  $('om-workspace').classList.toggle('sidebar-collapsed', collapsed);
  document.querySelector('.sidebar-expand').hidden = !collapsed;
  document.querySelector('.sidebar-collapse').setAttribute('aria-expanded', String(!collapsed));
  try { localStorage.setItem('outermind-sidebar', collapsed ? 'closed' : 'open'); } catch {}
  renderImportTutorial();
}
document.querySelectorAll('[data-sidebar-toggle]').forEach(button => button.onclick = () => setSidebar(!$('workspace-sidebar-content').hidden));
try { if (localStorage.getItem('outermind-sidebar') === 'closed') setSidebar(true); } catch {}
$('sidebar-toggle').onclick = () => setSidebar(!$('workspace-sidebar-content').hidden);
$('search').oninput=()=>{organizeReferenceId='';render();};
document.addEventListener('keydown',event=>{
  if ($('om-workspace').hidden) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    ($('om-workspace').classList.contains('canvas-full-size') ? $('board-prompt') : $('search'))?.focus();
  }
});
document.addEventListener('input',event=>{
  const key=event.target.dataset.field;
  if(!key || !project()) return;
  if(key==='brief') project().brief=event.target.value; else if (route()) route()[key]=event.target.value;
  if($('preview')) $('preview').textContent=brief();
  save();
});
document.addEventListener('change',event=>{
  const {attach,enable}=event.target.dataset;
  const r=route();
  if(!r) return;
  if(attach) {
    if(event.target.checked) r.ids.push(attach);
    else {r.ids=r.ids.filter(id=>id!==attach);r.off=r.off.filter(id=>id!==attach);}
    save();
  } else if(enable) {
    r.off=event.target.checked?r.off.filter(id=>id!==enable):[...r.off,enable];
    save();
    $('preview').textContent=brief();
  }
});
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action]');
  if(!target)return;
  const {action,value}=target.dataset;
  switch(action) {
    case 'nav':
      if (value === 'Community') communityModuleId = '';
      if(value==='Maintain') maintain.reset();
      if (value === 'Collect') collectMode = null;
      if (value === 'Projects' && typeof projectOpenId !== 'undefined') projectOpenId = '';
      if (value === 'Modules') { resetOrganizeBrowse(); moduleView = 'Module'; }
      return go(value, value === 'Collect' ? activeModule : '');
    case 'add-module': {
      const taken = new Set(workspaceSetup().modules);
      const open = Object.entries(workspaceModules).filter(([id]) => !taken.has(id));
      return dialog(`<div class="stack"><h2>Add a collection</h2>
        <label>Name<input name="name" required maxlength="40" list="module-suggestions" placeholder="Motion, Brand, Field notes" autocomplete="off"></label>
        <datalist id="module-suggestions">${open.map(([, [name]]) => `<option value="${escape(name)}"></option>`).join('')}</datalist>
        <label>What goes in it <input name="desc" maxlength="90" placeholder="Optional, one line"></label>${dialogButtons('Add collection')}</div>`, data => {
        const name = data.get('name').trim();
        if (!name) return false;
        const known = Object.entries(workspaceModules).find(([, [label]]) => label.toLowerCase() === name.toLowerCase());
        if (known && taken.has(known[0])) { show('That collection is already in the sidebar.'); return false; }
        const id = known ? known[0] : 'custom-' + (name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || Date.now());
        if (!known) workspaceModules[id] = [name, data.get('desc').trim() || 'Your own collection.'];
        const list = extraModules().filter(item => item?.id !== id);
        list.push(known ? {id} : {id, name, desc: workspaceModules[id][1]});
        try { localStorage.setItem(extraModulesKey, JSON.stringify(list)); } catch { show('Could not save the module.'); return false; }
        resetOrganizeBrowse(); moduleView = 'Module'; go('Modules', id);
        return true;
      });
    }
    // Boards live inside Projects now (projects.js): each project has a canvas.
    case 'boards': if (typeof projectOpenId !== 'undefined') projectOpenId = ''; return go('Projects');
    case 'module': resetOrganizeBrowse(); moduleView = 'Module'; return go('Modules', value);
    case 'module-view':
      if (value === 'Canvas' && moduleView !== 'Canvas') showCanvasIndex();
      moduleView = value;
      resetCanvasInteraction();
      render();
      onOrganizeCanvasAction('view');
      $('library-mode-switch').querySelector('[aria-pressed=true]').focus({preventScroll:true});
      return;
    case 'inspect': return openOrganizeReference(value);
    case 'collect-download': return downloadCollected(db.refs.find(ref=>ref.id===value));
    case 'add-import-source': return addImportSource();
    case 'restore-preview-imports': return restorePreviewImports();
    case 'manual-reference': return edit();
    case 'edit': return edit(db.refs.find(ref=>ref.id===value));
    case 'project': return openOrganizeProject(value);
    case 'back': tab='';break;
    case 'tab': tab=value;break;
    case 'route': routeIndex=Number(value);break;
    case 'new': return dialog('<div class="stack"><h2>New board</h2><label>Board name<input required maxlength="100" name="name"></label>'+dialogButtons('Create project')+'</div>',form=>{
      const title=form.get('name').trim();if(!title)return false;
      const id=uid();db.projects.push({id,title,brief:'',routes:['Direction A','Direction B'].map(name=>({name,rule:'',ids:[],off:[]}))});
      projectId=id;routeIndex=0;tab='Home';organizeProjectFilter='All';save();render();return true;
    });
    case 'move': {
      const [from,delta]=value.split(':').map(Number);
      const to=from+delta;
      const ids=route().ids;
      if(to>=0&&to<ids.length) [ids[from],ids[to]]=[ids[to],ids[from]];
      save();break;
    }
    case 'credits': return dialog('<div class="stack"><h2>Credits</h2>'+(refsFor().filter(ref=>!route().off.includes(ref.id)).map(ref=>'<div class="panel"><strong>'+escape(ref.title)+'</strong><p class="muted">'+escape(ref.source||'No source recorded')+'</p></div>').join('')||'<p class="muted">No active references on this direction.</p>')+'<div class="row right"><button type="button" data-close>Done</button>'+button('Export with credits','export','','primary')+'</div></div>');
    case 'export': return exportBrief();
    case 'copy': return copy(brief());
    case 'recipe': db.recipes.unshift({title:project().title+' · '+route().name,text:brief()});if(save())show('Recipe saved.');return;
    case 'copyrecipe': return copy(db.recipes[Number(value)].text);
    default:return;
  }
  render();
});
initializeOrganizeDemo();
render();
