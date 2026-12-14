'use strict';

const organizeAudiences = ['My view', 'India', 'Mexico', 'US, Bay Area', 'China'];
const moveOperations = ['Differentiate', 'Group', 'Sequence', 'Infer'];
const moveDomains = ['Feature', 'Semantic', 'Grouping', 'Space', 'Social', 'Cultural'];
const moveTechniques = {
  'Semantic contrast':['Differentiate','Semantic','Put opposing meanings side by side.'],
  'Colour symbolism':['Differentiate','Cultural','Use color to carry a meaning that depends on context.'],
  'Visual metaphor':['Infer','Semantic','Use one familiar idea to suggest another.'],
  'Genre quotation':['Infer','Cultural','Borrow the conventions of an existing genre.'],
  Closure:['Group','Grouping','Let the viewer complete a partial form.'],
  'Scale disparity':['Differentiate','Feature','Use relative size to make a distinction.'],
  'Pattern break':['Sequence','Space','Interrupt a sequence to draw attention.'],
  'Ritual reference':['Infer','Social','Refer to a shared practice or ritual.'],
  Repetition:['Group','Grouping','Repeat a feature so separate elements read together.']
};
const organizeStarterDetails = {
  'starter-market-palette':{
    subject:'Marigold garlands, Diwali stall', sourceContext:'Figma Organize example · Jackson Heights',
    parts:[{kind:'Palette',note:'Orange, rust and cream'},{kind:'Pattern',note:'Repeated garlands'},{kind:'Texture',note:'Soft clusters with uneven edges'}],
    why:'Set a welcoming tone', use:'Visual direction', moves:['Colour symbolism','Repetition'],
    readings:[
      {audience:'India',text:'Marigold garlands can be associated with celebration, weddings and puja offerings.',credit:'Added by you · Figma example',reviewed:true},
      {audience:'Mexico',text:'Marigolds can be associated with Día de Muertos and remembrance.',credit:'Museum-label reading · Figma example',reviewed:true,flag:true},
      {audience:'US, Bay Area',text:'Audiences may read the garlands as seasonal decor or connect marigolds with Día de Muertos.',credit:'Suggested by AI · Figma example',reviewed:false,flag:true}
    ]
  },
  'starter-market-type':{why:'Make signs easier to read',use:'Visual direction',moves:['Semantic contrast','Scale disparity']},
  'starter-import-flow':{why:'Clarify the next step',use:'Prototype',moves:['Closure','Repetition'],parts:[{kind:'Flow',note:'Open Import → choose a source → select → save'},{kind:'Layout',note:'Keep the selection and destination visible together'}]},
  'starter-pickup-flow':{why:'Clarify the next step',use:'Prototype',moves:['Pattern break']},
  'starter-vendor-research':{why:'Understand how people find a stall',use:'Research'},
  'starter-stall-ideation':{why:'Explore two design directions',use:'Planning'}
};
const organizeProjectRefs = ['starter-market-palette','starter-market-type','starter-import-flow','starter-vendor-research'];
let organizeReferenceId = '';
let organizeMeaning = false;
let organizeAudience = organizeAudiences[0];
let organizeTechnique = 'Semantic contrast';
let organizeOperation = 'Differentiate';
let organizeDomain = 'Semantic';
let organizeProjectFilter = 'All';
let organizeOrigin = null;
let organizeTutorialStep = 0;
const organizeGraphObserver = new ResizeObserver(([entry]) => {
  const graph = entry.target.querySelector('.move-graph');
  if (graph) graph.style.zoom = Math.min(1, entry.contentRect.width / 695);
});

function organizeStarter(ref) {
  return {...ref, ...organizeStarterDetails[ref.id], ...(organizeProjectRefs.includes(ref.id) ? {projectId:'market'} : {})};
}

function initializeOrganizeDemo() {
  if (db.organizeDemoVersion) return;
  db.refs = db.refs.map(ref => ref.starter ? {...organizeStarter(ref), ...ref} : ref);
  if (!db.projects.some(project => project.id === 'market')) {
    db.projects.push({
      id:'market', title:'Craft market app', summary:'App for a weekend craft market',
      brief:'Help visitors find stalls, see what’s on today and pre-order from makers. The experience should feel warm and handmade.',
      audience:'Craft market visitors',
      routes:[{name:'Market discovery',rule:'Keep stall names, pickup details and wayfinding clear.',ids:[...organizeProjectRefs],off:[]},
        {name:'Express pickup',rule:'Make the next action visible at each step.',ids:[],off:[]}]
    });
  }
  db.organizeDemoVersion = 1;
  save();
}

const organizeAsset = file => `<img src="organize-assets/${file}" alt="" loading="lazy">`;
const organizeButton = (label, action, value = '', css = '') => `<button type="button" class="${css}" data-organize="${action}" data-value="${escape(value)}">${escape(label)}</button>`;

function referenceParts(ref) {
  return ref.parts?.length ? ref.parts.map(part => typeof part === 'string' ? {kind:part,note:''} : part) : [{kind:ref.kind,note:''}];
}

