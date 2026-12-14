'use strict';
// The details page: how a reference reads to you, row by row (colour, mood,
// composition, light, texture, subject). Cross out what's wrong, add what's
// missing, sample a part of the image, leave a written or voice note, and see
// how your reading changed over time ("Looks"). Styles are built from these.
// Loads after organize.js and replaces its organizeDetail().

// ---------- colour helpers (from the sampling work) ----------

const hexToRgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbToHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function toLab([r, g, b]) {
  const f = c => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  const g3 = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = g3((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), y = g3(R * 0.2126 + G * 0.7152 + B * 0.0722), z = g3((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const deltaE = (a, b) => { const A = toLab(hexToRgb(a)), B = toLab(hexToRgb(b)); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };

const colourNames = [
  ['white', '#f7f7f5'], ['cream', '#efe6cf'], ['beige', '#d9cdb6'], ['kraft', '#c4a57c'], ['light grey', '#cfcfd2'], ['grey', '#8e8e92'], ['charcoal', '#3a3a3d'], ['black', '#141414'],
  ['brick red', '#a8321f'], ['red', '#d23a2c'], ['coral', '#ea7b62'], ['pink', '#eaa6bd'], ['blush', '#ead2cc'], ['burgundy', '#6e1f2c'],
  ['orange', '#e2782c'], ['marigold', '#e0a24a'], ['mustard', '#cfa22a'], ['yellow', '#f1d24a'], ['brown', '#6b4527'], ['tan', '#b88a62'],
  ['olive', '#7a7a3a'], ['moss green', '#5f6b3c'], ['green', '#3f8f4f'], ['mint', '#bfe3cf'], ['sage', '#9cae96'], ['teal', '#2f8584'],
  ['mauve', '#b8a0ad'], ['dusty pink', '#d8a7b1'], ['lavender', '#c9b8e0'], ['peach', '#f2c2a3'], ['rust', '#a14a2c'], ['sand', '#e2d3b5'], ['ivory', '#f4efe3'],
  ['denim', '#4f6b8f'], ['forest green', '#2f5a3a'], ['pale blue', '#b7d3ea'],
  ['turquoise', '#7fc7cc'], ['sky blue', '#79aee0'], ['blue', '#2f6fc0'], ['navy', '#1f2e55'], ['lilac', '#b9a6d9'], ['purple', '#6b4396']
];
const nameColour = hex => colourNames.reduce((best, [name, c]) => { const d = deltaE(hex, c); return d < best[1] ? [name, d] : best; }, ['', Infinity])[0];

/** Same-origin URL for a saved image, so its pixels can be read. */
function pixelSrc(ref) {
  const src = ref.photo || '';
  if (/^https?:/i.test(src) || src.startsWith('/api/notion-image')) return '/api/image?src=' + encodeURIComponent(src);
  return src;
}
const imageCache = new Map();
function loadPixels(src) {
  if (!imageCache.has(src)) imageCache.set(src, new Promise((resolve, reject) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img); img.onerror = () => { imageCache.delete(src); reject(new Error('Image could not be read')); };
    img.src = src;
  }));
  return imageCache.get(src);
}
function samplePixels(img, r = { x: 0, y: 0, w: 1, h: 1 }, size = 64) {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const cw = Math.max(4, Math.round(size * r.w)), ch = Math.max(4, Math.round(size * r.h * (ih / iw)));
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, r.x * iw, r.y * ih, r.w * iw, r.h * ih, 0, 0, cw, ch);
  const d = ctx.getImageData(0, 0, cw, ch).data, out = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) out.push([d[i], d[i + 1], d[i + 2]]);
  return { px: out, w: cw, h: ch };
}
function kmeans(px, k = 5, iters = 10) {
  if (!px.length) return [];
  const step = Math.max(1, Math.floor(px.length / k));
  let cents = Array.from({ length: k }, (_, i) => px[Math.min(px.length - 1, i * step)]);
  let assign = [];
  for (let it = 0; it < iters; it++) {
    assign = px.map(p => { let bi = 0, bd = Infinity; cents.forEach((c, i) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; });
    const sums = cents.map(() => [0, 0, 0, 0]);
    px.forEach((p, i) => { const s = sums[assign[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
    cents = sums.map((s, i) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cents[i]);
  }
  const counts = cents.map((_, i) => assign.filter(a => a === i).length);
  const merged = [];
  cents.map((c, i) => ({ hex: rgbToHex(c), share: counts[i] / px.length })).sort((a, b) => b.share - a.share)
    .forEach(c => { if (c.share < 0.03) return; const near = merged.find(m => deltaE(m.hex, c.hex) < 12); if (near) near.share += c.share; else merged.push(c); });
  return merged.map(c => c.hex);
}
async function paletteOf(ref, region) {
  const img = await loadPixels(pixelSrc(ref));
  return kmeans(samplePixels(img, region).px, 5);
}
/** Up to three suggested samples: the most colourful area, the most detailed area, and the whole frame. */
async function suggestSamples(ref) {
  const img = await loadPixels(pixelSrc(ref));
  const { px, w: W, h: H } = samplePixels(img, undefined, 96);
  const at = (x, y) => px[Math.min(px.length - 1, y * W + x)];
  const n = 4, cells = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    let edge = 0, sat = 0, cnt = 0;
    for (let x = Math.floor(i * W / n); x < Math.floor((i + 1) * W / n) - 1; x++) for (let y = Math.floor(j * H / n); y < Math.floor((j + 1) * H / n) - 1; y++) {
      const a = at(x, y), b = at(x + 1, y), c = at(x, y + 1);
      edge += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]);
      sat += Math.max(...a) - Math.min(...a); cnt++;
    }
    cells.push({ x: i / n, y: j / n, edge: edge / Math.max(cnt, 1), sat: sat / Math.max(cnt, 1) });
  }
  const best = (key, skip) => cells.filter(c => !skip || Math.abs(c.x - skip.x) + Math.abs(c.y - skip.y) > 0.3).sort((a, b) => b[key] - a[key])[0];
  const grow = c => { const x = Math.max(0, c.x - 0.1), y = Math.max(0, c.y - 0.08); return { x, y, w: Math.min(0.45, 1 - x), h: Math.min(0.4, 1 - y) }; };
  const s = best('sat'), e = best('edge', s);
  return [{ ...grow(s), row: 'Colour' }, { ...grow(e), row: 'Texture' }];
}

// ---------- traits ----------

const traitKey = (row, word) => `${row}:${word}`;
const today = () => new Date().toISOString().slice(0, 10);
const stopWords = new Set('a an the and or of in on at to for with from by into over under beside save saves pinterest notion page image photo jan feb mar apr may jun jul aug sep oct nov dec'.split(' '));

/** Makes sure a reference has traits: starter ones, or colours read from the image and words from its title. */
function ensureTraits(ref) {
  if (ref.traits) return ref.traits;
  const starter = typeof starterTraits !== 'undefined' && starterTraits[ref.id];
  const traits = Object.fromEntries(traitRows.map(row => [row, []]));
  if (starter) {
    for (const row of traitRows) traits[row] = (starter[row] || []).map(t => Array.isArray(t) ? { w: t[0], c: t[1] } : { w: t });
    const marked = typeof starterRegions !== 'undefined' ? starterRegions[ref.id] || {} : {};
    for (const row of traitRows) for (const t of traits[row]) if (marked[traitKey(row, t.w)]) t.region = marked[traitKey(row, t.w)];
    const history = starterTraitHistory?.[ref.id];
    ref.crossed = history?.crossed || [];
    ref.hidden = history?.hidden || [];
    if (history?.looks) ref.looks = history.looks.map(look => ({ ...look }));
    if (history?.note && !ref.reason) ref.reason = history.note;
    if (history?.readings && !ref.readings?.length) ref.readings = history.readings;
    if (history?.source && !ref.sourceContext) ref.sourceContext = history.source;
  } else {
    const words = (/^(Pinterest save|Notion)\b/.test(ref.title || '') ? '' : String(ref.title || '')).toLowerCase().replace(/[·,.:;!?()"“”]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w) && !/^\d/.test(w));
    traits.Subject = [...new Set(words)].slice(0, 3).map(w => ({ w }));
    if (ref.palette?.length) traits.Colour = ref.palette.slice(0, 4).map(c => ({ w: nameColour(c), c }));
    else if (ref.photo) readColours(ref);
  }
  ref.traits = traits;
  ref.crossed = ref.crossed || [];
  ref.hidden = ref.hidden || [];
  if (!ref.looks?.length) ref.looks = [{ date: (ref.collectedAt || ref.savedAt || new Date().toISOString()).slice(0, 10), label: ref.capture && ref.capture !== 'Saved reference' ? `Saved from ${ref.source || ref.capture}` : 'Saved', added: [], dropped: [] }];
  return traits;
}

const readingColours = new Set();
async function readColours(ref) {
  if (readingColours.has(ref.id)) return;
  readingColours.add(ref.id);
  try {
    const palette = await paletteOf(ref);
    ref.palette = palette;
    if (ref.traits && !ref.traits.Colour.length) ref.traits.Colour = palette.slice(0, 4).map(c => ({ w: nameColour(c), c }));
    save();
    if (organizeReferenceId === ref.id) render();
  } catch { /* the image can't be read; the person can still add colours by hand */ }
}

const isCrossed = (ref, row, w) => ref.crossed?.includes(traitKey(row, w));
const liveTraits = (ref, row) => (ensureTraits(ref)[row] || []).filter(t => !ref.hidden?.includes(traitKey(row, t.w)) && !isCrossed(ref, row, t.w));

/** Records a change in today's look, starting one if needed. */
function noteLook(ref, change) {
  ensureTraits(ref);
  let look = ref.looks.at(-1);
  // The first look is how it read when saved; changes always start a later look.
  if (!look || ref.looks.length === 1 || look.date !== today()) { look = { date: today(), label: 'Edited', added: [], dropped: [] }; ref.looks.push(look); }
  for (const key of ['added', 'dropped']) for (const item of change[key] || []) {
    const other = key === 'added' ? 'dropped' : 'added';
    if (look[other].includes(item)) look[other] = look[other].filter(x => x !== item);
    else if (!look[key].includes(item)) look[key].push(item);
  }
  if (change.sampled) look.sampled = change.sampled;
  if (change.note) look.note = change.note;
}

// ---------- state for the page ----------

let detailLook = -1;          // which look is open in the timeline (-1 = the latest)
let detailShow = null;        // {row, w} a trait whose region is drawn on the image
let detailAdding = '';        // the row with an open "add" field
let samplingFor = '';         // ref id while choosing a part of the image
let sampleDraft = null;       // {region}
let sampleSuggest = { refId: '', items: [], loading: false };
let recorder = null;          // {media, chunks, started, text, recognition}
let sampleTarget = null;      // {row, w} a trait being marked on the image
let samplesOnImage = false;   // the image view that shows every marked area as a labelled box
let pickingFor = '';          // ref id while picking a colour from the image
const maskShare = new Map();  // `${refId}:${hex}` -> share of the image in that colour

const pct = v => (v * 100).toFixed(2) + '%';
const eyedropIcon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>';
const micIcon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const fmtDate = iso => new Date(iso + (iso.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const lookLabel = (look, i, all) => i === all.length - 1 && look.date === today() ? 'Today' : fmtDate(look.date);

function traitTag(ref, row, t) {
  const key = traitKey(row, t.w);
  const crossed = isCrossed(ref, row, t.w);
  const shown = detailShow && detailShow.row === row && detailShow.w === t.w;
  const dot = t.c ? `<i style="background:${escape(t.c)}" aria-hidden="true"></i>` : '';
  const findable = t.region || t.c;
  const word = `<button type="button" class="trait-word" data-trait="show" data-row="${escape(row)}" data-w="${escape(t.w)}" aria-pressed="${shown}"
    title="${findable ? 'Show it on the image' : 'Mark where it is on the image'}">${dot}${escape(t.w)}</button>`;
  return `<span class="trait ${crossed ? 'is-crossed' : ''} ${shown ? 'is-shown' : ''} ${t.region ? 'has-region' : ''}" data-key="${escape(key)}">${word}
    <button type="button" class="trait-x" data-trait="${crossed ? 'restore' : 'cross'}" data-row="${escape(row)}" data-w="${escape(t.w)}" aria-label="${crossed ? 'Add back' : 'Cross out'} ${escape(t.w)}">${crossed ? '+' : '×'}</button></span>`;
}

function traitsBlock(ref) {
  const traits = ensureTraits(ref);
  const rows = ref.photo && ref.kind !== 'Writing' ? traitRows.filter(row => row !== 'Colour') : traitRows;
  return `<dl class="detail-facts trait-facts">${rows.map(row => {
    const tags = traits[row].filter(t => !ref.hidden?.includes(traitKey(row, t.w))).map(t => traitTag(ref, row, t)).join('');
    const adding = detailAdding === row;
    return `<div><dt>${row}</dt><dd><div class="trait-tags">${tags}
      ${adding ? `<form class="trait-add-form" data-trait-form="${escape(row)}"><label class="visually-hidden" for="trait-add">Add to ${row}</label><input id="trait-add" name="w" maxlength="40" autocomplete="off" placeholder="${row === 'Colour' ? 'a colour name or #hex' : 'a word or two'}"></form>`
        : `<button type="button" class="trait-plus" data-trait="add" data-row="${escape(row)}" aria-label="Add to ${row}">+</button>`}</div></dd></div>`;
  }).join('')}</dl>`;
}

function waveBars(seed) {
  let n = 0; for (const ch of String(seed)) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return Array.from({ length: 22 }, (_, i) => { n = (n * 1103515245 + 12345) >>> 0; return `<b style="height:${5 + (n >>> 16) % 14}px"></b>`; }).join('');
}

function noteRow(ref) {
  const recording = recorder && recorder.refId === ref.id;
  const voices = (ref.voice || []).map(v => `<div class="voice-note">
      <button type="button" class="voice-play" data-voice="play" data-value="${escape(v.id)}" aria-label="Play voice note">▶</button>
      <span class="voice-wave" aria-hidden="true">${waveBars(v.id)}</span><span class="muted">${Math.floor(v.secs / 60)}:${String(Math.round(v.secs % 60)).padStart(2, '0')}</span>
      ${v.text ? `<span class="voice-text">“${escape(v.text)}”</span>` : '<span class="muted">No transcript</span>'}
      <button type="button" class="voice-del" data-voice="delete" data-value="${escape(v.id)}" aria-label="Delete voice note">×</button></div>`).join('');
  return `<div><dt>Note</dt><dd>
    <div class="note-line"><textarea class="detail-note" data-note-for="${escape(ref.id)}" rows="1" placeholder="Add a note" aria-label="Note">${escape(ref.reason || '')}</textarea>
      <button type="button" class="note-mic ${recording ? 'is-recording' : ''}" data-voice="${recording ? 'stop' : 'record'}">${recording ? '<span class="rec-dot" aria-hidden="true"></span>Stop' : micIcon + 'Record'}</button></div>
    ${recording ? `<p class="muted voice-live" aria-live="polite">${escape(recorder.text || 'Listening…')}</p>` : ''}
    ${voices}</dd></div>`;
}

function styleRow(ref) {
  const styles = db.styles || [];
  const mine = styles.filter(s => s.refs.includes(ref.id));
  const options = `<label class="visually-hidden" for="style-pick">Add to a style</label><select id="style-pick" data-style-pick="${escape(ref.id)}">
      <option value="">${mine.length ? 'Add to another style…' : 'Add to a style…'}</option>
      ${styles.filter(s => !s.refs.includes(ref.id)).map(s => `<option value="${escape(s.id)}">${escape(s.name)}</option>`).join('')}
      <option value="__new">New style…</option></select>`;
  return `<div><dt>Style</dt><dd class="style-line">
    ${mine.length ? `<span>Adds to ${mine.map(s => `<button type="button" class="text-link" data-styles="open" data-value="${escape(s.id)}">${escape(s.name)}</button>`).join(', ')}</span>` : '<span class="muted">Not in a style yet</span>'}
    <span class="style-line-actions">${options}${mine.length ? `<button type="button" class="small-button" data-styles="download" data-value="${escape(mine[0].id)}">Download .md</button>` : ''}</span></dd></div>`;
}

function culturalRow(ref) {
  const readings = (ref.readings || []).map((r, i) => ({ ...r, i })).filter(r => r.audience && r.audience !== 'My view');
  if (!readings.length) return `<div><dt>Cultural note</dt><dd><button type="button" class="text-link muted" data-organize="reading" data-value="">Add how it reads somewhere else</button></dd></div>`;
  return `<div><dt>Cultural note</dt><dd>${readings.map(r => `<p class="cultural">${escape(r.audience)} · ${escape(r.text)} <span class="muted">${r.reviewed ? 'Reviewed' : escape(/AI/.test(r.credit || '') ? 'Suggested, unreviewed' : 'Unreviewed')} · </span>
      ${r.reviewed ? '' : '<button type="button" class="text-link" data-organize="ask-reading" data-value="">Ask someone</button> · '}<button type="button" class="text-link" data-organize="reading" data-value="${r.i}">Edit</button></p>`).join('')}</dd></div>`;
}

const rowWeight = { Subject: 3, Composition: 2, Mood: 1.5, Light: 1, Texture: 1 };
const chroma = hex => { const [, a, b] = toLab(hexToRgb(hex)); return Math.hypot(a, b); };

/** References that read the same way: shared words (subject counts most) and close, non-neutral colours. */
function similarRefs(ref) {
  const mine = traitRows.flatMap(row => liveTraits(ref, row).map(t => ({ row, ...t })));
  const words = new Map(mine.filter(t => t.row !== 'Colour').map(t => [t.w, t.row]));
  const colours = mine.filter(t => t.c && chroma(t.c) > 12);
  return db.refs.filter(item => item.id !== ref.id).map(item => {
    ensureTraits(item);
    const theirs = traitRows.flatMap(row => liveTraits(item, row).map(t => ({ row, ...t })));
    const shared = theirs.filter(t => t.row !== 'Colour' && words.has(t.w));
    const sharedColours = theirs.filter(t => t.c && chroma(t.c) > 12 && colours.some(c => deltaE(c.c, t.c) < 14)).map(t => t.w);
    const score = shared.reduce((sum, t) => sum + (rowWeight[t.row] || 1), 0) + sharedColours.length * 1.2 + (item.kind === ref.kind ? 0.5 : 0);
    shared.sort((a, b) => (rowWeight[b.row] || 1) - (rowWeight[a.row] || 1));
    const why = shared.length ? 'Same ' + [...new Set(shared.map(t => t.w))].slice(0, 2).join(', ') + (sharedColours.length ? ', close colours' : '') : sharedColours.length ? 'Close colours: ' + [...new Set(sharedColours)].slice(0, 2).join(', ') : '';
    return { item, score, why };
  }).filter(x => x.score >= 2 && x.why).sort((a, b) => b.score - a.score).slice(0, 4);
}

function looksSection(ref) {
  const looks = ref.looks || [];
  if (!looks.length) return '';
  const sel = detailLook < 0 || detailLook >= looks.length ? looks.length - 1 : detailLook;
  const summary = look => [look.added.length ? '+ ' + look.added.map(k => k.split(':')[1]).join(', ') : '', look.dropped.length ? '− ' + look.dropped.map(k => k.split(':')[1]).join(', ') : '', look.note ? look.note : ''].filter(Boolean).join(' · ');
  const look = looks[sel];
  const tagFor = (key, cls) => { const [row, w] = key.split(':'); const t = (ref.traits?.[row] || []).find(x => x.w === w); return `<span class="trait ${cls}">${t?.c ? `<i style="background:${escape(t.c)}" aria-hidden="true"></i>` : ''}<span class="trait-word">${escape(w)}</span></span>`; };
  const sampled = look.sampledRegion ? `<div class="look-sample" role="img" aria-label="The part you sampled" style="${regionArt(ref, look.sampledRegion)}"></div>` : '';
  const diff = sel > 0 || look.added.length || look.dropped.length || look.sampled ? `<div class="look-diff">
      <div><p class="look-diff-title">What you changed${sel === looks.length - 1 && look.date === today() ? ' today' : ' on ' + fmtDate(look.date)}</p>
        ${look.added.length ? `<div class="look-diff-row"><span>Added</span><div class="trait-tags">${look.added.map(k => tagFor(k, 'is-new')).join('')}</div></div>` : ''}
        ${look.dropped.length ? `<div class="look-diff-row"><span>Dropped</span><div class="trait-tags">${look.dropped.map(k => tagFor(k, 'is-crossed')).join('')}</div></div>` : ''}
        ${look.sampled ? `<div class="look-diff-row"><span>Sampled</span><div>${escape(look.sampled)}</div></div>` : ''}
        ${look.note ? `<div class="look-diff-row"><span>Note</span><div>${escape(look.note)}</div></div>` : ''}
        ${!look.added.length && !look.dropped.length && !look.sampled && !look.note ? '<p class="muted">Nothing changed in this look.</p>' : ''}</div>${sampled}</div>` : '';
  return `<section class="detail-similar detail-looks"><header><h2>Looks <small>Click a look to see what you changed</small></h2></header>
    <ol class="looks-line">${looks.map((l, i) => `<li><button type="button" data-look="${i}" aria-pressed="${i === sel}">
      <span class="look-date">${i === 0 ? 'First look · ' : ''}${lookLabel(l, i, looks)}</span><span class="look-label">${escape(l.label)}</span><span class="look-sum">${escape(summary(l) || (i === 0 ? 'How it read when you saved it' : ''))}</span></button></li>`).join('')}</ol>
    ${diff}</section>`;
}

function regionArt(ref, r) {
  const bx = r.w >= 1 ? 0 : r.x / (1 - r.w) * 100, by = r.h >= 1 ? 0 : r.y / (1 - r.h) * 100;
  return `background-image:url('${escape(ref.photo)}');background-size:${100 / r.w}% ${100 / r.h}%;background-position:${bx}% ${by}%`;
}

function detailMedia(ref, preview) {
  if (ref.kind === 'Writing' && ref.text) return `<div class="reading-text">${ref.text.split(/\n\s*\n/).map(p => `<p>${escape(p.trim())}</p>`).join('')}</div>`;
  if (preview?.[3] === 'video') return '<video class="reference-recording" controls playsinline preload="none" poster="library-assets/video-timeline.jpg" aria-label="Library walkthrough recording" src="library-assets/mobbin-screen-recording.mp4"></video>';
  if (!ref.photo) return organizeArt(ref);
  const sampling = samplingFor === ref.id;
  const box = (r, cls, label, attrs = '') => `<div class="sample-box ${cls}" ${attrs} style="left:${pct(r.x)};top:${pct(r.y)};width:${pct(r.w)};height:${pct(r.h)}">${label ? `<span>${escape(label)}</span>` : ''}</div>`;
  const shown = detailShow && (ref.traits?.[detailShow.row] || []).find(t => t.w === detailShow.w);
  const shownTrait = shown?.region ? shown : null;
  const shownColour = !shownTrait && shown?.c ? shown : null;
  const picking = pickingFor === ref.id;
  const sugg = sampleSuggest.refId === ref.id ? sampleSuggest.items : [];
  return `<div class="sample-stage ${sampling ? 'is-sampling' : ''} ${picking ? 'is-picking' : ''} ${shownTrait || shownColour ? 'is-showing' : ''}" ${sampling ? `data-sample-stage="${escape(ref.id)}"` : ''} ${picking ? `data-pick-stage="${escape(ref.id)}"` : ''}>
      <img src="${escape(ref.photo)}" alt="${escape(ref.title)}" draggable="false">
      ${shownTrait ? `<div class="sample-shade" aria-hidden="true"></div>${box(shownTrait.region, 'is-shown', '')}` : ''}
      ${shownColour ? `<canvas class="sample-mask" data-mask="${escape(shownColour.c)}" aria-hidden="true"></canvas>` : ''}
      ${picking ? '<span class="pick-loupe" aria-hidden="true" hidden><i></i><b></b></span>' : ''}
      ${sampling ? sugg.map((s, i) => box(s, 'is-suggested', s.row + ' · use', `data-sample="accept" data-value="${i}" role="button" tabindex="0" aria-label="Use the suggested ${s.row} sample"`)).join('') : ''}
      ${sampling && samplesOnImage ? markedAreas(ref).map(a => box(a.t.region, 'is-marked', a.t.w, `data-area="${escape(a.key)}" role="button" tabindex="0" aria-label="Open ${escape(a.t.w)}"`)).join('') : ''}
      ${sampling && sampleDraft ? box(sampleDraft.region, 'is-draft', 'New sample') : ''}
    </div>
    ${sampling ? sampleBar(ref) : picking ? `<div class="sample-help"><span>Click the image to pick a colour.</span><span class="row"><button type="button" data-colour="pick-done">Done</button></span></div>` : ''}`;
}

/** Every marked area on the image: traits with a box. */
function markedAreas(ref) {
  ensureTraits(ref);
  return traitRows.flatMap(row => (ref.traits[row] || []).filter(t => t.region && !ref.hidden?.includes(traitKey(row, t.w))).map(t => ({ key: `${ref.id}|${row}|${t.w}`, row, t })));
}

/** Small thumbnails of the marked areas, under the image. Each opens a dialog about just that area. */
function samplesStrip(ref) {
  const areas = markedAreas(ref);
  return `<section class="samples-strip" aria-labelledby="samples-title"><header><h2 id="samples-title">Samples</h2><span class="muted">${areas.length ? 'Tap one to see just that area' : 'Mark a part of the image to sample it'}</span></header>
    <div class="samples-thumbs">${areas.map(a => `<button type="button" class="sample-thumb" data-area="${escape(a.key)}" title="${escape(a.row)}: ${escape(a.t.w)}"><span class="part-crop" style="${regionArt(ref, a.t.region)}"></span><small>${escape(a.t.w)}</small></button>`).join('')}
      <button type="button" class="sample-thumb is-add" data-area-view="samples" aria-label="Mark a new sample"><span class="part-crop">+</span><small>Mark</small></button></div></section>`;
}

const areaRows = ['Colour', 'Texture', 'Composition', 'Mood'];
/** A dialog about one marked area: its crop, its own colours, and its own words. */
async function openAreaDialog(key) {
  const [refId, row, w] = key.split('|');
  const ref = db.refs.find(r => r.id === refId);
  const t = ref?.traits?.[row]?.find(x => x.w === w && x.region);
  if (!t) return;
  const area = t.area || {};
  const words = r => (area[r] || []).join(', ');
  dialog(`<div class="stack area-dialog"><h2>${escape(w)}</h2><p class="muted">${escape(row)} · ${escape(ref.title)}</p>
    <div class="area-crop" style="${regionArt(ref, t.region)};aspect-ratio:${(t.region.w / t.region.h * (photoSizes.get(ref.photo)?.[0] / photoSizes.get(ref.photo)?.[1] || 1)).toFixed(3)}"></div>
    <div class="area-colours"><span class="area-label">Colours in this area</span><span class="area-swatches" id="area-swatches"><span class="muted">Reading…</span></span></div>
    ${areaRows.filter(r => r !== 'Colour').map(r => `<label class="area-words"><span class="area-label">${r === 'Composition' ? 'Layout / shape' : r}</span><input name="${r}" value="${escape(words(r) || (r === row ? w : ''))}" placeholder="${r === 'Texture' ? 'e.g. shearling, glossy' : r === 'Composition' ? 'e.g. crescent, centred' : 'e.g. soft, cosy'}" autocomplete="off"></label>`).join('')}
    <div class="row area-actions"><button type="button" data-area-act="show">Show on image</button><button type="button" data-area-act="inspo">Use as inspo</button><button type="button" class="danger" data-area-act="delete">Delete sample</button></div>
    ${dialogButtons('Save')}</div>`, data => {
    t.area = Object.fromEntries(areaRows.filter(r => r !== 'Colour').map(r => [r, String(data.get(r) || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean)]));
    if (t.areaColours) t.area.Colour = t.areaColours;
    save(); render();
    return true;
  });
  const form = $('form');
  form.querySelector('[data-area-act=show]').onclick = () => { $('dialog').close(); samplingFor = ''; samplesOnImage = false; detailShow = { row, w }; render(); };
  form.querySelector('[data-area-act=inspo]').onclick = () => { $('dialog').close(); useSampleAsInspo(key); };
  form.querySelector('[data-area-act=delete]').onclick = () => { $('dialog').close(); delete t.region; delete t.area; noteLook(ref, { note: `Removed the ${w} sample` }); save(); render(); };
  try {
    const colours = await paletteOf(ref, t.region);
    t.areaColours = colours.slice(0, 5);
    const box = document.getElementById('area-swatches');
    if (box) box.innerHTML = t.areaColours.map(c => `<span class="area-swatch"><i style="background:${escape(c)}"></i><small>${escape(nameColour(c))}<br>${escape(c.toUpperCase())}</small></span>`).join('');
  } catch { const box = document.getElementById('area-swatches'); if (box) box.innerHTML = '<span class="muted">This image can’t be read for colours.</span>'; }
}

/** Colours sit under the image: tap one to see where it is, pick more from the image, or type a name or hex. */
function colourBlock(ref) {
  const traits = ensureTraits(ref);
  const tags = traits.Colour.filter(t => !ref.hidden?.includes(traitKey('Colour', t.w))).map(t => traitTag(ref, 'Colour', t)).join('');
  const adding = detailAdding === 'Colour';
  const picking = pickingFor === ref.id;
  const shown = detailShow?.row === 'Colour' && traits.Colour.find(t => t.w === detailShow.w);
  const share = shown?.c && maskShare.get(`${ref.id}:${shown.c}`);
  return `<section class="colour-block" aria-labelledby="colour-title"><header><h2 id="colour-title">Colour</h2>
      <span class="muted">${shown ? (shown.region ? `Showing “${escape(shown.w)}” · <button type="button" class="text-link" data-sample-inspo="${escape(ref.id + '|Colour|' + shown.w)}">Use as inspo</button>` : share === undefined ? `Finding “${escape(shown.w)}”…` : share < 0.004 ? `“${escape(shown.w)}” isn’t really in this image` : `“${escape(shown.w)}” is about ${Math.max(1, Math.round(share * 100))}% of the image`) : 'Tap a colour to see where it is'}</span></header>
    <div class="trait-tags">${tags}
      ${adding ? `<form class="trait-add-form" data-trait-form="Colour"><label class="visually-hidden" for="trait-add">Add a colour</label><input id="trait-add" name="w" maxlength="40" autocomplete="off" placeholder="a name or #hex"></form>`
        : `<button type="button" class="trait-plus" data-trait="add" data-row="Colour" aria-label="Type a colour name or hex">+</button>`}
      <button type="button" class="pick-button ${picking ? 'is-on' : ''}" data-colour="${picking ? 'pick-done' : 'pick'}" aria-pressed="${picking}">${eyedropIcon}${picking ? 'Picking…' : 'Pick from image'}</button></div></section>`;
}

function sampleBar(ref) {
  if (sampleTarget) return `<div class="sample-help"><span>Drag over where “${escape(sampleTarget.w)}” is.</span><span class="row"><button type="button" data-sample="done">Cancel</button></span></div>`;
  if (sampleDraft) {
    return `<form class="sample-pick" data-sample-form><p>This part is about</p>
      <div class="sample-rows" role="radiogroup" aria-label="Which row">${traitRows.map(row => `<label><input type="radio" name="row" value="${row}" ${row === (sampleDraft.row || 'Colour') ? 'checked' : ''}><span>${row}</span></label>`).join('')}</div>
      <label class="sample-word">In a word or two <input name="w" maxlength="40" autocomplete="off" value="${escape(sampleDraft.word || '')}" placeholder="e.g. chalky blue wall"></label>
      <div class="row"><button type="button" data-sample="cancel">Cancel</button><button type="submit" class="primary">Save sample</button></div></form>`;
  }
  return `<div class="sample-help"><span>Drag over the part that matters.</span>
    <span class="row"><button type="button" data-sample="suggest" ${sampleSuggest.loading ? 'disabled' : ''}>${sampleSuggest.loading ? 'Looking…' : 'Suggest'}</button><button type="button" data-sample="done">Done</button></span></div>`;
}

function organizeDetail(ref) {
  ensureTraits(ref);
  const preview = referencePreview(ref);
  // Projects whose canvas holds this reference or one of its samples (projects.js).
  const uses = (db.omProjects || []).filter(p => (db.canvases?.[p.boardKey]?.nodes || []).some(n => n.refId === ref.id));
  const cite = [ref.kind, ref.source === 'OuterMind starter' ? '' : ref.source, ref.year].filter(Boolean).join(' · ');
  const origin = ref.sourceContext || ref.credit || '';
  const row = (label, value) => value ? `<div><dt>${label}</dt><dd>${value}</dd></div>` : '';
  const similar = similarRefs(ref);
  const showing = detailShow && detailShow.row !== 'Colour' && (ref.traits?.[detailShow.row] || []).find(t => t.w === detailShow.w && t.region);
  const styles = (db.styles || []).filter(s => s.refs.includes(ref.id));
  return `<div class="organize-detail detail-page reference-detail">
    <div class="detail-bar"><button type="button" class="back-link" data-organize="back" data-value=""><svg class="back-arrow" width="11" height="8" viewBox="0 0 11 8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H1.5M4.2 1.3 1.5 4l2.7 2.7"/></svg><span>Library</span></button>${organizeButton('Edit reference', 'edit-reference')}</div>
    <div class="detail-grid reference-grid ${ref.kind === 'Writing' ? 'is-writing' : ''}">
      <div class="detail-media">${ref.photo && ref.kind !== 'Writing' ? `<div class="image-views" role="group" aria-label="Image view"><button type="button" data-area-view="image" aria-pressed="${!(samplesOnImage && samplingFor === ref.id)}">Image</button><button type="button" data-area-view="samples" aria-pressed="${samplesOnImage && samplingFor === ref.id}">Samples on image</button></div>` : ''}${detailMedia(ref, preview)}
        ${samplingFor === ref.id || pickingFor === ref.id ? '' : `<small class="organize-preview-credit">${preview ? `Preview · ${preview[1] ? `<a href="${escape(preview[1])}" target="_blank" rel="noopener noreferrer">${escape(preview[2])}</a>` : escape(preview[2])}` : escape(ref.source && ref.source !== 'OuterMind starter' ? ref.source : '')}</small>`}
        ${ref.photo && ref.kind !== 'Writing' ? samplesStrip(ref) + colourBlock(ref) : ''}</div>
      <aside class="detail-side">
        <h1>${escape(ref.subject || ref.title)}</h1>
        ${cite ? `<p class="detail-cite">${escape(cite)}</p>` : ''}
        <div class="detail-actions"><button type="button" class="primary" data-ref-project>Add to project</button>
          ${ref.photo && samplingFor !== ref.id ? '<button type="button" data-sample="start">Sample a part</button>' : ''}
          ${ref.prototypeId && maintain.get(ref.prototypeId) ? '<button type="button" data-preview-project="' + escape(ref.prototypeId) + '">Open prototype</button>' : ''}</div>
        <section class="detail-section trait-section"><header class="organize-heading-row"><h2>How it reads to you</h2>
          <small>${showing ? `Showing “${escape(showing.w)}” on the image` : 'Cross out what’s wrong, add what’s missing'}</small></header>
          ${traitsBlock(ref)}</section>
        ${showing ? `<dl class="detail-facts"><div><dt>This part</dt><dd class="style-line"><span>${showing.c ? escape(showing.c.toUpperCase()) + ' · ' : ''}${escape(showing.w)}${styles.length ? ` <span class="muted">· in ${escape(styles[0].name)}</span>` : ''}</span>
          <span class="style-line-actions"><button type="button" class="small-button" data-sample-inspo="${escape(ref.id + '|' + detailShow.row + '|' + showing.w)}">Use as inspo</button></span></dd></div></dl>` : ''}
        <h2 class="detail-group">Your notes</h2>
        <dl class="detail-facts">${noteRow(ref)}</dl>
        <h2 class="detail-group">Where it goes</h2>
        <dl class="detail-facts">
          ${styleRow(ref)}
          ${uses.length ? row('Used in', uses.map(p => `<button type="button" class="text-link" data-proj="open" data-id="${escape(p.id)}">${escape(p.title)}</button>`).join(', ')) : row('Used in', '<span class="muted">No project yet</span>')}
        </dl>
        <h2 class="detail-group">About</h2>
        <dl class="detail-facts">
          ${culturalRow(ref)}
          ${row('Source', escape(origin || (ref.source && ref.source !== 'OuterMind starter' ? ref.source : '')) + collectSourceLink(referenceWebUrl(ref)))}
          ${row('Tags', `<div class="detail-tags">${referenceParts(ref).map((part, i) => `<button type="button" class="detail-tag" data-organize="part" data-value="${i}" title="${escape(part.note || 'Edit tag')}">${escape(part.kind)}</button>`).join('')}<button type="button" class="trait-plus" data-organize="part" data-value="" aria-label="Add tag">+</button></div>`)}
        </dl>
        ${ref.text && ref.kind !== 'Writing' ? `<pre>${escape(ref.text)}</pre>` : ''}${ref.fileName ? button('Download ' + ref.fileName, 'collect-download', ref.id) : ''}
      </aside>
    </div>
    ${looksSection(ref)}
    ${similar.length ? `<section class="detail-similar"><header><h2>It feels like <small>From your library</small></h2></header>
      <div class="organize-grid feels-grid">${similar.map(({ item, why }) => `<button type="button" class="organize-card" data-organize="open" data-value="${escape(item.id)}">${organizeArt(item)}<strong>${escape(item.title)}</strong><span class="tile-meta"><span class="detail-tag">${escape(item.kind)}</span></span><small class="feels-why">${escape(why)}</small></button>`).join('')}</div></section>` : ''}
  </div>`;
}

// ---------- interactions ----------

const openRef = () => db.refs.find(r => r.id === organizeReferenceId);

function setTrait(ref, row, w, change) {
  const key = traitKey(row, w);
  if (change === 'cross') { ref.crossed = [...new Set([...(ref.crossed || []), key])]; noteLook(ref, { dropped: [key] }); }
  if (change === 'restore') { ref.crossed = (ref.crossed || []).filter(k => k !== key); noteLook(ref, { added: [key] }); }
  save(); render();
}

async function addTrait(ref, row, raw, region) {
  let w = raw.trim().toLowerCase();
  if (!w) return;
  let c;
  if (/^#?[0-9a-f]{6}$/i.test(w)) { c = '#' + w.replace('#', ''); w = nameColour(c); }
  if (row === 'Colour' && !c && region) { try { c = (await paletteOf(ref, region))[0]; } catch {} }
  ensureTraits(ref);
  const list = ref.traits[row];
  const existing = list.find(t => t.w === w);
  if (existing) { if (region) existing.region = region; if (c && !existing.c) existing.c = c; }
  else list.push({ w, ...(c ? { c } : {}), ...(region ? { region } : {}) });
  ref.hidden = (ref.hidden || []).filter(k => k !== traitKey(row, w));
  ref.crossed = (ref.crossed || []).filter(k => k !== traitKey(row, w));
  noteLook(ref, { added: [traitKey(row, w)] });
  save();
}

document.addEventListener('click', async event => {
  const view = event.target.closest('[data-area-view]');
  if (view && document.querySelector('.reference-detail')?.contains(view)) {
    const ref = openRef(); if (!ref) return;
    if (view.dataset.areaView === 'samples') { samplingFor = ref.id; samplesOnImage = true; sampleTarget = null; sampleDraft = null; pickingFor = ''; detailShow = null; }
    else { samplingFor = ''; samplesOnImage = false; sampleDraft = null; sampleTarget = null; }
    return render();
  }
  const area = event.target.closest('[data-area]');
  if (area && document.querySelector('.reference-detail')?.contains(area)) return openAreaDialog(area.dataset.area);
  const el = event.target.closest('[data-trait],[data-look],[data-sample],[data-voice],[data-colour]');
  if (!el || !document.querySelector('.reference-detail')?.contains(el)) return;
  const ref = openRef();
  if (!ref) return;
  if (el.dataset.look !== undefined) { detailLook = +el.dataset.look; return render(); }
  const trait = el.dataset.trait;
  if (trait === 'cross' || trait === 'restore') return setTrait(ref, el.dataset.row, el.dataset.w, trait);
  if (trait === 'add') { detailAdding = el.dataset.row; render(); return document.getElementById('trait-add')?.focus(); }
  if (trait === 'show') {
    const { row, w } = el.dataset;
    const t = (ref.traits?.[row] || []).find(x => x.w === w);
    const same = detailShow && detailShow.row === row && detailShow.w === w;
    if (same) { detailShow = null; return render(); }
    if (t && (t.region || t.c) || !ref.photo) { detailShow = { row, w }; samplingFor = ''; sampleTarget = null; pickingFor = ''; return render(); }
    // Not marked yet: drag over it once and it's remembered.
    detailShow = null; pickingFor = ''; samplingFor = ref.id; sampleTarget = { row, w }; sampleDraft = null;
    return render();
  }
  const sample = el.dataset.sample;
  if (sample === 'start') { samplingFor = ref.id; samplesOnImage = true; sampleDraft = null; sampleTarget = null; pickingFor = ''; detailShow = null; render(); return document.querySelector('.sample-help button')?.focus(); }
  if (sample === 'done') { samplingFor = ''; samplesOnImage = false; sampleDraft = null; sampleTarget = null; sampleSuggest = { refId: '', items: [], loading: false }; return render(); }
  if (sample === 'cancel') { sampleDraft = null; return render(); }
  if (sample === 'suggest') {
    sampleSuggest = { refId: ref.id, items: [], loading: true }; render();
    try { sampleSuggest.items = await suggestSamples(ref); } catch { show('This image can’t be read for suggestions.'); }
    sampleSuggest.loading = false; return render();
  }
  if (sample === 'accept') {
    const s = sampleSuggest.items[+el.dataset.value];
    sampleDraft = { region: { x: s.x, y: s.y, w: s.w, h: s.h }, row: s.row };
    if (s.row === 'Colour') { try { const c = (await paletteOf(ref, s))[0]; sampleDraft.word = nameColour(c); } catch {} }
    render(); return document.querySelector('.sample-word input')?.focus();
  }
  const colour = el.dataset.colour;
  if (colour === 'pick') { pickingFor = ref.id; samplingFor = ''; sampleTarget = null; detailShow = null; return render(); }
  if (colour === 'pick-done') { pickingFor = ''; return render(); }
  const voice = el.dataset.voice;
  if (voice === 'record') return startRecording(ref);
  if (voice === 'stop') return recorder?.media.stop();
  if (voice === 'play') { const v = ref.voice.find(x => x.id === el.dataset.value); if (v) new Audio(v.audio).play().catch(() => show('This voice note can’t be played here.')); return; }
  if (voice === 'delete') { ref.voice = ref.voice.filter(x => x.id !== el.dataset.value); save(); return render(); }
});

document.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches?.('[data-sample="accept"]')) { event.preventDefault(); event.target.click(); }
  if (event.key === 'Escape' && detailAdding && event.target.id === 'trait-add') { detailAdding = ''; render(); }
});

document.addEventListener('focusout', event => {
  if (event.target.id === 'trait-add' && !event.target.value.trim()) setTimeout(() => { if (detailAdding && document.activeElement?.id !== 'trait-add') { detailAdding = ''; render(); } }, 120);
});

document.addEventListener('submit', async event => {
  const form = event.target.closest('[data-trait-form],[data-sample-form]');
  if (!form) return;
  event.preventDefault();
  event.stopPropagation();
  const ref = openRef();
  if (!ref) return;
  if (form.dataset.traitForm) {
    const row = form.dataset.traitForm;
    await addTrait(ref, row, form.elements.w.value);
    detailAdding = '';
    render();
    return document.querySelector(`[data-trait="add"][data-row="${row}"]`)?.focus();
  }
  const row = form.elements.row.value, word = form.elements.w.value.trim();
  if (!word) { form.elements.w.focus(); return show('Give the sample a word or two.'); }
  const region = sampleDraft.region;
  await addTrait(ref, row, word, region);
  const style = (db.styles || []).find(s => s.refs.includes(ref.id));
  noteLook(ref, { sampled: `${row}: ${word}${style ? ', into ' + style.name : ''}` });
  ref.looks.at(-1).sampledRegion = region;
  if (style) bumpStyle(style, `Sampled ${word} from ${ref.title}`);
  save();
  sampleDraft = null;
  if (!samplesOnImage) samplingFor = '';
  sampleSuggest = { refId: '', items: [], loading: false };
  if (!samplesOnImage) detailShow = { row, w: word.toLowerCase() };
  show(`Sampled “${word}”${style ? ' into ' + style.name : ''}.`);
  render();
}, true);

document.addEventListener('change', async event => {
  const pick = event.target.closest('[data-style-pick]');
  if (!pick) return;
  const ref = db.refs.find(r => r.id === pick.dataset.stylePick);
  const value = pick.value;
  if (!ref || !value) return;
  if (value === '__new') return newStyle([ref.id]);
  const style = (db.styles || []).find(s => s.id === value);
  style.refs = [...new Set([...style.refs, ref.id])];
  bumpStyle(style, `Added ${ref.title}`);
  noteLook(ref, { note: `Added to ${style.name}` });
  save(); show(`Added to ${style.name}.`); render();
});

// Drag on the image to mark a part.
document.addEventListener('pointerdown', event => {
  const stage = event.target.closest('[data-sample-stage]');
  if (!stage || event.target.closest('[data-sample],[data-area]') || event.button !== 0) return;
  event.preventDefault();
  const rect = stage.getBoundingClientRect();
  const pos = e => ({ x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)), y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)) });
  const start = pos(event);
  const ghost = document.createElement('div'); ghost.className = 'sample-box is-draft'; stage.append(ghost);
  const move = e => { const p = pos(e); const r = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
    Object.assign(ghost.style, { left: pct(r.x), top: pct(r.y), width: pct(r.w), height: pct(r.h) }); ghost.dataset.r = JSON.stringify(r); };
  const up = async () => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    const r = ghost.dataset.r && JSON.parse(ghost.dataset.r);
    ghost.remove();
    if (!r || r.w < 0.04 || r.h < 0.04) return;
    const region = { x: +r.x.toFixed(4), y: +r.y.toFixed(4), w: +r.w.toFixed(4), h: +r.h.toFixed(4) };
    if (sampleTarget) {
      const ref = openRef(), { row, w } = sampleTarget;
      const t = ref.traits[row].find(x => x.w === w);
      if (t) t.region = region;
      noteLook(ref, { sampled: `Marked ${w} on the image` });
      ref.looks.at(-1).sampledRegion = region;
      save();
      sampleTarget = null; samplingFor = ''; detailShow = { row, w };
      return render();
    }
    sampleDraft = { region, row: 'Colour' };
    try { sampleDraft.word = nameColour((await paletteOf(openRef(), region))[0]); } catch {}
    render();
    document.querySelector('.sample-word input')?.focus();
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
});

