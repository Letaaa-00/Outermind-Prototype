'use strict';

const collectModes = [
  ['browser', 'Browser bookmark', 'Save a page or an image with a name and a reason.'],
  ['browser-link', 'Browser link', 'Save a URL from your browser with a name and a reason.'],
  ['phone', 'Import from phone', 'Bring photos, screenshots, and recordings into OuterMind.'],
  ['article', 'Article quote', 'Highlight a passage and keep its author and link.'],
  ['figma', 'Figma frames', 'Save selected frames and choose what to take from them.'],
  ['source', 'Connected source', 'Browse collections and choose the references you want to keep.'],
  ['downloads', 'Downloads', 'Review local files before bringing them into your library.'],
  ['notes', 'Class notes', 'Connect a class concept to references you already saved.'],
  ['chat', 'AI chat · Markdown', 'Save a chat handoff and its sources as a Markdown file.']
];

const sampleQuote = 'Handmade signs tell you a person is behind the stall. That is the warmth people come back for.';
const sampleNote = 'Triadic colours: three hues spaced evenly on the wheel. Often clash on paper but balance in use.';
const mobbinSamples = [
  ['Etsy', 'Marketplace checkout', 'Cart → Delivery → Payment', 'Marketplaces'],
  ['Airbnb', 'Reserve a stay', 'Dates → Review → Reserve', 'Travel'],
  ['DoorDash', 'Review an order', 'Bag → Address → Checkout', 'Food delivery'],
  ['Shop', 'Pay for an order', 'Bag → Shipping → Pay', 'Shopping'],
  ['Depop', 'Buy a listing', 'Listing → Delivery → Pay', 'Marketplaces'],
  ['Uber Eats', 'Complete an order', 'Basket → Review → Place order', 'Food delivery']
];
let collectMode = null;
let sourceBrowse = null;
let importReturn = null;
let importProvider = '';
let queuedFiles = [];
let agentResult = null;

const collectAsset = file => `<img class="collect-glyph" src="collect-assets/${file}" alt="">`;
const collectSubmit = label => `<button class="primary" type="submit">${label}</button>`;
const destinationName = moduleId => workspaceModules[moduleId][0];
const destinationPreview = moduleId => `<p class="import-destination">Destination <strong data-destination-preview>${escape(destinationName(moduleId))}</strong></p>`;
const projectField = moduleId => (moduleId ? destinationPreview(moduleId) : '') + (db.projects.length ? '<label>Project<select name="projectId"><option value="">Library only</option>' +
  db.projects.map(project => `<option value="${escape(project.id)}" ${project.id === projectId ? 'selected' : ''}>${escape(project.title)}</option>`).join('') + '</select></label>' : '');
const captureFields = (name, reason) => `<label>Name<input name="title" maxlength="120" required value="${escape(name)}"></label>
  <label>Why are you saving it?<textarea name="reason" required>${escape(reason)}</textarea></label>`;
const previewBar = (address, icon = '2e50c.svg') => `<header class="collect-window-bar"><span aria-hidden="true">${[1,2,3].map(() => collectAsset(icon)).join('')}</span><small>${escape(address)}</small></header>`;
const frame = (bar, body) => `<div class="collect-window">${bar}${body}</div>`;
const splitCapture = (preview, form) => `<div class="collect-split"><div class="collect-preview">${preview}</div><form class="collect-form stack">${form}</form></div>`;
const collectError = '<p class="collect-error" role="alert"></p>';

function browserCapture() {
  return frame(previewBar('Browser example'), splitCapture(
    `<div class="collect-cover"><div><span>MARKET IDENTITY</span><strong>Made for<br>the market.</strong></div>${collectAsset('d26bd.svg')}</div>
    <h2>Market identity</h2><p class="muted">Studio Ofuna · sample reference</p>`,
    `<h2>Save to OuterMind</h2><small>Browser capture preview</small>${captureFields('Market identity, Studio Ofuna', 'Hand-drawn stall icons and a warm cream background.')}
    <label>Page URL<input type="url" name="source" required value="https://studio-ofuna.com/work/market-identity"></label>
    <fieldset><legend>Save as</legend><label><input type="radio" name="capture" value="Image" checked> This image</label>
    <label><input type="radio" name="capture" value="Page archive"> Whole page (archive)</label></fieldset>
    ${projectField('references')}${collectError}${collectSubmit('Save to OuterMind')}`
  ));
}

function browserLinkCapture() {
  return `<form class="collect-downloads stack"><h2>Save a browser link</h2>
    <label>Reference URL<input type="url" name="source" required placeholder="https://"></label>
    ${captureFields('', '')}
    <label>Reference type${select('kind', 'Layout', ['Layout','Interface','Flow','Research','Ideation'])}</label>
    ${projectField('references')}
    <div class="row"><button type="button" data-collect-ui="sample-link">Use a sample link</button>${collectSubmit('Import link')}</div>${collectError}</form>`;
}

let phoneInviteId = '';
function newPhoneInvite() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  phoneInviteId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function phoneCodeContent() {
  const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const wifiPreview = local && window.outermindPhonePreviewUrl;
  const url = new URL(wifiPreview || './mobile-capture/index.html', document.baseURI);
  url.searchParams.set('capture', phoneInviteId);
  url.searchParams.set('folder', phoneFolder.key());
  let code = '';
  let previewFragment = '#scan';
  if (!local || wifiPreview) {
    const qr = qrcode(0, 'M');
    qr.addData(url.href);
    qr.make();
    code = qr.createSvgTag({scalable:true, title:'Scan to open the OuterMind folder invitation'});
    // Give the simulated camera these exact pixels. The QR itself links directly to the invitation.
    previewFragment += '=' + qr.createDataURL(4).split(',')[1];
  }
  return `<div class="phone-invite-code" id="phone-invite-code">${code || '<small>Open this desktop preview at its Wi-Fi address to scan a code.</small>'}</div>
    <div class="phone-invite-copy"><h2>Scan with your iPhone</h2>
      <p>Point Camera at the code and tap the invitation. Add the OuterMind folder to iCloud Drive, then save a photo, screenshot, or recording to its Inbox.</p>
      <div class="row"><a href="${escape(url.href + previewFragment)}" target="_blank" rel="noopener">Open phone preview ↗</a>
      ${code ? '<button type="button" data-collect-ui="new-phone-code">New QR code</button>' : ''}</div></div>`;
}

let phoneRefresh;
function refreshPhoneInbox(feedback=false) {
  if (phoneRefresh) return phoneRefresh;
  phoneRefresh = (async () => {
    await window.outermindPhonePreviewReady;
    const folder = phoneFolder.key();
    const items = await phoneFolder.list();
    const existing = new Set(db.refs.map(ref => ref.id));
    const records = [];
    for (const item of items) {
      const phoneEntry = 'phone-' + folder + '-' + item.id;
      if (existing.has(phoneEntry)) continue;
      const image = ['Photo','Image','Screenshot'].includes(item.kind);
      records.push({phoneEntry, title:item.name, fileName:item.name, kind:image?'Image':item.kind,
        source:'Phone inbox', sourceUrl:item.sourceUrl, credit:item.origin, capture:item.kind, text:item.detail,
        reason:[item.origin,item.duration].filter(Boolean).join(' · '),
        photo:image && item.thumbnail ? item.thumbnail : undefined});
    }
    if (records.length) {
      if (!storeCollected(records,'',{mode:'phone',provider:'',stayInCollect:true})) throw new Error('Storage full');
      if (page==='Modules' || (page==='Collect' && collectMode==='phone')) render();
    } else if (feedback) show('Phone inbox is up to date.');
  })().catch(() => {
    if (feedback) show('Could not refresh the phone inbox. Check your connection and try again.');
  }).finally(() => { phoneRefresh = null; });
  return phoneRefresh;
}
window.addEventListener('DOMContentLoaded', () => { void refreshPhoneInbox(); });