function samplePreviewKey(ref) {
  if (ref.fileData || ref.photo) return '';
  if (ref.starter) return ref.id;
  if (ref.previewKey) return ref.previewKey;
  switch (ref.capture) {
    case 'Local file':
      return ref.source === 'Downloads' && ref.reason === 'Imported from the sample Downloads queue.' ? ref.fileName || ref.title : '';
    case 'MCP import demo':
    case 'Mobbin flow':
    case 'Phone demo':
    case 'Linked class note':
    case 'Markdown handoff':
      return ref.title;
    case 'Figma frame':
      return ref.text?.replace(/^Selected frame: /,'') || '';
    case 'Article quote':
      return ref.source === 'https://someone.substack.com/p/why-markets-feel-warm' ? 'Why markets feel warm' : '';
    default:
      if (ref.source === 'https://studio-ofuna.com/work/market-identity') return 'Market identity, Studio Ofuna';
      if (ref.source === 'https://www.si.edu/openaccess') return 'Smithsonian Open Access';
      return '';
  }
}

function referencePreview(ref) {
  const key = samplePreviewKey(ref);
  return Object.hasOwn(referencePreviews,key) ? referencePreviews[key] : undefined;
}

function sampleArt(preview) {
  const [file, , , format] = preview;
  const url = 'library-assets/' + file;
  if (format === 'video') return `<div class="organize-art preview-photo preview-film"><img src="${url}" alt="" loading="lazy"><span aria-hidden="true">▶ 0:10</span></div>`;
  if (format === 'mobile') {
    return `<div class="organize-art preview-mobile"><img class="mobile-overview" src="${url}" alt="" loading="lazy"><span class="mobile-detail"><img src="${url}" alt="" loading="lazy"></span></div>`;
  }
  return `<div class="organize-art preview-photo"><img src="${url}" alt="" loading="lazy"></div>`;
}

const uploadedFontPreviews = new Map();

function fontSpecimen(ref) {
  let family = uploadedFontPreviews.get(ref.fileData);
  if (!family) {
    family = 'OuterMindSpecimen' + uploadedFontPreviews.size;
    uploadedFontPreviews.set(ref.fileData,family);
    const face = new FontFace(family,`url("${ref.fileData}")`);
    face.load().then(loaded => document.fonts.add(loaded)).catch(() => {});
  }
  return `<div class="organize-art preview-font" style="font-family:${family},serif"><b>Ag</b><span>Aa Bb Cc<br>0123456789</span></div>`;
}