// ---------- voice notes ----------

async function startRecording(ref) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return show('This browser can’t record audio.');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { return show('OuterMind needs microphone access to record a note.'); }
  const media = new MediaRecorder(stream);
  const chunks = [];
  recorder = { refId: ref.id, media, started: Date.now(), text: '' };
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (Speech) {
    try {
      const rec = new Speech(); rec.continuous = true; rec.interimResults = true; rec.lang = navigator.language || 'en-US';
      rec.onresult = e => { recorder && (recorder.text = [...e.results].map(r => r[0].transcript).join(' ').trim()); const live = document.querySelector('.voice-live'); if (live) live.textContent = recorder?.text || 'Listening…'; };
      rec.start(); recorder.recognition = rec;
    } catch {}
  }
  media.ondataavailable = e => e.data.size && chunks.push(e.data);
  media.onstop = () => {
    stream.getTracks().forEach(t => t.stop());
    try { recorder.recognition?.stop(); } catch {}
    const secs = Math.min(120, (Date.now() - recorder.started) / 1000);
    const text = recorder.text;
    recorder = null;
    const reader = new FileReader();
    reader.onload = () => {
      const target = db.refs.find(r => r.id === ref.id);
      target.voice = [...(target.voice || []), { id: uid(), audio: reader.result, text, secs, date: new Date().toISOString() }];
      noteLook(target, { note: 'Voice note' + (text ? `: “${text.slice(0, 60)}${text.length > 60 ? '…' : ''}”` : '') });
      if (!save()) { target.voice.pop(); show('That note is too long to keep in this browser. Try a shorter one.'); }
      render();
    };
    reader.readAsDataURL(new Blob(chunks, { type: media.mimeType || 'audio/webm' }));
  };
  media.start();
  setTimeout(() => recorder?.media === media && media.state === 'recording' && media.stop(), 120000);
  render();
}