function phoneCapture() {
  const arrivals = db.refs.filter(ref => ref.phoneEntry);
  const files = arrivals.map(ref => `<div class="phone-arrival-row"><button type="button" class="phone-arrival" data-action="inspect" data-value="${escape(ref.id)}">
    ${ref.photo ? '<img alt="" src="' + escape(ref.photo) + '">' : '<span aria-hidden="true">▤</span>'}
    <span><strong>${escape(ref.title)}</strong><small>${escape(ref.credit)} · ${escape(destinationName(ref.moduleId))}</small></span></button>${collectSourceLink(referenceWebUrl(ref), true)}</div>`).join('');
  return `<section id="phone-invitation" class="phone-invitation collect-downloads" aria-label="Phone folder invitation">${phoneCodeContent()}</section>
    <section class="collect-downloads stack"><div class="import-section-heading"><h2>Phone inbox</h2>
      <button type="button" data-collect-ui="refresh-phone">Refresh phone inbox</button></div>
    <p class="muted">${arrivals.length ? 'These files are in your Library.' : 'Save a file to OuterMind / Inbox on your phone, then refresh to see it in your Library.'}</p>${files}</section>
    <details class="phone-sample"><summary>Try a sample capture</summary><form class="collect-downloads stack">
    <label class="collect-file-row"><input type="checkbox" name="phoneCapture" checked><span class="collect-file-icon" aria-hidden="true">▯</span>
      <strong>Weekend market wayfinding</strong><small>Sample phone capture</small></label>
    ${projectField('references')}${collectError}<div class="row right">${collectSubmit('Import capture')}</div></form></details>`;
}

function articleCapture() {
  return frame(previewBar('Article example'), splitCapture(
    `<article class="collect-article"><h2>Why markets feel warm</h2><p class="muted">A. Writer · Substack · Nov 3</p>
    <p>People remember small details about a market long after the visit.</p><blockquote id="collect-quote">${sampleQuote}</blockquote>
    <p>Highlight any part of the quote to capture just that passage.</p></article>`,
    `<h2>Save quote</h2><label>Quote<textarea name="quote" required>${sampleQuote}</textarea></label>
    <button type="button" data-collect-ui="quote">Use highlighted text</button>
    <label>Author<input name="credit" required value="A. Writer · Substack"></label>
    <label>Article URL<input type="url" name="source" required value="https://someone.substack.com/p/why-markets-feel-warm"></label>
    ${projectField('research')}${collectError}${collectSubmit('Save quote')}`
  ));
}

function figmaCapture() {
  const names = ['Market sign', 'Stall directory', 'Vendor card', 'Market colors'];
  return frame(previewBar('Figma · Craft market v2'), `<form class="collect-split">
    <div class="collect-preview collect-frame-grid">${names.map((name, i) => `<label class="collect-frame">
    <input type="checkbox" name="frame" value="${name}" ${i < 2 ? 'checked' : ''}>
    <span class="collect-frame-art art-${i}">${collectAsset('40211.svg')}<b>${name}</b></span><strong>${name}</strong></label>`).join('')}</div>
    <div class="collect-form stack"><h2>OuterMind plugin</h2><small data-collect-count></small>
    ${captureFields('Market sign type tests', 'Keep the rounded slab for headings.')}
    <fieldset><legend>Take as</legend>${['Type','Layout','Palette'].map((kind, i) => `<label><input type="checkbox" name="part" value="${kind}" ${i !== 1 ? 'checked' : ''}> ${kind}</label>`).join('')}</fieldset>
    <small>Credit · Your file · Craft market v2</small>${projectField('references')}${collectError}${collectSubmit('Save frames')}</div></form>`);
}

const sourceBrands = {
  Mobbin:'mobbin.ico', Pinterest:'pinterest.svg', Figma:'figma.svg', Notion:'notion.svg',
  GitHub:'github.svg', Behance:'behance.svg', Linear:'linear.svg', 'Are.na':'arena.ico'
};
const sourceDescriptions = {
  Mobbin:'Saved screens and flows', Pinterest:'Saved pins and boards', Figma:'Saved frames and files',
  Notion:'Saved pages and notes', GitHub:'Saved repositories, issues, and pull requests',
  Behance:'Saved creative projects', Instagram:'Saved posts and collections', Linear:'Saved issues and projects', 'Are.na':'Saved blocks and channels'
};
const notionIdeationPage = 'https://app.notion.com/p/120606c289e5806882d1cf9175be05b0';
const sourceSamples = {
  Instagram: [
    ['Saved', 'Saved posts', 'Hand-lettered shop sign', 'Saved post', 'Sample saved post for the workspace.', 'Photography'],
    ['Saved', 'Saved posts', 'Packaging details', 'Saved post', 'Sample saved post for the workspace.', 'Photography'],
    ['Collections', 'Type and signage', 'Painted storefront lettering', 'Saved collection', 'Sample saved post for the workspace.', 'Photography']
  ],
  GitHub: [
    ['Repositories', 'Craft market', 'Market storefront', 'Craft Market Studio', 'Reference architecture for the storefront prototype.', 'Code'],
    ['Repositories', 'UI patterns', 'Accessible checkout examples', 'Design Engineering', 'Patterns for validation and keyboard navigation.', 'Code'],
    ['Issues', 'Craft market', 'Clarify pickup instructions', 'Market storefront · #24', 'Discussion of pickup instructions before checkout.', 'Note'],
    ['Pull requests', 'Craft market', 'Add the stall directory', 'Market storefront · #31', 'An example of a browse-first directory.', 'Code']
  ],
  Pinterest: [
    ['Pins', 'Market identity', 'Hand-painted market signs', 'Studio collection', 'Lettering and color references for local shops.', 'Type'],
    ['Pins', 'Market identity', 'Warm paper and ink', 'Studio collection', 'Neutral textures and print details.', 'Texture'],
    ['Pins', 'Wayfinding', 'Weekend market maps', 'Field collection', 'Orientation and route examples.', 'Layout'],
    ['Boards', 'Market identity', 'Independent market branding', 'Inspiration board', 'Visual identity references for small retailers.', 'Illustration']
  ],
  Figma: [
    ['Frames', 'Craft market v2', 'Stall directory', 'Craft Market Studio', 'Directory layout and navigation.', 'Layout'],
    ['Frames', 'Craft market v2', 'Vendor card', 'Craft Market Studio', 'Card patterns for busy market listings.', 'Layout'],
    ['Frames', 'Visual studies', 'Market colors', 'Craft Market Studio', 'Contrast and color pairings for vendor labels.', 'Palette'],
    ['Files', 'Craft market v2', 'Market storefront explorations', 'Craft Market Studio', 'Early layouts for browse and checkout.', 'Layout']
  ],
  Notion: [
    ['Pages', 'Sprint research', 'Market visit observations', 'Design research', 'Notes on how shoppers orient themselves.', 'Research'],
    ['Pages', 'Sprint research', 'Seller interviews', 'Design research', 'Collected questions and themes from interviews.', 'Research'],
    ['Pages', 'Ideation', 'Ways to surface stall availability', 'Concept notes', 'Compare a map overlay with an availability filter.', 'Ideation'],
    ['Pages', 'Class notes', 'Colour theory · week 6', 'Class notes', 'Notes on triadic colors and contrast.', 'Note'],
    ['Databases', 'Sprint research', 'Research sources', 'Design research', 'An index of reference material for the sprint.', 'Note'],
    ['Pages', 'Ideation', 'Ideation 1 · Social impact', 'Ideation notebook', 'Design a business model that creates social impact.', 'Ideation', notionIdeationPage],
    ['Pages', 'Ideation', 'Ideation 2 · The power of story', 'Ideation notebook', 'Explore how storytelling can communicate a design idea.', 'Ideation', notionIdeationPage],
    ['Pages', 'Ideation', 'Ideation 3 · Personalization', 'Ideation notebook', 'Explore how personalization can make an experience feel magical.', 'Ideation', notionIdeationPage],
    ['Pages', 'Ideation', 'Ideation 4 · Start with a client', 'Ideation notebook', 'Use a specific client’s needs to guide business, technology, and design decisions.', 'Ideation', notionIdeationPage]
  ],
  Behance: [
    ['Projects', 'Market identity', 'Neighborhood market identity', 'Studio collection', 'A visual system for market signage and print.', 'Illustration'],
    ['Projects', 'Market identity', 'Local food packaging', 'Studio collection', 'Packaging ideas for small food vendors.', 'Illustration'],
    ['Projects', 'Editorial layouts', 'Independent food guide', 'Editorial collection', 'Typography and page structure for a food guide.', 'Layout']
  ],
  Linear: [
    ['Issues', 'Market storefront', 'Support keyboard navigation at checkout', 'Design Engineering', 'Acceptance notes for the checkout path.', 'Note'],
    ['Issues', 'Market storefront', 'Review directory labels', 'Design Engineering', 'Naming and empty-state decisions for discovery.', 'Note'],
    ['Projects', 'Research', 'Vendor onboarding study', 'Design research', 'Research plan for the vendor setup experience.', 'Note']
  ],
  'Are.na': [
    ['Blocks', 'Market material', 'Paper stock and printing', 'Material studies', 'Notes on texture and ink.', 'Texture'],
    ['Blocks', 'Market material', 'Local stall signs', 'Material studies', 'Field examples of signs and display lettering.', 'Type'],
    ['Channels', 'Wayfinding', 'Navigation and place', 'Research collection', 'A channel with maps and wayfinding references.', 'Layout']
  ]
};