function organizeArt(ref, part = '') {
  const kind = part || ref.kind;
  if (ref.photo) return art(ref);
  const prototype=ref.prototypeId && maintain.get(ref.prototypeId);
  if(prototype) return '<div class="organize-art prototype-cover" aria-hidden="true">'+prototypeViews.screen(prototype,0)+'</div>';
  const preview = referencePreview(ref);
  if (preview) return sampleArt(preview);
  if (kind === 'Type' && /\.(?:otf|ttf|woff2?)$/i.test(ref.fileName || ref.title) &&
      /^data:[\w./+-]*;base64,[a-zA-Z0-9+/=]+$/.test(ref.fileData || '')) return fontSpecimen(ref);
  if (kind === 'Motion' && /^data:video\//.test(ref.fileData || '')) {
    return `<div class="organize-art preview-photo"><video muted playsinline preload="metadata" src="${escape(ref.fileData)}#t=0.1"></video></div>`;
  }
  if (['Palette','Type'].includes(kind)) return art({...ref,kind});
  if (kind === 'Flow') {
    const steps = (ref.text?.split('\n').find(line => line.includes('→')) || ref.reason || '').split('→');
    const labels = steps.length > 1 ? steps : ref.id === 'starter-import-flow' ? ['Choose source','Select items','Import'] : [ref.title];
    return `<div class="organize-art preview-flow" aria-hidden="true">${labels.slice(0,4).map(label => `<span><i></i>${escape(label.trim())}</span>`).join('')}</div>`;
  }
  if (['Layout','Interface','Motion'].includes(kind)) {
    return `<div class="organize-art preview-interface" aria-hidden="true"><div><i></i><b>${escape(ref.title)}</b><span></span><span></span><span></span></div></div>`;
  }
  if (kind === 'Writing' && ref.text) {
    const clean = ref.text.replace(/\s+/g, ' ').trim();
    const pull = ref.pull || (clean.length > 220 ? clean.slice(0, 220).replace(/\s\S*$/, '') + '…' : clean);
    return `<div class="organize-art preview-writing" aria-hidden="true"><p>${escape(pull)}</p></div>`;
  }
  const excerpt = (ref.text || ref.reason || ref.source || '').replace(/^---[\s\S]*?---\s*/, '').replace(/^#.*\n+/, '').trim().slice(0,145);
  return `<div class="organize-art preview-document" aria-hidden="true"><div><small>${escape(kind || 'Reference')}</small><b>${escape(ref.title)}</b><p>${escape(excerpt)}</p></div></div>`;
}

function organizeCards(refs, audience = 'My view', part = '') {
  return `<div class="organize-grid">${refs.map(ref => {
    const matches = ref.readings?.filter(reading => reading.audience === audience) || [];
    const reading = matches.find(reading => reading.flag) || matches[0];
    const lens = audience === 'My view' ? '' : reading ?
      `<span class="organize-flag">${reading.flag ? '⚑ ' : ''}${escape(reading.text)}<small>${escape(reading.credit)}${reading.reviewed ? '' : ' · Unreviewed'}</small></span>` :
      '<small>No reading for this audience</small>';
    const credit = referencePreview(ref)?.[2];
    const source = [credit ? credit.split(' · ').pop() : (ref.source === 'OuterMind starter' ? '' : ref.source), ref.year].filter(Boolean).join(', ');
    const meta = ref.kind || source ? `<span class="tile-meta">${ref.kind ? `<span class="tile-tag">${escape(ref.kind)}</span>` : ''}${source ? `<span>${escape(source)}</span>` : ''}</span>` : '';
    return `<button type="button" class="organize-card ${reading?.flag ? 'has-flag' : ''}" data-organize="open" data-value="${escape(ref.id)}">${organizeArt(ref,part)}<strong>${escape(ref.title)}</strong>${meta}${lens}</button>`;
  }).join('')}</div>`;
}

function galleryPart(kind) {
  return kind === 'Interface' ? 'Layout' : kind;
}

function shelfHighlights(refs) {
  const seen = new Set();
  const highlights = [];
  for (const ref of refs) {
    const asset = referencePreview(ref)?.[0] || ref.id;
    if (seen.has(asset)) continue;
    seen.add(asset);
    highlights.push(ref);
    if (highlights.length === 4) break;
  }
  return highlights;
}

function organizeModuleShelves(refs) {
  const modules = [...new Set([...starterModuleIds,...workspaceSetup().modules])];
  const groups = new Map(modules.map(id => [id,[]]));
  for (const ref of refs) {
    const id = groups.has(ref.moduleId) ? ref.moduleId : '';
    if (!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(ref);
  }
  return [...groups].map(([id,entries]) => `<section class="organize-section module-shelf" data-module-shelf="${escape(id)}">
    <header><h2>${escape(workspaceModules[id]?.[0] || 'Other references')} <small>${entries.length}</small></h2>
    ${id ? `<button type="button" data-action="module" data-value="${id}" aria-label="View more in ${escape(workspaceModules[id][0])}">View more</button>` : ''}</header>
    ${entries.length ? organizeCards(entries,organizeAudience) : '<p class="muted">No references yet</p>'}</section>`).join('');
}

function organizeLibraryGroups(refs, mode, shelves = false) {
  if (mode === 'By module') return organizeModuleShelves(refs);
  if (mode === 'By move') return organizeMoveView(refs);
  if (mode === 'All saves') return `<section class="design-shelf all-saves">${organizeCards(refs,organizeAudience)}</section>`;
  const groups = new Map();
  for (const ref of refs) {
    const keys = mode === 'By part' ? [...new Set(referenceParts(ref).map(part => galleryPart(part.kind)))] :
      [mode === 'By why' ? ref.why || 'Without a reason category' : ref.use || 'Without a use category'];
    for (const key of keys) groups.set(key, [...(groups.get(key) || []), ref]);
  }
  const names = {Palette:'Palettes',Layout:'Layouts',Texture:'Textures',Pattern:'Patterns',Flow:'Flows'};
  const partOrder = ['Palette','Layout','Type','Motion','Texture','Pattern','Interface','Image','Flow'];
  const sections = [...groups];
  if (mode === 'By part') sections.sort(([a],[b]) => (partOrder.indexOf(a) + 1 || 99) - (partOrder.indexOf(b) + 1 || 99));
  return sections.map(([key, entries]) => `<section class="organize-section ${shelves ? 'design-shelf' : ''}">
    <header><h2>${escape(names[key] || key)} <small>${entries.length}</small></h2>${organizeButton('See all','see-all',key)}</header>
    ${organizeCards(entries.slice(0,7),organizeAudience,mode === 'By part' ? key : '')}</section>`).join('');
}

function referenceProjects(ref) {
  return db.projects.filter(project => project.id === ref.projectId || project.routes.some(route => route.ids.includes(ref.id)));
}

function organizeDetail(ref) {
  const uses = referenceProjects(ref);
  const keys = referenceParts(ref).map(part => part.kind);
  const similar = db.refs.filter(item => item.id !== ref.id && (ref.use && item.use === ref.use || referenceParts(item).some(part => keys.includes(part.kind)))).slice(0,4);
  const readings = ref.readings || [];
  const preview = referencePreview(ref);
  const meaning = `<section id="organize-meaning-panel" class="stack"><header><h2>Meaning</h2><p class="muted">Same reference, different readings</p></header>
    ${readings.map((reading,i) => `<div class="organize-reading"><div><strong>${escape(reading.audience)}</strong><p>${escape(reading.text)}</p><small>${escape(reading.credit)}${reading.reviewed ? '' : ' · Unreviewed'}</small></div>${organizeButton('Edit','reading',i)}</div>`).join('') || '<p class="muted">No readings have been added.</p>'}
    <div class="row">${organizeButton('+ Add a reading','reading')}${organizeButton('Copy review request','ask-reading')}</div></section>`;
  const parts = `<section class="stack" id="organize-parts"><header class="organize-heading-row"><h2>Parts</h2>${organizeButton('+ Add part','part')}</header>
    ${referenceParts(ref).map((part,i) => `<div class="organize-part"><span aria-hidden="true"></span><div><strong>${escape(part.kind)}</strong>${part.note ? `<p>${escape(part.note)}</p>` : ''}</div>${organizeButton('Edit','part',i)}</div>`).join('')}</section>
    <section class="stack"><h2>Used in</h2>${uses.map(project => organizeButton(project.title,'project',project.id)).join('') || '<p class="muted">No projects yet.</p>'}</section>
    ${similar.length ? `<section class="stack"><h2>Similar to</h2>${organizeCards(similar)}</section>` : ''}
    <div class="row">${organizeButton('Add to project','add-project','','primary')}${organizeButton('Open in canvas','reference-canvas')}</div>`;
  const moduleName = workspaceModules[ref.moduleId]?.[0] || '';
  const cite = [ref.source === 'OuterMind starter' ? '' : ref.source, ref.year].filter(Boolean).join(', ');
  const origin = ref.sourceContext || ref.credit || '';
  const row = (label, value) => value ? `<div><dt>${label}</dt><dd>${value}</dd></div>` : '';
  const media = ref.kind === 'Writing' && ref.text
    ? `<div class="reading-text">${ref.text.split(/\n\s*\n/).map(p => `<p>${escape(p.trim())}</p>`).join('')}</div>`
    : preview?.[3] === 'video' ? '<video class="reference-recording" controls playsinline preload="none" poster="library-assets/video-timeline.jpg" aria-label="Library walkthrough recording" src="library-assets/mobbin-screen-recording.mp4"></video>' : organizeArt(ref);
  const details = `<dl class="detail-facts">
      <div><dt>Note</dt><dd><textarea class="detail-note" data-note-for="${escape(ref.id)}" rows="1" placeholder="Add a note" aria-label="Note">${escape(ref.reason || '')}</textarea></dd></div>
      ${row('Source', escape(origin || (ref.source && ref.source !== 'OuterMind starter' ? ref.source : '')) + collectSourceLink(ref.sourceUrl || ref.source))}
      ${row('Year', escape(ref.year || ''))}
    </dl>
    ${ref.text && ref.kind !== 'Writing' ? `<pre>${escape(ref.text)}</pre>` : ''}${ref.fileName ? button('Download ' + ref.fileName,'collect-download',ref.id) : ''}
    <section class="detail-section"><header class="organize-heading-row"><h2>Tags</h2>${organizeButton('+ Add tag','part')}</header>
      <div class="detail-tags">${referenceParts(ref).map((part,i) => `<button type="button" class="detail-tag" data-organize="part" data-value="${i}" title="${escape(part.note || 'Edit tag')}">${escape(part.kind)}</button>`).join('')}</div></section>
    ${uses.length ? `<section class="detail-section"><h2>Used in</h2>${uses.map(project => organizeButton(project.title,'project',project.id)).join('')}</section>` : ''}
    ${ref.moves?.length ? `<section class="detail-section"><h2>Design moves</h2><div class="row">${ref.moves.map(name => organizeButton(name,'move-from-ref',name)).join('')}</div></section>` : ''}`;
  return `<div class="organize-detail detail-page ${organizeMeaning ? 'meaning-view' : ''}">
    <div class="detail-bar">${`<button type="button" class="back-link" data-organize="back" data-value=""><svg class="back-arrow" width="11" height="8" viewBox="0 0 11 8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H1.5M4.2 1.3 1.5 4l2.7 2.7"/></svg><span>Library</span></button>`}${organizeButton('Edit reference','edit-reference')}</div>
    <div class="detail-grid ${ref.kind === 'Writing' ? 'is-writing' : ''}">
      <div class="detail-media">${media}
        ${preview ? `<small class="organize-preview-credit">Preview · ${preview[1] ? `<a href="${escape(preview[1])}" target="_blank" rel="noopener noreferrer">${escape(preview[2])}</a>` : escape(preview[2])}</small>` : ''}</div>
      <aside class="detail-side">
        <h1>${escape(ref.subject || ref.title)}</h1>
        ${cite ? `<p class="detail-cite">${escape(cite)}</p>` : ''}
        <div class="detail-actions">${organizeButton('Add to project','add-project','','primary')}${organizeButton('Open in canvas','reference-canvas')}
          ${ref.prototypeId && maintain.get(ref.prototypeId) ? '<button type="button" data-preview-project="' + escape(ref.prototypeId) + '">Open prototype</button>' : ''}</div>
        ${details}
      </aside>
    </div>
    ${similar.length ? `<section class="detail-similar"><h2>Similar to</h2>${organizeCards(similar)}</section>` : ''}
  </div>`;
}

const moveWires = [
  ['b67a4.svg',68,68],['55b68.svg',68,68],['89528.svg',68,68],['31dc3.svg',186,68],
  ['6f3d0.svg',578,68],['77750.svg',238,68],['026cb.svg',406,68],
  ['acd80.svg',56,136],['b9c8d.svg',140,136],['88c11.svg',186,136],
  ['7f496.svg',186,136],['fcce4.svg',140,136],['1e228.svg',626,136]
];

function fitOrganizeGraph() {
  organizeGraphObserver.disconnect();
  const container = $('main').querySelector('.move-scroll');
  if (container) organizeGraphObserver.observe(container);
}

function activeMoveLines() {
  if (organizeTechnique === 'Semantic contrast') return '';
  const start = [66 + moveOperations.indexOf(organizeOperation) * 170, 66];
  const domain = [65 + moveDomains.indexOf(organizeDomain) * 110, 109];
  const targetX = 57 + Object.keys(moveTechniques).indexOf(organizeTechnique) * 84;
  const connections = [[start,domain]];
  if (organizeTechnique !== 'Repetition') connections.push([[domain[0],136],[targetX,178]]);
  return connections.map(([a,b]) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    return `<span class="move-current-line" style="left:${a[0]}px;top:${a[1]}px;width:${Math.hypot(dx,dy)}px;transform:rotate(${Math.atan2(dy,dx)}rad)"></span>`;
  }).join('');
}

function organizeMoveView(refs) {
  const active = moveTechniques[organizeTechnique];
  const examples = refs.filter(ref => ref.moves?.includes(organizeTechnique));
  const popular = Object.keys(moveTechniques).map(name => [name,refs.filter(ref => ref.moves?.includes(name)).length])
    .filter(([,count]) => count).sort((a,b) => b[1]-a[1]).slice(0,3);
  const stage = (values, action, selected) => values.map(value => `<button type="button" data-organize="${action}" data-value="${escape(value)}" aria-pressed="${selected === value}">${escape(value)}</button>`).join('');
  return `<div class="organize-move" id="organize-move">
    <div class="move-left">
      <div class="move-scroll"><div class="move-graph ${organizeTechnique === 'Semantic contrast' ? '' : 'alternate'}">
        <div class="move-wires" aria-hidden="true">${moveWires.map(([file,x,y]) => `<span style="left:${x}px;top:${y}px">${organizeAsset(file)}</span>`).join('')}</div>${activeMoveLines()}
        <div class="move-stage operations" aria-label="Operation">${stage(moveOperations,'operation',organizeOperation)}</div><small class="move-caption op-caption">01 Operation</small>
        <div class="move-stage domains" aria-label="Domain">${stage(moveDomains,'domain',organizeDomain)}</div><small class="move-caption domain-caption">02 Domain</small>
        <div class="move-stage techniques" aria-label="Technique">${stage(Object.keys(moveTechniques).filter(name => name !== 'Repetition'),'technique',organizeTechnique)}</div><small class="move-caption technique-caption">03 Technique</small>
      </div></div>
      <section class="organize-section"><header><h2>04 Your examples <small>${examples.length}</small></h2></header>${examples.length ? organizeCards(examples) : '<p class="muted">No references use this path yet.</p>'}</section>
    </div>
    <aside class="stack move-inspector"><div class="move-path"><small>01 Operation</small><strong>${escape(organizeOperation)}</strong>
      <small>02 Domain</small><strong>${escape(organizeDomain)}</strong><small>03 Technique</small><strong>${escape(organizeTechnique || 'Choose a technique')}</strong>
      <small>04 Execution</small><strong>${examples.length} of your saves</strong>${active ? `<p>${escape(active[2])}</p>` : ''}</div>
      <div class="organize-note"><h2>Moves you use most</h2>${popular.map(([name,count]) => `<div class="move-stat"><span>${escape(name)}</span><meter min="0" max="${Math.max(1,popular[0][1])}" value="${count}" aria-label="${escape(name)}"></meter></div>`).join('') || '<p class="muted">Your linked moves appear here.</p>'}</div>
      <button type="button" class="primary" data-organize="move-canvas" ${examples.length ? '' : 'disabled'}>Use this path on the canvas</button>
    </aside></div>`;
}

function organizeProjectHome(p) {
  const saves = db.refs.filter(ref => referenceProjects(ref).includes(p));
  const canvasRefs = [...new Set(p.routes.flatMap(branch => branch.ids.filter(id => !branch.off.includes(id))))].map(id => db.refs.find(ref => ref.id === id)).filter(Boolean);
  const slots = ['Palette','Layout','Type','Motion'];
  const projectKinds = ['All', 'Palette', 'Layout', 'Type', 'Note'];
  const matchesKind = (ref, kind) => kind === 'Note' ? ['Note','Research','Ideation','Markdown'].includes(ref.kind) : referenceParts(ref).some(part => part.kind === kind);
  const visible = organizeProjectFilter === 'All' ? saves : saves.filter(ref => matchesKind(ref, organizeProjectFilter));
  const activity = saves.filter(ref => ref.collectedAt || ref.organizedAt).sort((a,b) => (b.organizedAt || b.collectedAt).localeCompare(a.organizedAt || a.collectedAt)).slice(0,3);
  return `<div class="organize-project"><div class="heading"><div>${organizeButton('← Projects','project-list')}<h1>${escape(p.title)}</h1>${p.summary ? `<p class="muted">${escape(p.summary)}</p>` : ''}</div>${organizeButton('Open canvas','project-canvas',p.id,'primary')}</div>
    <div class="organize-project-summary"><section class="organize-note"><label for="organize-project-brief">Brief</label><textarea id="organize-project-brief" data-field="brief" placeholder="What are you building?">${escape(p.brief)}</textarea></section>
    <section class="organize-note" id="organize-project-slots"><h2>Slots on the canvas</h2><dl>${slots.map(slot => `<div><dt>${slot}</dt><dd>${canvasRefs.some(ref => matchesKind(ref,slot)) ? 'Filled' : 'Waiting'}</dd></div>`).join('')}</dl></section></div>
    <section class="organize-section"><header><h2>Saves in this project <small>${saves.length}</small></h2></header>
    <div class="organize-tabs" role="group" aria-label="Project save type">${projectKinds.map(kind => `<button type="button" data-organize="project-filter" data-value="${kind}" aria-pressed="${kind === organizeProjectFilter}">${({Palette:'Palettes',Layout:'Layouts',Note:'Notes'})[kind] || kind}</button>`).join('')}</div>
    ${visible.length ? organizeCards(visible) : '<p class="muted">No saves of this type yet.</p>'}</section>
    <section class="organize-section"><h2>Activity</h2>${activity.length ? `<ul>${activity.map(ref => `<li>${escape(ref.title)} added · ${escape(new Date(ref.organizedAt || ref.collectedAt).toLocaleDateString())}</li>`).join('')}</ul>` : '<p class="muted">New project saves will appear here.</p>'}</section></div>`;
}

let organizeGroup = '';
let organizeSection = '';

function resetOrganizeBrowse() {
  organizeGroup = '';
  organizeSection = '';
  organizeAudience = 'My view';
}

function organizeLibrary(refs, heading, query, design = false) {
  if (query) return heading + (refs.length ? organizeCards(refs) : '<p class="muted">No matching references.</p>');
  const view = organizeGroup || (design ? 'By part' : 'By module');
  const items = organizeSection ? refs.filter(ref => view === 'By part' ? referenceParts(ref).some(part => galleryPart(part.kind) === organizeSection) :
    (view === 'By why' ? ref.why || 'Without a reason category' : ref.use || 'Without a use category') === organizeSection) : refs;
  const options = `<details class="organize-view-options"><summary>View options</summary><div>
    <label>Group by${select('organize-group',view,[...(design ? [] : ['By module']),'All saves','By part','By why','By use','By move'])}</label>
</div></details>`;
  return `${heading}<div class="organize-heading-row library-tools"><div class="row">${options}
    ${organizeAudience !== 'My view' ? `<small>Read as ${escape(organizeAudience)}</small>` : ''}</div>
    <div class="row">${button('+ Add','manual-reference')}</div></div>
    ${organizeSection ? `<div class="organize-section-header">${`<button type="button" class="back-link" data-organize="clear-group" data-value=""><svg class="back-arrow" width="11" height="8" viewBox="0 0 11 8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H1.5M4.2 1.3 1.5 4l2.7 2.7"/></svg><span>All groups</span></button>`}<h2>${escape(organizeSection)}</h2></div>` : ''}
    ${items.length || view === 'By module' ? organizeSection ? organizeCards(items,organizeAudience,view === 'By part' ? organizeSection : '') : organizeLibraryGroups(items,view,design && view === 'By part') : '<p class="muted">No saved references here yet.</p>'}`;
}

document.addEventListener('change',event => {
  const note = event.target.closest?.('.detail-note');
  if (note) {
    const target = db.refs.find(item => item.id === note.dataset.noteFor);
    if (target) updateOrganizedReference(target,{reason:note.value.trim()});
    return;
  }
  const field = event.target;
  if (!field.closest('.organize-view-options')) return;
  if (field.name === 'organize-group') { organizeGroup = field.value; organizeSection = ''; }
  else if (field.name === 'organize-audience') organizeAudience = field.value;
  render();
  const details = $('main').querySelector('.organize-view-options');
  details.open = true;
  details.querySelector(`[name="${field.name}"]`).focus({preventScroll:true});
});

function updateOrganizedReference(ref, changes) {
  const previous = db.refs;
  db.refs = previous.map(item => item.id === ref.id ? {...item,...changes} : item);
  if (!save()) {
    db.refs = previous;
    return false;
  }
  render();
  return true;
}

function organizeFieldDialog(ref, action, index) {
  const adding = index === '';
  if (action === 'part') {
    const parts = referenceParts(ref);
    const part = parts[index] || {};
    const canDelete = !adding && parts.length > 1;
    const buttons = dialogButtons('Save tag').replace('<div class="row right">', '<div class="row right">' + (canDelete ? '<button type="button" class="danger" data-delete-tag>Delete tag</button>' : ''));
    const shown = dialog(`<div class="stack"><h2>${adding ? 'Add tag' : 'Edit tag'}</h2><label>Tag${select('kind',part.kind || ref.kind,kinds)}</label>
      <label>Note<textarea name="note">${escape(part.note)}</textarea></label>${buttons}</div>`, data => {
      const item = {kind:data.get('kind'),note:data.get('note').trim()};
      if (adding) parts.push(item);
      else parts[index] = item;
      return updateOrganizedReference(ref,{parts});
    });
    const del = $('form').querySelector('[data-delete-tag]');
    if (del) del.onclick = () => {
      parts.splice(index,1);
      $('dialog').close();
      updateOrganizedReference(ref,{parts});
    };
    return shown;
  }
  if (action === 'reading') {
    const readings = [...(ref.readings || [])];
    const reading = readings[index] || {};
    return dialog(`<div class="stack"><h2>${adding ? 'Add a reading' : 'Edit reading'}</h2>
      <label>Audience${select('audience',reading.audience || 'India',organizeAudiences.slice(1))}</label>
      <label>What it means<textarea name="text" required>${escape(reading.text)}</textarea></label>
      <label>Who added it or where it came from<input name="credit" required value="${escape(reading.credit || 'Added by you')}"></label>
      <label class="check"><input type="checkbox" name="reviewed" ${reading.reviewed ? 'checked' : ''}> Reviewed</label>
      <label class="check"><input type="checkbox" name="flag" ${reading.flag ? 'checked' : ''}> Flag for this audience</label>${dialogButtons('Save reading')}</div>`, data => {
      const item = {audience:data.get('audience'),text:data.get('text').trim(),credit:data.get('credit').trim(),reviewed:data.has('reviewed'),flag:data.has('flag')};
      if (!item.text || !item.credit) return false;
      if (adding) readings.push(item);
      else readings[index] = item;
      return updateOrganizedReference(ref,{readings});
    });
  }
}

function selectOrganizeMove(technique) {
  const move = moveTechniques[technique];
  if (!move) return;
  organizeTechnique = technique;
  [organizeOperation,organizeDomain] = move;
}

function openOrganizeProject(id, canvas = false) {
  if (!db.projects.some(project => project.id === id)) return;
  organizeReferenceId = '';
  projectId = id;
  routeIndex = 0;
  tab = canvas ? 'Route' : 'Home';
  organizeProjectFilter = 'All';
  go('Projects');
}

function openOrganizeReference(id) {
  if (!db.refs.some(ref => ref.id === id)) return;
  if (!organizeReferenceId) organizeOrigin = {page, module:activeModule, project:projectId, tab, view:moduleView, query:$('search').value, scroll:window.scrollY,
    // Keep the list's own elements (their images are already decoded) so Back can put them
    // straight back instead of rebuilding them, which flashes blank for a frame.
    snapshot:[...$('main').childNodes], snapshotKey:JSON.stringify(db.refs) + '|' + organizeGroup + '|' + organizeSection};
  organizeReferenceId = id;
  organizeMeaning = false;
  $('search').value = '';
  render();
  window.scrollTo({top:0,behavior:'instant'});
}

function openOrganizeLibrary() {
  organizeReferenceId = '';
  organizeSection = '';
  go('Modules');
}

function setOrganizeStep(step) {
  organizeTutorialStep = step;
  renderImportTutorial();
}

function hasCanvasConnections() {
  const board = currentCanvas();
  const visible = new Set(visibleCanvasNodes(board).map(node => node.id));
  return board.links.some(link => visible.has(link.from) && visible.has(link.to));
}

function organizeTutorialTip() {
  if (!organizeTutorialStep || $('om-workspace').hidden) return null;
  const stages = [
    {anchor:'workspace-modules',title:'Organize your library',copy:'OuterMind automatically files imports in the modules you set up during onboarding. In Library, use View more to open a module.',label:'Open Canvas'},
    {anchor:'board-add',title:'Add anywhere on the canvas',copy:'Click a blank spot on the canvas to add a reference or plain text. You can also open the Library with +.',label:'Show add menu'},
    {anchor:'board-library',title:'Drag in your references',copy:'Browse the four modules. Drag any two references onto the canvas, or click a reference to place it.',label:'Continue'},
    {anchor:'board-connect',title:'Connect two cards',copy:'Click a starting card, then an ending card. Keep choosing pairs to draw more arrows. Click an arrow to label it, or switch to Select to move cards.',label:hasCanvasConnections() ? 'Show text tool' : 'Start connecting'},
    {anchor:'board-text',title:'Add plain text',copy:'Use T or click a blank spot and choose Add text. Text can be connected just like a reference.',label:'Add text'},
    {anchor:'board-composer',title:'Generate links from your text',copy:'Type to search. Use @ beside a saved reference to mention it, describe how two or more references relate, then choose Generate links.',label:'Try a sample'},
    {anchor:'board-save-logic',title:'Save a Knowledge Link',copy:'Name this set of connections to keep its map. The canvas opens a fresh draft. Expand a saved link to review its references or edit it.',label:'Save Knowledge Link'}
  ];
  const tip = stages[organizeTutorialStep-1];
  return tip && $(tip.anchor) && !$(tip.anchor).hidden ? {...tip,action:'organize-next',step:organizeTutorialStep,total:stages.length,skip:'organize-skip',allowSkip:true} : null;
}

function advanceOrganizeTutorial() {
  if (organizeTutorialStep === 1) {
    moduleView = 'Canvas';
    organizeTutorialStep = 2;
    go('Modules');
  } else if (organizeTutorialStep === 2) {
    openCanvasMenu({x:28,y:130});
    dismissCurrentTip('#board-insert-menu button');
  } else if (organizeTutorialStep === 3) {
    if (visibleCanvasNodes(currentCanvas()).length >= 2) setOrganizeStep(4);
    else dismissCurrentTip('[data-canvas=place-ref]:not(:disabled)');
  } else if (organizeTutorialStep === 4) {
    if (hasCanvasConnections()) return setOrganizeStep(5);
    if (!canvasConnecting) $('board-connect').click();
    dismissCurrentTip('.board-card');
  } else if (organizeTutorialStep === 5) {
    editCanvasNote();
  } else if (organizeTutorialStep === 6) {
    const refs = db.refs.filter(ref => !visibleCanvasNodes(currentCanvas()).some(node => node.refId === ref.id)).slice(0,2);
    const [first,second] = refs.length === 2 ? refs : db.refs.slice(0,2);
    if (first && second) canvasDraft = '@"' + first.title + '" informs @"' + second.title + '"';
    $('board-prompt').value = canvasDraft;
    dismissCurrentTip('#board-prompt');
  } else if (organizeTutorialStep === 7) {
    $('board-save-logic').click();
  }
}

function onOrganizeCanvasAction(action) {
  if (page !== 'Modules' || activeModule || moduleView !== 'Canvas') return;
  if (organizeTutorialStep === 1 && action === 'view') setOrganizeStep(2);
  else if (organizeTutorialStep === 2 && action === 'point') dismissCurrentTip('#board-insert-menu button');
  else if (organizeTutorialStep === 2 && action === 'shelf') setOrganizeStep(3);
  else if (organizeTutorialStep <= 3 && organizeTutorialStep >= 2 && action === 'add' && visibleCanvasNodes(currentCanvas()).length >= 2) setOrganizeStep(4);
  else if (organizeTutorialStep === 4 && action === 'connect') setOrganizeStep(5);
  else if (organizeTutorialStep >= 2 && organizeTutorialStep <= 5 && action === 'note') setOrganizeStep(6);
  else if (organizeTutorialStep === 6 && action === 'generate' && hasCanvasConnections()) setOrganizeStep(7);
  else if (organizeTutorialStep === 7 && action === 'save') {
    setOrganizeStep(0);
    show('Knowledge Link saved. Choose Create with AI to use it in a prototype.');
  }
}

function startOrganizeTutorial() {
  setImportTutorialStep(0);
  dismissedTips.clear();
  resetOrganizeBrowse();
  moduleView = 'Module';
  organizeTutorialStep = 1;
  openOrganizeLibrary();
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-organize]');
  if (!control) return;
  const {organize:action, value} = control.dataset;
  const ref = db.refs.find(ref => ref.id === organizeReferenceId);
  switch (action) {
    case 'open': return openOrganizeReference(value);
    case 'back': {
      organizeReferenceId = '';
      const origin = organizeOrigin;
      if (!origin) return openOrganizeLibrary();
      if (origin.page === 'Modules' && origin.view === 'Canvas' && page === origin.page && activeModule === origin.module) {
        render();
        const node = currentCanvas().nodes.find(item => item.refId === ref?.id);
        if (node) focusCanvasNode(node.id);
        return;
      }
      if (origin.page === 'Projects') {
        projectId = origin.project;
        tab = origin.tab;
      }
      moduleView = origin.view;
      go(origin.page,origin.module);
      if (origin.query) {
        $('search').value = origin.query;
        render();
      }
      if (origin.snapshot?.length && origin.snapshotKey === JSON.stringify(db.refs) + '|' + organizeGroup + '|' + organizeSection && origin.view !== 'Canvas') {
        $('main').replaceChildren(...origin.snapshot);
      }
      origin.snapshot = null;
      if (origin.page === 'Modules' && origin.view === 'Canvas') {
        const node = currentCanvas().nodes.find(item => item.refId === ref?.id);
        if (node) focusCanvasNode(node.id);
      } else {
        [...$('main').querySelectorAll('[data-organize=open], [data-action=inspect]')].find(item => item.dataset.value === ref?.id)?.focus({preventScroll:true});
        // Come back to the same place in the list. The list adds its filter bar a moment
        // after it renders, so switch off scroll anchoring (it would nudge the page) and
        // restore once the page has settled, before it is painted.
        const top = origin.scroll || 0;
        const page = document.documentElement;
        const restore = () => window.scrollTo({top, behavior:'instant'});
        page.style.overflowAnchor = 'none';
        restore();
        queueMicrotask(restore);
        requestAnimationFrame(() => { restore(); page.style.overflowAnchor = ''; });
      }
      return;
    }
    case 'see-all': organizeSection = value; break;
    case 'clear-group': organizeSection = ''; break;
    case 'parts-view': organizeMeaning = false; break;
    case 'meaning-view': organizeMeaning = true; break;
    case 'edit-reference': return edit(ref);
    case 'assign-move':
      return dialog(`<div class="stack"><h2>Link a design move</h2><label>Technique${select('technique','',Object.keys(moveTechniques))}</label>${dialogButtons('Link move')}</div>`,
        data => updateOrganizedReference(ref,{moves:[...new Set([...(ref.moves || []), data.get('technique')])]}));
    case 'part':
    case 'reading': return organizeFieldDialog(ref,action,value);
    case 'ask-reading': return copy(`How might this reference read in your community? Please share an interpretation for “${ref.subject || ref.title}” and the context or source behind it.`);
    case 'project': return openOrganizeProject(value);
    case 'project-list': tab = ''; return go('Projects');
    case 'project-canvas': return openOrganizeProject(value,true);
    case 'project-filter': organizeProjectFilter = value; break;
    case 'add-project':
      return dialog(`<div class="stack"><h2>Add to project</h2><label>Project<select name="project">${db.projects.map(project =>
        `<option value="${escape(project.id)}">${escape(project.title)}</option>`).join('')}</select></label>
        <label>Why did you save it?<input name="why" value="${escape(ref.why || '')}"></label>
        <label>Where will you use it?<input name="use" value="${escape(ref.use || '')}"></label>${dialogButtons('Add reference')}</div>`, data => {
        const saved = updateOrganizedReference(ref,{projectId:data.get('project'),why:data.get('why').trim(),use:data.get('use').trim(),organizedAt:new Date().toISOString()});
        if (saved) show('Reference added to the project.');
        return saved;
      });
    case 'reference-canvas': {
      moduleView = 'Canvas';
      go('Modules');
      return addReferencesToCanvas([ref.id]);
    }
    case 'operation':
    case 'domain': {
      const index = action === 'operation' ? 0 : 1;
      const next = Object.entries(moveTechniques).find(([,path]) => path[index] === value);
      if (next) selectOrganizeMove(next[0]);
      break;
    }
    case 'technique': selectOrganizeMove(value); break;
    case 'move-from-ref':
      selectOrganizeMove(value);
      moduleView = 'Module';
      organizeGroup = 'By move';
      return openOrganizeLibrary();
    case 'move-canvas': {
      const examples = db.refs.filter(ref => (!activeModule || ref.moduleId === activeModule) && ref.moves?.includes(organizeTechnique));
      moduleView = 'Canvas';
      go('Modules');
      return addReferencesToCanvas(examples.map(ref => ref.id));
    }
    case 'tutorial': return startOrganizeTutorial();
    default: return;
  }
  render();
  [...$('main').querySelectorAll('[data-organize]')].find(item => item.dataset.organize === action && item.dataset.value === value)?.focus({preventScroll:true});
});