// Reset the page state when a different reference opens.
let lastDetailRef = '';
window.addEventListener('outermind:rendered', () => {
  if (organizeReferenceId !== lastDetailRef) {
    lastDetailRef = organizeReferenceId;
    detailLook = -1; detailShow = null; detailAdding = ''; samplingFor = ''; sampleDraft = null; sampleTarget = null; pickingFor = ''; samplesOnImage = false;
    if (recorder) recorder.media.stop();
  }
  const ref = openRef();
  if (ref?.photo && ref.traits && !ref.traits.Colour.length && !ref.palette) readColours(ref);
  const mask = document.querySelector('.reference-detail .sample-mask');
  if (ref && mask) paintMask(mask, ref, mask.dataset.mask);
});

// ---------- colour: where it is, and picking from the image ----------

const maskCache = new Map();
const pickCanvases = new Map();

async function imagePixels(ref, width) {
  const key = ref.id + ':' + width;
  if (!pickCanvases.has(key)) {
    const img = await loadPixels(pixelSrc(ref));
    const w = Math.min(width, img.naturalWidth), h = Math.round(w * img.naturalHeight / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    pickCanvases.set(key, { ctx, w, h, data: ctx.getImageData(0, 0, w, h).data });
  }
  return pickCanvases.get(key);
}

/** Veils everything except the pixels close to the colour, so the colour shows where it is. */
async function paintMask(canvas, ref, hex) {
  const key = `${ref.id}:${hex}`;
  try {
    if (!maskCache.has(key)) {
      const { w, h, data } = await imagePixels(ref, 220);
      const target = toLab(hexToRgb(hex));
      const out = new ImageData(w, h);
      let hit = 0;
      for (let i = 0; i < data.length; i += 4) {
        const L = toLab([data[i], data[i + 1], data[i + 2]]);
        const close = Math.hypot(L[0] - target[0], L[1] - target[1], L[2] - target[2]) < 16;
        if (close) hit++;
        out.data[i] = 253; out.data[i + 1] = 252; out.data[i + 2] = 254; out.data[i + 3] = close ? 0 : 205;
      }
      maskCache.set(key, out);
      const before = maskShare.get(key);
      maskShare.set(key, hit / (w * h));
      if (before === undefined) { setTimeout(render, 0); return; }
    }
    const out = maskCache.get(key);
    canvas.width = out.width; canvas.height = out.height;
    canvas.getContext('2d').putImageData(out, 0, 0);
  } catch { maskShare.set(key, 0); }
}

async function colourAt(ref, stage, event) {
  const rect = stage.getBoundingClientRect();
  const { ctx, w, h } = await imagePixels(ref, 640);
  const x = Math.round((event.clientX - rect.left) / rect.width * (w - 1)), y = Math.round((event.clientY - rect.top) / rect.height * (h - 1));
  const d = ctx.getImageData(Math.max(0, x - 2), Math.max(0, y - 2), 5, 5).data, sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
  const n = d.length / 4;
  return rgbToHex(sum.map(v => v / n));
}

document.addEventListener('pointermove', async event => {
  const stage = event.target.closest?.('[data-pick-stage]');
  const loupe = document.querySelector('.pick-loupe');
  if (!loupe) return;
  if (!stage) { loupe.hidden = true; return; }
  const ref = openRef();
  try {
    const hex = await colourAt(ref, stage, event);
    const rect = stage.getBoundingClientRect();
    loupe.hidden = false;
    loupe.style.left = (event.clientX - rect.left + 14) + 'px';
    loupe.style.top = (event.clientY - rect.top + 14) + 'px';
    loupe.querySelector('i').style.background = hex;
    loupe.querySelector('b').textContent = hex.toUpperCase();
  } catch { loupe.hidden = true; }
});

document.addEventListener('click', async event => {
  const stage = event.target.closest('[data-pick-stage]');
  if (!stage) return;
  const ref = openRef();
  let hex;
  try { hex = await colourAt(ref, stage, event); } catch { return show('This image can’t be read for colours.'); }
  const base = nameColour(hex);
  // Two different pinks get "pink" and "pink 2", each with its own hex.
  const names = new Set((ref.traits.Colour || []).filter(t => !(t.c && deltaE(t.c, hex) < 6)).map(t => t.w));
  let word = base, n = 2;
  while (names.has(word)) word = `${base} ${n++}`;
  await addTrait(ref, 'Colour', word);
  const added = ref.traits.Colour.find(t => t.w === word);
  if (added) added.c = hex;
  save();
  detailShow = null;
  show(`Added ${hex.toUpperCase()} as ${word}.`);
  render();
});