function sourceIcon(name) {
  const line = {Pinterest:'pinterest', Notion:'notion', Mobbin:'grid', Instagram:'instagram'}[name];
  if (line && typeof importIcons !== 'undefined') return importIcons[line];
  const file = Object.hasOwn(sourceBrands, name) ? sourceBrands[name] : null;
  return file ? `<img src="onboarding-assets/brands/${file}" alt="">` : '<span aria-hidden="true">◇</span>';
}

function sourceLibrary(provider) {
  const normalized = Object.keys(sourceBrands).find(name => name.toLowerCase() === provider.toLowerCase()) || provider;
  if (isMobbin(normalized)) {
    return {name:'Mobbin', categories:['Mobile','Web','Sites'], entries:mobbinSamples.map((row, index) => ({
      key:row[0], category:index === 3 ? 'Web' : 'Mobile', subtitle:row[0], record:mobbinRecord(row)
    }))};
  }
  const rows = Object.hasOwn(sourceSamples, normalized) ? sourceSamples[normalized] : [
    ['References', 'Saved collection', 'Project references', 'Saved collection', 'Sample reference for the workspace.', 'Note'],
    ['References', 'Saved collection', 'Design notes', 'Saved collection', 'Sample notes for the workspace.', 'Note']
  ];
  return {name:normalized, categories:[...new Set(rows.map(row => row[0]))], entries:rows.map(([category, collection, title, subtitle, reason, kind, sourceUrl], index) => ({
    key:String(index), category, subtitle, record:{title, reason, collection, kind, source:normalized, sourceUrl, credit:`${normalized} · ${subtitle}`, capture:'MCP import demo'}
  }))};
}

function sourceCapture() {
  const {name, categories, entries} = sourceLibrary(importProvider);
  const {category, collection, query, selected} = sourceBrowse;
  const mobbin = isMobbin(name);
  const visibleCategory = entries.filter(item => item.category === category);
  const folders = [...new Set(visibleCategory.map(item => item.record.collection))];
  const terms = query.toLowerCase().split(/[,\s]+/).filter(Boolean);
  const matches = visibleCategory.filter(({record, subtitle}) =>
    (!collection || record.collection === collection) &&
    terms.every(term => [record.title, record.reason, record.collection, subtitle].join(' ').toLowerCase().includes(term)));
  return `<form class="collect-split collect-data-view source-browser"><div class="collect-preview stack">
    <div><h2>Saved collections</h2><p class="muted">Sample content from ${escape(name)}</p></div>
    <div class="source-categories" role="group" aria-label="${escape(name)} content type">${categories.map(label => `<button type="button" data-source-category="${escape(label)}" aria-pressed="${label === category}">${escape(label)}</button>`).join('')}</div>
    ${folders.length ? `<div class="source-folders" role="group" aria-label="Collections"><button type="button" data-source-folder="" aria-pressed="${!collection}"><span aria-hidden="true">▤</span><strong>All collections</strong><small>${visibleCategory.length} saved</small></button>${folders.map(folder => `<button type="button" data-source-folder="${escape(folder)}" aria-pressed="${folder === collection}"><span aria-hidden="true">▤</span><strong>${escape(folder)}</strong><small>${visibleCategory.filter(item => item.record.collection === folder).length} saved</small></button>`).join('')}</div>` : ''}
    <div class="collect-search"><input type="search" name="sourceQuery" aria-label="Search ${escape(name)}" placeholder="Search saved items" value="${escape(query)}">
    <button type="button" data-collect-ui="source-search">Search</button></div>
    <div class="source-results-heading"><h2 id="source-results-title" tabindex="-1">${escape(collection || 'All saved')}</h2><button type="button" data-collect-ui="select-source" ${matches.length ? '' : 'disabled'}>Select all</button></div><div id="source-options" class="collect-frame-grid source-entries">${matches.map(({key, record, subtitle}) => `<label class="collect-frame">
      <input type="checkbox" name="sourceItem" value="${escape(key)}" ${selected.has(key) ? 'checked' : ''}>
      <span class="collect-screen-check" aria-hidden="true">${collectAsset('4e057.svg')}</span>
      ${organizeArt(record)}
      <strong>${escape(record.title)}</strong><small>${escape(subtitle)}</small><span class="import-file-destination">${escape(destinationName(moduleForReference(record)))}</span></label>`).join('') || '<p class="muted">No saved items match this view.</p>'}</div></div>
    <div class="collect-form stack" id="source-import-summary"><h2>Import selection</h2><div class="row source-selection"><small data-collect-count aria-live="polite"></small><button type="button" data-collect-ui="clear-source" ${selected.size ? '' : 'disabled'}>Clear</button></div>
    <p class="muted">Items are filed by content type. Source and collection details stay with each item.</p>
    ${projectField(mobbin ? 'flows' : '')}${collectError}${collectSubmit('Import selected')}</div></form>`;
}

const downloadSamples = [
  {title:'market-poster-ref.jpg', kind:'Image'},
  {title:'stall-icons.svg', kind:'Illustration'},
  {title:'font-specimen.pdf', kind:'Type'},
  {title:'invoice_1123.pdf', kind:'Note', skipped:true},
  {title:'loom-close-up.heic', kind:'Texture'},
  {title:'screen-rec.mov', kind:'Motion'},
  {title:'vendor-interviews.txt', kind:'Research'},
  {title:'pickup-ideation.txt', kind:'Ideation'},
  {title:'SKILL.md', kind:'Skill', fileName:'SKILL.md'},
  {title:'handoff-checklist.md', kind:'Markdown', fileName:'handoff-checklist.md'}
];

function downloadRows() {
  return queuedFiles.length ? queuedFiles.map(file => ({title:file.name, kind:localReferenceKind(file), fileName:file.name})) : downloadSamples;
}

function downloadsCapture() {
  const rows = downloadRows();
  return `<form class="collect-downloads stack"><div class="row"><h2>Review local files</h2><label class="collect-local-picker">Choose local files<input type="file" name="files" multiple></label></div>
    <p class="muted">${queuedFiles.length ? 'Review the destination beside each file and select what to import.' : 'Try the sample files, or choose your own. Skill and Markdown files are filed in Skills.'}</p>
    ${rows.map((record, i) => `<label class="collect-file-row"><input type="checkbox" name="download" value="${i}" ${(queuedFiles.length || i === 0) && !record.skipped ? 'checked' : ''} ${record.skipped ? 'disabled' : ''}>
    <span class="collect-file-icon" aria-hidden="true">⇩</span><strong>${escape(record.title)}</strong><span class="import-file-meta"><small>${escape(record.kind)}</small>${record.skipped ? '' : `<span class="import-file-destination">${escape(destinationName(moduleForReference(record)))}</span>`}</span></label>`).join('')}
    ${projectField()}${collectError}<div class="row right">${collectSubmit('Import selected')}</div></form>`;
}

function notesCapture() {
  const references = db.refs.filter(ref => ref.moduleId === 'references').slice(0, 3);
  return frame(previewBar('Notion · Colour theory, week 6'), splitCapture(
    `<article class="collect-article"><h2>Colour theory · week 6</h2><blockquote>${sampleNote}</blockquote><div class="collect-color-study">${collectAsset('1147f.svg')}${collectAsset('b624f.svg')}</div></article>`,
    `<h2>Related references</h2><p class="muted">Suggested matches for “triadic”</p>
    ${references.map(ref => `<label class="collect-file-row"><input type="checkbox" name="link" value="${escape(ref.id)}" checked><strong>${escape(ref.title)}</strong></label>`).join('')}
    ${projectField('research')}${collectError}${collectSubmit('Link selected references')}`
  ));
}

const isMobbin = name => name.toLowerCase() === 'mobbin';

function agentImportPrompt(source) {
  return `Import one saved reference from ${source} into the appropriate OuterMind folder. Keep the original links, credits, and notes.`;
}

function agentCapture() {
  const sources = workspaceSetup().sources;
  if (!sources.length) return '<div class="panel stack"><p>Connect a source before asking your agent to import from it.</p><button type="button" data-import-shortcut="sources">Back to import sources</button></div>';
  const agent = escape(importProvider);
  const brand = importProvider.toLowerCase() === 'codex' ? '<img src="onboarding-assets/brands/codex.svg" alt="">' : '';
  return `<section class="agent-simulation" aria-label="${agent} demo">
    <header>${brand}<strong>${agent}</strong><small>Import demo</small></header>
    <div class="agent-conversation stack">
      <label>Connected source<select id="agent-import-source" ${agentResult ? 'disabled' : ''}>${sources.map(name => `<option ${agentResult?.source === name ? 'selected' : ''}>${escape(name)}</option>`).join('')}</select></label>
      <div id="agent-transcript" aria-live="polite">${agentResult ? `<p class="agent-user-message">${escape(agentResult.request)}</p><p class="agent-response"><strong>${agent}</strong> Imported <b>${escape(agentResult.ref.title)}</b> into ${escape(workspaceModules[agentResult.moduleId]?.[0] || 'All references')}.</p>` : '<p class="muted">Review the request below, then run a sample import.</p>'}</div>
      ${agentResult ? `<div class="row right"><button type="button" data-import-shortcut="agent-result">View imported reference</button></div>` :
        `<div class="agent-composer stack"><label>Request<textarea id="agent-import-prompt" rows="3">${escape(agentImportPrompt(sources[0]))}</textarea></label><div class="row right"><button class="primary" type="button" data-import-shortcut="run-agent">Run import</button></div></div>`}
    </div></section>`;
}

function chatCapture() {
  if (importProvider) return agentCapture();
  const refs = db.refs.slice(0, 12);
  return frame(previewBar('Agent chat · MCP handoff preview'), `<form class="collect-split">
    <div class="collect-preview stack"><p class="collect-message">Save these references and my notes to my Craft market project.</p>
    <div class="panel stack"><small>OuterMind · save_to_project · demo</small><label>Markdown file name<input name="title" required value="craft-market-notes.md"></label>
    <label>Chat notes<textarea name="notes" required>Use hand-drawn stall icons and a warm palette for the market app.</textarea></label></div></div>
    <div class="collect-form stack"><h2>Include references</h2>
    ${refs.map((ref,i) => `<label class="collect-check"><input type="checkbox" name="link" value="${escape(ref.id)}" ${i < 3 ? 'checked' : ''}> ${escape(ref.title)}</label>`).join('')}
    ${projectField('skills')}${collectError}${collectSubmit('Save Markdown to project')}</div></form>`);
}

const captureViews = {
  browser: browserCapture, 'browser-link': browserLinkCapture, phone: phoneCapture, article: articleCapture, figma: figmaCapture, source: sourceCapture,
  downloads: downloadsCapture, notes: notesCapture, chat: chatCapture
};

function connectedTools(setup) {
  const names = [...new Set([...setup.sources, ...setup.agents])];
  return names.length ? '<div class="workspace-tool-list">' + names.map(name => {
    const logos = new Map([['Mobbin','mobbin.ico'],['Pinterest','pinterest.svg'],['Figma','figma.svg'],['Codex','codex.svg'],['Claude','claude.svg'],['Notion','notion.svg'],['Linear','linear.svg'],['GitHub','github.svg']]);
    const file = logos.get(name);
    const icon = file ? `<img src="onboarding-assets/brands/${file}" alt="">` : '<span aria-hidden="true">◇</span>';
    return `<span class="workspace-tool">${icon}${escape(name)}</span>`;
  }).join('') + '</div>' : '<p class="muted">No tools connected.</p>';
}

const importTutorialKey = 'outermind-import-tutorial-v2';
let importTutorialStep = 1;
let tutorialTimer;
let tutorialContext = '';
let tutorialAnchor = '';
let outlinedTutorialTarget = null;
const dismissedTips = new Set();
try {
  const savedStep = localStorage.getItem(importTutorialKey);
  if (savedStep !== null && /^[0-4]$/.test(savedStep)) importTutorialStep = Number(savedStep);
} catch {
  // Keep the current session usable when storage is unavailable.
}

function setImportTutorialStep(step) {
  importTutorialStep = step;
  try { localStorage.setItem(importTutorialKey, String(step)); } catch {}
}

function restartImportTutorial() {
  dismissedTips.clear();
  setImportTutorialStep(1);
}

function openImportSources(module = activeModule) {
  if (importTutorialStep === 1) setImportTutorialStep(2);
  importProvider = '';
  collectMode = null;
  go('Collect', module);
  window.scrollTo({top:0, behavior:'instant'});
  $('import-title').focus({preventScroll:true});
}

function tutorialTip() {
  const collect = page === 'Collect';
  const step = importTutorialStep;
  if (!step || $('om-workspace').hidden || $('search').value.trim() || (!collect && page !== 'Modules')) return null;

  if (step === 1) return {
    anchor:$('workspace-sidebar-content').hidden ? 'sidebar-toggle' : 'sidebar-import',
    title:'Start with Import', copy:'Open Import to find your connected sources and bring saved references into OuterMind.',
    action:'sources', label:'Open Import'
  };
  if (step === 2) {
    if (!collect) return {anchor:'sidebar-import', title:'Import from a source', copy:'Choose a connected source and import one item to continue.', action:'sources', label:'Open Import'};
    if (!collectMode) return {anchor:'first-connected-source', title:'Import one reference', copy:'Choose a connected source or add one. Then pick an item to import.', action:'hint', label:'Got it', focus:'.source-import-row'};
    if (collectMode === 'source') return {anchor:'source-options', title:'Choose what to import', copy:isMobbin(importProvider) ? 'Select saved screens and import them into Interface Flows.' : 'Select saved items and choose Import selected.', action:'hint', label:'Got it', focus:'[name=sourceItem]'};
    return null;
  }
  if (step === 3) {
    if (!collect) return {anchor:'sidebar-import', title:'Try another import', copy:'Your first reference is saved. Try a phone capture, browser link, or local file next.', action:'methods', label:'See methods'};
    if (!collectMode) return {anchor:'phone-import-option', title:'Import from your phone', copy:'Scan a QR code to open your OuterMind folder on iPhone. You can also try Browser link or Local files here.', action:'phone-code', label:'Show QR code'};
    if (collectMode === 'phone') return {anchor:'phone-invite-code', title:'Scan to start an import', copy:'Scan with Camera, then save an item to OuterMind / Inbox. Refresh the phone inbox here to see your item in the Library.', action:'hint', label:'Got it', focus:'[data-collect-ui=refresh-phone]'};
    const copy = {
      'browser-link':'Enter a URL or use a sample link, then choose Import link.',
      downloads:'Choose a file or keep the checked sample, then choose Import selected.',
      browser:'Review the capture and choose Save to OuterMind.'
    }[collectMode];
    if (copy) return {anchor:'tutorial-capture-control', title:'Import one more reference', copy, action:'hint', label:'Got it', focus:'.collect-flow input, .collect-flow button'};
    return null;
  }
  return {anchor:'sidebar-import', title:'Import tutorial complete', copy:'Find your imports in the library. Next, try organizing a reference.', action:'organize-start', label:'Explore Organize',skip:'done'};
}

function currentTutorialTarget() {
  if (tutorialAnchor !== 'tutorial-capture-control') return $(tutorialAnchor);
  const selector = {
    'browser-link':'[data-collect-ui=sample-link]',
    downloads:'[name=download]:not(:disabled)', browser:'[type=submit]'
  }[collectMode];
  const control = selector && document.querySelector('.collect-flow ' + selector);
  return control?.closest('label') || control || null;
}

function positionImportTutorial() {
  const panel = $('workspace-tutorial');
  const anchor = panel.hidden ? null : currentTutorialTarget();
  if (outlinedTutorialTarget !== anchor) {
    outlinedTutorialTarget?.classList.remove('tutorial-target');
    anchor?.classList.add('tutorial-target');
    outlinedTutorialTarget = anchor;
  }
  if (!anchor) { panel.style.visibility = 'hidden'; return; }
  const target = anchor.getBoundingClientRect();
  const card = panel.querySelector('.import-tutorial-card');
  const marker = panel.querySelector('.tutorial-marker');
  const {offsetWidth:width, offsetHeight:height} = card;
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = window.innerHeight;
  const margin = 12;
  const gap = 24;
  const onScreen = target.width && target.height && target.bottom > margin && target.top < viewportHeight - margin;
  panel.style.visibility = onScreen ? '' : 'hidden';
  if (!onScreen) return;
  const clamp = (value, max) => Math.max(margin, Math.min(value, max - margin));
  const centerX = (Math.max(0, target.left) + Math.min(viewportWidth, target.right)) / 2;
  const centerY = (Math.max(0, target.top) + Math.min(viewportHeight, target.bottom)) / 2;
  const libraryHeading = anchor.id === 'sidebar-import' ? document.querySelector('#main .heading')?.getBoundingClientRect() : null;
  const headingBottom = libraryHeading && libraryHeading.left >= target.right && libraryHeading.top < centerY + height ? libraryHeading.bottom + 6 : 0;
  const sideY = clamp(Math.max(centerY - 26, headingBottom), viewportHeight - height);
  const sideMarkY = Math.min(target.bottom - 4, Math.max(centerY, sideY + 12));
  const sideX = clamp(centerX - 24, viewportWidth - width);
  const right = [target.right + gap, sideY, target.right + 10, sideMarkY];
  const left = [target.left - gap - width, sideY, target.left - 10, sideMarkY];
  const below = [sideX, target.bottom + gap, centerX, target.bottom + 10];
  const above = [sideX, target.top - gap - height, centerX, target.top - 10];
  const fits = ([x, y]) => x >= margin && x + width <= viewportWidth - margin && y >= margin && y + height <= viewportHeight - margin;
  const nearBottom = ['import-method-options','first-connected-source','library-mode-switch','board-add','board-connect','board-text','board-composer','board-save-logic'].includes(anchor.id);
  const candidates = nearBottom ? [right, above, left, below] : [right, left, below, above];
  const [x, y, markX, markY] = candidates.find(fits) || [
    clamp(target.left, viewportWidth - width), clamp(target.bottom + gap, viewportHeight - height), centerX, target.bottom + 10
  ];
  card.style.left = x + 'px';
  card.style.top = y + 'px';
  marker.style.left = clamp(markX, viewportWidth) + 'px';
  marker.style.top = clamp(markY, viewportHeight) + 'px';
}

function renderImportTutorial() {
  const panel = $('workspace-tutorial');
  const tip = organizeTutorialTip() || tutorialTip();
  if (['sidebar-import','workspace-modules'].includes(tip?.anchor) && $('workspace-sidebar-content').hidden) tip.anchor = 'sidebar-toggle';
  const context = tip ? [tip.total || 3,tip.step || importTutorialStep,page,activeModule,collectMode,importProvider,tip.anchor].join('|') : '';
  if (context === tutorialContext) {
    positionImportTutorial();
    return;
  }
  clearTimeout(tutorialTimer);
  tutorialContext = context;
  panel.hidden = true;
  panel.innerHTML = '';
  positionImportTutorial();
  if (!tip || dismissedTips.has(context)) return;
  tutorialAnchor = tip.anchor;
  tutorialTimer = setTimeout(() => {
    const tipAnchor = currentTutorialTarget();
    if ($('om-workspace').hidden || !tipAnchor) return;
    const skipAction = tip.skip || 'done';
    const skipLabel = tip.step ? 'Skip tutorial' : importTutorialStep === 3 ? 'Finish with one import' : importTutorialStep === 4 ? 'Done' : 'Skip tutorial';
    const secondary = tip.step === tip.total && tip.step && !tip.allowSkip ? '' : `<button type="button" data-import-shortcut="${skipAction}">${skipLabel}</button>`;
    const progress = tip.step ? tip.step + ' of ' + tip.total : importTutorialStep < 4 ? importTutorialStep + ' of 3' : '';
    panel.innerHTML = `<span class="tutorial-marker" aria-hidden="true"></span><div class="import-tutorial-card" role="group" aria-labelledby="import-tip-title">
      <h2 id="import-tip-title">${tip.title}</h2><p>${tip.copy}</p>
      <div class="import-tutorial-footer">${progress ? '<small>' + progress + '</small>' : ''}<div class="row">${secondary}
      <button type="button" class="tutorial-primary" data-import-shortcut="${tip.action}" data-focus="${tip.focus || ''}">${tip.label}</button></div></div></div>`;
    panel.hidden = false;
    const rect = tipAnchor.getBoundingClientRect();
    if (rect.bottom < 8 || rect.top > window.innerHeight - 8) tipAnchor.scrollIntoView({block:'nearest',behavior:'instant'});
    positionImportTutorial();
  }, 1000);
}

function dismissCurrentTip(selector) {
  dismissedTips.add(tutorialContext);
  const panel = $('workspace-tutorial');
  panel.hidden = true;
  positionImportTutorial();
  (selector ? document.querySelector(selector) : currentTutorialTarget())?.focus({preventScroll:true});
}

window.addEventListener('resize', positionImportTutorial);
window.addEventListener('scroll', positionImportTutorial, true);

function moduleEmptyState(module = '') {
  const destination = workspaceModules[module]?.[0];
  return `<section class="import-start module-empty-state" aria-labelledby="import-title">
    <h2 id="import-title">${destination ? escape(destination) + ' is empty' : 'No references yet'}</h2>
    <p class="muted">Use Import to bring in your first reference.</p></section>`;
}

const importIcon = d => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const importIcons = {
  phone: importIcon('<rect x="6" y="2.5" width="8" height="15" rx="2"/><path d="M9 14.5h2"/>'),
  link: importIcon('<path d="M8 12l4-4M9 6.5h4.5V11"/><path d="M13 13.5v1a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 4 14.5v-6A1.5 1.5 0 0 1 5.5 7h1"/>'),
  download: importIcon('<path d="M10 3.5v9M6.5 9.5 10 13l3.5-3.5"/><path d="M4 15.5h12"/>'),
  agent: importIcon('<path d="M10 3.5l1.4 4.1 4.1 1.4-4.1 1.4L10 14.5l-1.4-4.1L4.5 9l4.1-1.4z"/>'),
  browser: importIcon('<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 8h14"/>'),
  figma: importIcon('<path d="M10 3.5 16.5 10 10 16.5 3.5 10z"/>'),
  grid: importIcon('<rect x="3.5" y="3.5" width="5" height="5" rx="1"/><rect x="11.5" y="3.5" width="5" height="5" rx="1"/><rect x="3.5" y="11.5" width="5" height="5" rx="1"/><rect x="11.5" y="11.5" width="5" height="5" rx="1"/>'),
  quote: importIcon('<path d="M4 15.5V11a4 4 0 0 1 4-4M11 15.5V11a4 4 0 0 1 4-4"/>'),
  note: importIcon('<path d="M4.5 5.5h11M4.5 10h11M4.5 14.5h7"/>'),
  plus: importIcon('<path d="M10 4.5v11M4.5 10h11"/>'),
  pinterest: importIcon('<circle cx="10" cy="10" r="6.5"/><path d="M9.2 14.8l1.5-6M8 11.4c-.7-1.9.4-3.7 2.3-3.7 1.6 0 2.5 1.1 2.2 2.6-.2 1.2-1 2-1.9 1.8"/>'),
  instagram: importIcon('<rect x="3.5" y="3.5" width="13" height="13" rx="4"/><circle cx="10" cy="10" r="3"/><circle cx="13.8" cy="6.2" r=".4"/>'),
  notion: importIcon('<rect x="3.5" y="3.5" width="13" height="13" rx="2"/><path d="M7.5 13.5v-7l5 7v-7"/>')
};

function importStart() {
  const setup = workspaceSetup();
  const agent = setup.agents.find(name => name.toLowerCase() === 'codex') || setup.agents[0];
  // Pinterest and Notion are real imports (sources.js), so their demo rows are left out.
  const realSources = typeof realSourceRows === 'function' ? ['pinterest', 'notion'] : [];
  const sources = [...new Map([...(setup.sources.some(isMobbin) ? [] : ['Mobbin']), ...setup.sources, 'Instagram'].filter(name => !realSources.includes(name.toLowerCase())).map(name => [name.toLowerCase(), name])).values()];
  const connected = sources.map((provider, index) => {
    const {name} = sourceLibrary(provider);
    const description = Object.hasOwn(sourceDescriptions, name) ? sourceDescriptions[name] : 'Saved items and collections';
    return sourceImportButton('source', sourceIcon(name), name, description, provider, index === 0);
  }).join('');
  const methods = [
    ['phone', importIcons.phone, 'Phone', 'Scan a QR code to import from your iPhone.'],
    ['browser-link', importIcons.link, 'Browser link', 'Save a URL with a name and a reason.'],
    ['downloads', importIcons.download, 'Local files', 'Review files from your computer before importing.'],
    ['chat', agent?.toLowerCase() === 'codex' ? '<img src="onboarding-assets/brands/codex.svg" alt="">' : importIcons.agent, agent || 'AI agent', agent ? 'Run a sample import from a connected source.' : 'Save a chat handoff and its credits as Markdown.', agent || '']
  ];
  return `<section class="import-start import-directory" aria-labelledby="import-title">
    <div class="import-section-heading"><h1 id="import-title" tabindex="-1">Import</h1>${button('+ Add source', 'add-import-source')}</div>
    <section class="import-group" aria-labelledby="connected-import-title">
      <div class="import-section-heading"><h2 id="connected-import-title">Connected sources</h2></div>
      <div class="connected-source-grid">${typeof realSourceRows === 'function' ? realSourceRows() : ''}${connected || sourceImportButton('source', sourceIcon('Mobbin'), 'Mobbin', 'Saved screens and flows', 'Mobbin', true)}</div>
    </section>
    ${typeof syncedSourceList === 'function' ? syncedSourceList() : ''}
    <section class="import-group" aria-labelledby="import-methods-title">
      <h2 id="import-methods-title" tabindex="-1">Other ways to import</h2>
      <div id="import-method-options" class="connected-source-grid">${methods.map(([mode, icon, name, description, provider]) => sourceImportButton(mode, icon, name, description, provider)).join('')}</div>
    </section>
</section>`;
}

function sourceImportButton(mode, icon, name, description, provider = '', firstSource = false) {
  const id = firstSource ? 'first-connected-source' : mode === 'phone' ? 'phone-import-option' : '';
  return `<button class="source-import-row" type="button" ${id ? 'id="' + id + '"' : ''} data-collect-mode="${mode}" data-import-provider="${escape(provider)}" aria-label="Import from ${escape(name)}">
    <span class="source-mark" aria-hidden="true">${icon}</span><span class="source-copy"><strong>${escape(name)}</strong><small>${escape(description)}</small></span><span class="source-import-label" aria-hidden="true">Import</span></button>`;
}

function importChoice(mode, icon, title, copy, provider = '') {
  return `<button type="button" data-collect-mode="${mode}" data-import-provider="${escape(provider)}"><span aria-hidden="true">${icon}</span><strong>${title}</strong><small>${copy}</small></button>`;
}

function collectView() {
  if (!collectMode) return importStart();
  const [, label, description] = collectModes.find(([key]) => key === collectMode);
  const source = collectMode === 'source' ? sourceLibrary(importProvider).name : importProvider;
  const name = source ? 'Import from ' + escape(source) : label;
  const copy = collectMode === 'chat' && importProvider ? 'Review a request and run a sample import from a connected source.' : description;
  return `<button class="back-link import-back" type="button" data-import-shortcut="back"><svg class="back-arrow" width="11" height="8" viewBox="0 0 11 8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H1.5M4.2 1.3 1.5 4l2.7 2.7"/></svg><span>Import</span></button>
    <div class="heading"><div><h1 id="capture-title" tabindex="-1">${name}</h1><p class="muted">${copy}</p></div></div>
    <section class="collect-flow" aria-labelledby="capture-title">${captureViews[collectMode]()}</section>`;
}

function storeCollected(records, projectId, {mode = collectMode, provider = importProvider, stayInCollect = false} = {}) {
  const isSource = mode === 'source' || !!provider;
  const collectedAt = new Date().toISOString();
  const imported = records.map(record => {
    const previewKey = samplePreviewKey(record);
    const sourceUrl = record.phoneEntry ? referenceWebUrl(record) : record.sourceUrl;
    return {...record, ...(sourceUrl ? {sourceUrl} : {}), ...(Object.hasOwn(referencePreviews,previewKey) ? {previewKey} : {}),
      id:record.phoneEntry || uid(), projectId, moduleId:moduleForReference(record), collectedAt};
  });
  const previous = db.refs;
  db.refs = [...imported, ...previous];
  if (!save()) {
    db.refs = previous;
    return null;
  }
  if (importTutorialStep === 2 && isSource) setImportTutorialStep(3);
  else if (importTutorialStep === 3 && ['phone', 'browser-link', 'browser', 'downloads'].includes(mode) && !isSource) setImportTutorialStep(4);

  const folders = [...new Set(imported.map(ref => ref.moduleId))];
  if (!stayInCollect) {
    moduleView = 'Module';
    resetOrganizeBrowse();
    go('Modules', folders.length === 1 ? folders[0] : '');
  }
  const names = new Intl.ListFormat('en').format(folders.map(destinationName));
  show(`Imported ${imported.length === 1 ? '1 reference' : imported.length + ' references'} into ${names}.`);
  return imported;
}

function webUrl(source) {
  try {
    const url = new URL(source);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function referenceWebUrl(ref) {
  const explicit = webUrl(ref.sourceUrl) || webUrl(ref.source);
  if (explicit) return explicit;
  for (const text of [ref.source, ref.text, ref.reason]) {
    if (typeof text !== 'string') continue;
    for (const match of text.matchAll(/https?:\/\/[^\s<>"'\x60]+/gi)) {
      let candidate = match[0].replace(/[.,;:!?，。；！？]+$/u, '');
      // Remove a prose or Markdown wrapper and keep balanced parentheses in the URL.
      while (candidate.endsWith(')') && candidate.split(')').length > candidate.split('(').length) candidate = candidate.slice(0, -1);
      const url = webUrl(candidate);
      if (url) return url;
    }
  }
  return '';
}

function collectSourceLink(source, compact=false) {
  const href = webUrl(source);
  if (!href) return '';
  const url = new URL(href);
  const address = compact ? url.hostname.replace(/^www\./, '') : href;
  return '<p class="reference-source-link"><a href="'+escape(href)+'" title="'+escape(href)+'" target="_blank" rel="noopener noreferrer"><span>Open source ↗</span><small>'+escape(address)+'</small></a></p>';
}

function downloadCollected(record) {
  if (!record?.fileName) return;
  const link = document.createElement('a');
  const url = record.fileData || URL.createObjectURL(new Blob([record.text], {type:'text/markdown'}));
  link.href = url;
  link.download = record.fileName;
  link.click();
  if (!record.fileData) setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readCollectedFile(file) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function mobbinRecord(row) {
  const [app, title, reason, collection] = row;
  return {title, reason, collection, source:'Mobbin', credit:`Mobbin · ${app}`, kind:'Flow', capture:'Mobbin flow'};
}

async function captureRecords(form, mode, provider) {
  const value = name => String(form.get(name) ?? '').trim();
  const selected = form.getAll('link').map(id => db.refs.find(ref => ref.id === id)).filter(Boolean);
  if (mode === 'browser' || mode === 'browser-link') {
    if (mode === 'browser-link') {
      if (!value('title') || !value('reason') || !collectSourceLink(value('source'))) throw new Error('Enter an HTTP or HTTPS link, a name, and a reason.');
      return [{title:value('title'), reason:value('reason'), source:value('source'), kind:value('kind') || 'Layout', capture:'Bookmark'}];
    }
    const capture = value('capture');
    const record = {title:value('title'), reason:value('reason'), source:value('source'), kind:capture === 'Image' ? 'Image' : 'Interface', capture, credit:'Studio Ofuna'};
    if (!record.title || !record.reason) throw new Error('Enter a name and reason.');
    if (capture === 'Page archive') {
      record.fileName = 'market-identity.html';
      const html = `<!doctype html><meta charset="utf-8"><title>${escape(record.title)}</title><h1>${escape(record.title)}</h1><p>${escape(record.reason)}</p><p>Source: ${escape(record.source)}</p>`;
      record.fileData = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
      record.text = 'Archive of the browser example.';
    } else {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 340"><rect width="640" height="340" fill="#eee0c9"/><text x="50" y="151" font-family="serif" font-size="57" fill="#25231f">Made for</text><text x="50" y="215" font-family="serif" font-size="57" fill="#25231f">the market.</text></svg>';
      record.fileName = 'market-identity.svg';
      record.fileData = 'data:image/svg+xml,' + encodeURIComponent(svg);
      record.photo = record.fileData;
    }
    return [record];
  }
  if (mode === 'phone') {
    if (!form.has('phoneCapture')) return [];
    return [{title:'Weekend market wayfinding', reason:'Keep the hand-lettered signage as a layout reference.', source:'Phone inbox', kind:'Image', capture:'Phone demo'}];
  }
  if (mode === 'article') {
    if (!value('quote') || !value('credit')) throw new Error('Enter a quote and author.');
    return [{title:'Why markets feel warm', reason:value('quote'), text:value('quote'), source:value('source'), kind:'Research', capture:'Article quote', credit:value('credit')}];
  }
  if (mode === 'figma') {
    const parts = form.getAll('part');
    if (!parts.length || !value('title') || !value('reason')) throw new Error('Enter a name and reason, then choose at least one part.');
    return form.getAll('frame').map(name => ({title:`${value('title')} · ${name}`, reason:value('reason'), source:'Figma · Craft market v2', credit:'Your file · Craft market v2', kind:parts[0], capture:'Figma frame', parts, text:'Selected frame: ' + name}));
  }
  if (mode === 'source') {
    return sourceLibrary(provider).entries.filter(item => sourceBrowse.selected.has(item.key)).map(item => item.record);
  }
  if (mode === 'downloads') {
    const rows = downloadRows();
    const selectedIndexes = form.getAll('download').map(Number).filter(index => rows[index] && !rows[index].skipped);
    const files = selectedIndexes.map(index => queuedFiles[index]).filter(Boolean);
    if (files.reduce((sum, file) => sum + file.size, 0) > 2000000) throw new Error('Select up to 2 MB of local files at a time.');
    return Promise.all(selectedIndexes.map(async index => {
      const file = queuedFiles[index];
      const {title, kind, fileName} = rows[index];
      const record = {
        title, kind, fileName, source:'Downloads', capture:'Local file',
        reason:file ? 'Imported from a selected local file.' : 'Imported from the sample Downloads queue.'
      };
      if (file) {
        record.fileData = await readCollectedFile(file);
        if (/^image\/(?:png|jpeg|webp|gif|avif|svg\+xml)$/.test(file.type)) record.photo = record.fileData;
        if (kind === 'Markdown' || (kind === 'Skill' && /\.md$/i.test(file.name))) record.text = await file.text();
      } else if (fileName) {
        record.text = sampleLocalDocuments[fileName];
      }
      return record;
    }));
  }
  if (mode === 'notes') {
    if (!selected.length) throw new Error('Choose at least one reference to link.');
    return [{title:'Colour theory · week 6', source:'Notion · Class notes', credit:'Class notes', reason:sampleNote, text:sampleNote, kind:'Research', capture:'Linked class note', linked:selected.map(ref => ref.id)}];
  }
  const notes = value('notes');
  const title = value('title');
  if (!title || !notes) throw new Error('Enter a file name and chat notes.');
  const fileName = /\.md$/i.test(title) ? title : title + '.md';
  const credits = selected.map(ref => {
    const attribution = ref.credit || ref.source || 'No source recorded';
    const source = ref.source && ref.source !== attribution ? ' · ' + ref.source : '';
    return `- ${ref.title} · ${attribution}${source}`;
  }).join('\n');
  const markdown = `# ${fileName.replace(/\.md$/i,'')}\n\n${notes}\n\n## References and credits\n${credits || 'No references selected.'}\n`;
  return [{title:fileName, fileName, source:'AI chat · MCP demo', credit:'AI chat handoff', reason:notes, text:markdown, kind:'Markdown', capture:'Markdown handoff', linked:selected.map(ref => ref.id)}];
}

function updateCollectCount() {
  const count = document.querySelector('[data-collect-count]');
  if (!count) return;
  const selected = collectMode === 'source' ? sourceBrowse.selected.size : document.querySelectorAll('.collect-flow [name=frame]:checked').length;
  count.textContent = selected + ' selected';
  const selectAll = document.querySelector('[data-collect-ui=select-source]');
  if (selectAll) selectAll.disabled = !document.querySelector('[name=sourceItem]:not(:checked)');
  const clear = document.querySelector('[data-collect-ui=clear-source]');
  if (clear) {
    clear.disabled = !selected;
    clear.form.querySelector('[type=submit]').disabled = !selected;
  }
}

async function runAgentImport(button) {
  const sourceField = $('agent-import-source');
  const prompt = $('agent-import-prompt');
  const transcript = $('agent-transcript');
  const request = prompt.value.trim();
  if (!request) {
    prompt.focus();
    return;
  }
  const source = sourceField.value;
  const agent = importProvider;
  sourceField.disabled = prompt.disabled = button.disabled = true;
  transcript.innerHTML = `<p class="agent-user-message">${escape(request)}</p><p class="agent-response"><strong>${escape(agent)}</strong> Checking saved references from ${escape(source)}…</p>`;
  await new Promise(resolve => setTimeout(resolve, 900));
  if (!button.isConnected) return;

  const {entries} = sourceLibrary(source);
  const entry = entries.find(item => !db.refs.some(ref => ref.source === item.record.source && ref.title === item.record.title)) || entries[0];
  const imported = storeCollected([entry.record], '', {mode:'chat', provider:source, stayInCollect:true});
  if (!imported) {
    sourceField.disabled = prompt.disabled = button.disabled = false;
    transcript.textContent = 'Could not save the reference. Try again.';
    return;
  }
  const [ref] = imported;
  agentResult = {request, source, moduleId:ref.moduleId, ref};
  render();
  document.querySelector('[data-import-shortcut=agent-result]')?.focus();
}

document.addEventListener('mousedown', event => {
  if (event.target.closest('[data-collect-ui=quote]')) event.preventDefault();
});

document.addEventListener('click', event => {
  const command = event.target.closest('[data-import-shortcut]');
  const shortcut = command?.dataset.importShortcut;
  if (shortcut === 'phone-code') {
    $('phone-import-option')?.click();
    return;
  }
  if (shortcut === 'sources' || shortcut === 'methods') {
    openImportSources(shortcut === 'methods' ? '' : activeModule);
    if (shortcut === 'methods') {
      $('import-methods-title').focus({preventScroll:true});
      $('import-methods-title').scrollIntoView({block:'nearest', behavior:'instant'});
    }
    return;
  }
  if (shortcut === 'back') {
    const previous = importReturn;
    openImportSources();
    const entry = [...document.querySelectorAll('[data-collect-mode]')].find(node =>
      node.dataset.collectMode === previous?.mode && node.dataset.importProvider === previous?.provider);
    if (entry?.closest('details')) entry.closest('details').open = true;
    entry?.focus({preventScroll:true});
    if (previous) window.scrollTo({top:previous.scrollTop, behavior:'instant'});
    return;
  }
  if (shortcut === 'organize-start') return startOrganizeTutorial();
  if (shortcut === 'organize-next') return advanceOrganizeTutorial();
  if (shortcut === 'organize-skip') return setOrganizeStep(0);
  if (shortcut === 'hint') {
    dismissCurrentTip(command.dataset.focus);
    return;
  }
  if (shortcut === 'replay') {
    restartImportTutorial();
    go('Modules');
    ($('workspace-sidebar-content').hidden ? $('sidebar-toggle') : $('sidebar-import')).focus();
    return;
  }
  if (shortcut === 'done') {
    setImportTutorialStep(0);
    const focusId = $('import-title')?.id || $('capture-title')?.id || ($('workspace-sidebar-content').hidden ? 'sidebar-toggle' : 'sidebar-import');
    render();
    $(focusId)?.focus({preventScroll:true});
    return;
  }
  if (shortcut === 'run-agent') {
    void runAgentImport(event.target.closest('button'));
    return;
  }
  if (shortcut === 'agent-result') {
    go('Modules', agentResult.moduleId || '');
    edit(agentResult.ref);
    return;
  }
  const sourceFilter = event.target.closest('[data-source-category], [data-source-folder]');
  if (sourceFilter) {
    const {sourceCategory, sourceFolder} = sourceFilter.dataset;
    if (sourceCategory !== undefined) {
      sourceBrowse.category = sourceCategory;
      sourceBrowse.collection = '';
    } else {
      sourceBrowse.collection = sourceFolder;
    }
    refreshSourceBrowser(sourceCategory !== undefined ? '[data-source-category]' : '[data-source-folder]',
      node => sourceCategory !== undefined ? node.dataset.sourceCategory === sourceCategory : node.dataset.sourceFolder === sourceFolder);
    return;
  }
  const sourceButton = event.target.closest('[data-collect-mode]');
  const mode = sourceButton?.dataset.collectMode;
  if (mode) {
    collectMode = mode;
    importProvider = sourceButton.dataset.importProvider || '';
    importReturn = {mode, provider:importProvider, scrollTop:window.scrollY};
    agentResult = null;
    if (mode === 'phone') newPhoneInvite();
    if (mode === 'downloads') queuedFiles = [];
    sourceBrowse = mode === 'source' ? {category:sourceLibrary(importProvider).categories[0], collection:'', query:'', selected:new Set()} : null;
    go('Collect', activeModule);
    window.scrollTo({top:0, behavior:'instant'});
    $('capture-title')?.focus({preventScroll:true});
    return;
  }
  const action = event.target.closest('[data-collect-ui]')?.dataset.collectUi;
  if (action === 'refresh-phone') { void refreshPhoneInbox(true); return; }
  if (action === 'new-phone-code') {
    newPhoneInvite();
    $('phone-invitation').innerHTML = phoneCodeContent();
    document.querySelector('[data-collect-ui=new-phone-code]').focus({preventScroll:true});
    positionImportTutorial();
    show('New QR code ready to scan.');
    return;
  }
  if (action === 'sample-link') {
    const form = event.target.closest('form');
    form.elements.source.value = 'https://www.si.edu/openaccess';
    form.elements.title.value = 'Smithsonian Open Access';
    form.elements.reason.value = 'Find public-domain images for visual research.';
    form.querySelector('[type=submit]').focus();
  }
  if (action === 'source-search') refreshSourceBrowser('[name=sourceQuery]');
  if (action === 'select-source') {
    document.querySelectorAll('[name=sourceItem]').forEach(input => {
      input.checked = true;
      sourceBrowse.selected.add(input.value);
    });
    updateCollectCount();
  }
  if (action === 'clear-source') {
    sourceBrowse.selected.clear();
    document.querySelectorAll('[name=sourceItem]:checked').forEach(input => { input.checked = false; });
    updateCollectCount();
    document.querySelector('[name=sourceItem], [name=sourceQuery]')?.focus();
  }
  if (action === 'quote') {
    const selection = window.getSelection();
    const quote = $('collect-quote');
    if (selection && quote.contains(selection.anchorNode) && quote.contains(selection.focusNode) && selection.toString().trim()) {
      document.querySelector('[name=quote]').value = selection.toString().trim();
    }
  }
});

function refreshSourceBrowser(selector, matches = () => true) {
  const form = document.querySelector('.source-browser');
  const fields = new FormData(form);
  sourceBrowse.query = String(fields.get('sourceQuery')).trim();
  render();
  const refreshed = document.querySelector('.source-browser');
  if (refreshed.elements.projectId) refreshed.elements.projectId.value = fields.get('projectId');
  [...refreshed.querySelectorAll(selector)].find(matches)?.focus({preventScroll:true});
  positionImportTutorial();
}

document.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.name === 'sourceQuery') {
    event.preventDefault();
    refreshSourceBrowser('[name=sourceQuery]');
  }
  if (event.key === 'Escape' && event.target.closest('#workspace-tutorial')) dismissCurrentTip();
});

document.addEventListener('change', event => {
  if (!event.target.closest('.collect-flow')) return;
  if (collectMode === 'browser-link' && event.target.name === 'kind') {
    document.querySelector('[data-destination-preview]').textContent = destinationName(moduleForReference({kind:event.target.value}));
  }
  if (event.target.id === 'agent-import-source') {
    $('agent-import-prompt').value = agentImportPrompt(event.target.value);
    return;
  }
  if (event.target.name === 'sourceItem') {
    const {checked, value} = event.target;
    if (checked) sourceBrowse.selected.add(value);
    else sourceBrowse.selected.delete(value);
  }
  if (event.target.name === 'files') {
    queuedFiles = [...event.target.files];
    render();
    return;
  }
  updateCollectCount();
});

document.addEventListener('submit', async event => {
  const element = event.target.closest('.collect-flow form');
  if (!element) return;
  event.preventDefault();
  const submit = event.submitter;
  if (submit) submit.disabled = true;
  const error = element.querySelector('.collect-error');
  error.textContent = '';
  const data = new FormData(element);
  const mode = collectMode;
  const provider = importProvider;
  try {
    const records = await captureRecords(data, mode, provider);
    if (!records.length) throw new Error('Select at least one item to save.');
    if (!element.isConnected) return;
    if (!storeCollected(records, data.get('projectId'), {mode, provider})) error.textContent = 'Could not save to the local library.';
  } catch (problem) {
    error.textContent = problem.message || 'Could not capture this reference.';
  } finally {
    if (submit) submit.disabled = false;
  }
});
