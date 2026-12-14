'use strict';
// Styles: a collection that sits next to Skills. A skill is how to make
// something; a style is what it should look like. Each style is built from
// references and the way they read to you (their traits): a palette, what to
// keep, what to avoid. It leaves OuterMind as a Markdown file an agent reads.

if (!Array.isArray(db.styles)) db.styles = typeof starterStyles !== 'undefined' ? starterStyles.map(s => ({ ...s, refs: [...s.refs], versions: [...s.versions] })) : [];
let styleOpenId = '';

const styleRefs = style => style.refs.map(id => db.refs.find(r => r.id === id)).filter(Boolean);
const slugify = text => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'style';

function bumpStyle(style, change) {
  const n = (style.versions?.length || 0) + 1;
  style.versions = [...(style.versions || []), { v: 'v' + n, date: new Date().toISOString().slice(0, 10), change }];
  save();
}

/** Palette, keep and avoid, worked out from the references' traits plus anything typed by hand. */
function styleSummary(style) {
  const refs = styleRefs(style);
  refs.forEach(ensureTraits);
  const palette = [];
  for (const ref of refs) for (const t of liveTraits(ref, 'Colour')) {
    if (t.c && !palette.some(p => deltaE(p.c, t.c) < 12)) palette.push({ ...t, from: ref.title });
  }
  const counts = new Map();
  for (const ref of refs) for (const row of ['Mood', 'Composition', 'Light', 'Texture']) for (const t of liveTraits(ref, row)) {
    const key = `${row}:${t.w}`; counts.set(key, (counts.get(key) || 0) + 1);
  }
  const keepAuto = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key]) => key.split(':')[1]);
  const avoidAuto = [...new Set(refs.flatMap(ref => (ref.crossed || []).filter(k => !k.startsWith('Subject:') && !k.startsWith('Colour:')).map(k => k.split(':')[1])))];
  const notes = refs.flatMap(ref => [ref.reason ? `“${ref.reason}” (${ref.title})` : '', ...(ref.voice || []).filter(v => v.text).map(v => `“${v.text}” (voice, ${ref.title})`)]).filter(Boolean);
  return {
    refs, palette: palette.slice(0, 6),
    keep: [...new Set([...style.keep, ...keepAuto.filter(k => !(style.unkeep || []).includes(k))])].filter(k => !style.avoid.includes(k)),
    avoid: [...new Set([...style.avoid, ...avoidAuto.filter(k => !(style.unavoid || []).includes(k))])],
    notes
  };
}

function styleMarkdown(style) {
  const s = styleSummary(style);
  const version = style.versions?.at(-1)?.v || 'v1';
  const updated = new Date((style.versions?.at(-1)?.date || today()) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const list = items => items.length ? items.map(x => `- ${x}`).join('\n') : '- (none yet)';
  return `---
name: ${slugify(style.name)}
description: The "${style.name}" style from OuterMind. Use it when designing or illustrating for this project.
---

# ${style.name}
Style · ${version} · ${s.refs.length} ${s.refs.length === 1 ? 'reference' : 'references'} · updated ${updated}

## Palette
${list(s.palette.map(p => `${p.c.toUpperCase()} ${p.w} (${p.from})`))}

## Keep
${list(s.keep)}

## Avoid
${list(s.avoid)}

## References
${s.refs.map((ref, i) => `${i + 1}. ${ref.title}${ref.source && ref.source !== 'OuterMind starter' ? ' · ' + ref.source : ''}${ref.sourceUrl ? ' · ' + ref.sourceUrl : ''}`).join('\n') || '(none yet)'}

## Notes
${list(s.notes)}

## How to use it
1. Use only the palette above for colour, and the keep list for mood and composition.
2. Never use anything on the avoid list, including the tool's default look.
3. Credit the references when the work is shared.
`;
}

function downloadStyle(style) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([styleMarkdown(style)], { type: 'text/markdown' }));
  a.download = slugify(style.name) + '.md'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function newStyle(refIds = []) {
  return dialog(`<div class="stack"><h2>New style</h2><label>Name<input name="name" required maxlength="60" placeholder="e.g. Market colour"></label>
    <p class="muted">A style collects references and how they read to you. Agents get it as a Markdown file.</p>${dialogButtons('Make style')}</div>`, data => {
    const name = data.get('name').trim();
    if (!name) return false;
    const style = { id: uid(), name, refs: refIds, keep: [], avoid: [], created: today(), versions: [{ v: 'v1', date: today(), change: refIds.length ? 'Made from ' + (db.refs.find(r => r.id === refIds[0])?.title || 'a reference') : 'Made' }] };
    db.styles.push(style);
    refIds.forEach(id => { const ref = db.refs.find(r => r.id === id); if (ref) noteLook(ref, { note: `Added to ${name}` }); });
    save();
    if (!refIds.length) { styleOpenId = style.id; go('Styles'); }
    else { show(`Made ${name}.`); render(); }
    return true;
  });
}

const swatchRow = (palette, big = false) => `<span class="style-swatches ${big ? 'big' : ''}">${palette.map(p => `<i style="background:${escape(p.c)}" title="${escape(p.w)} ${escape(p.c)}"></i>`).join('')}</span>`;

function stylesView() {
  const open = styleOpenId && db.styles.find(s => s.id === styleOpenId);
  if (open) return styleDetail(open);
  return `<div class="heading library-heading"><div><h1 id="library-title" tabindex="-1">Styles</h1><p class="muted">What your work should look like, built from your references. Agents read each one as a Markdown file.</p></div>
      <button type="button" class="header-add" data-styles="new">+ New style</button></div>
    ${db.styles.length ? `<div class="style-grid">${db.styles.map(style => {
      const s = styleSummary(style);
      return `<button type="button" class="style-card" data-styles="open" data-value="${escape(style.id)}">
        <span class="style-thumbs">${s.refs.slice(0, 4).map(ref => `<span style="background-image:url('${escape(ref.photo || '')}')"></span>`).join('')}</span>
        <strong>${escape(style.name)}</strong>${swatchRow(s.palette)}<small>${s.refs.length} ${s.refs.length === 1 ? 'reference' : 'references'} · ${escape(style.versions?.at(-1)?.v || 'v1')}</small></button>`;
    }).join('')}</div>` : `<section class="import-start module-empty-state"><h2>No styles yet</h2><p class="muted">Open a reference and choose “Add to a style”, or start one here.</p></section>`}`;
}

function styleDetail(style) {
  const s = styleSummary(style);
  return `<div class="detail-bar"><button type="button" class="back-link" data-styles="back"><svg class="back-arrow" width="11" height="8" viewBox="0 0 11 8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H1.5M4.2 1.3 1.5 4l2.7 2.7"/></svg><span>Styles</span></button>
      <span class="row"><button type="button" data-styles="copy" data-value="${escape(style.id)}">Copy</button><button type="button" class="primary" data-styles="download" data-value="${escape(style.id)}">Download .md</button></span></div>
    <div class="style-head"><label class="visually-hidden" for="style-name">Style name</label><input id="style-name" class="style-title" data-style-name="${escape(style.id)}" value="${escape(style.name)}">
      <p class="detail-cite">Style · ${escape(style.versions?.at(-1)?.v || 'v1')} · ${s.refs.length} ${s.refs.length === 1 ? 'reference' : 'references'}</p></div>
    <div class="detail-grid style-detail-grid">
      <div>
        <dl class="detail-facts">
          <div><dt>Palette</dt><dd>${s.palette.length ? swatchRow(s.palette, true) + `<p class="muted">${s.palette.map(p => `${escape(p.w)} ${escape(p.c.toUpperCase())}`).join(' · ')}</p>` : '<span class="muted">Comes from the colours in its references.</span>'}</dd></div>
          <div><dt>Keep</dt><dd><textarea class="detail-note" data-style-list="keep" data-value="${escape(style.id)}" rows="3" aria-label="Keep, one per line">${escape(s.keep.join('\n'))}</textarea></dd></div>
          <div><dt>Avoid</dt><dd><textarea class="detail-note" data-style-list="avoid" data-value="${escape(style.id)}" rows="3" aria-label="Avoid, one per line" placeholder="Crossed-out traits land here">${escape(s.avoid.join('\n'))}</textarea></dd></div>
          <div><dt>Versions</dt><dd>${(style.versions || []).slice().reverse().map(v => `<p class="style-version"><span class="v">${escape(v.v)}</span>${escape(v.change)} <span class="muted">· ${escape(fmtDate(v.date))}</span></p>`).join('')}</dd></div>
        </dl>
        <section class="detail-section"><h2>References</h2>
          <div class="organize-grid style-refs">${s.refs.map(ref => `<div class="style-ref"><button type="button" class="organize-card" data-organize="open" data-value="${escape(ref.id)}">${organizeArt(ref)}<strong>${escape(ref.title)}</strong></button>
            <button type="button" class="text-link muted" data-styles="remove-ref" data-value="${escape(style.id)}" data-ref="${escape(ref.id)}">Remove</button></div>`).join('') || '<p class="muted">Open a reference and choose “Add to a style”.</p>'}</div></section>
      </div>
      <div class="style-md"><div class="style-md-head"><span>${escape(slugify(style.name))}.md</span></div><pre>${escape(styleMarkdown(style))}</pre></div>
    </div>`;
}

document.addEventListener('click', event => {
  const el = event.target.closest('[data-styles]');
  if (!el) return;
  const action = el.dataset.styles;
  const style = db.styles.find(s => s.id === el.dataset.value);
  if (action === 'new') return newStyle();
  if (action === 'open') { styleOpenId = el.dataset.value; organizeReferenceId = ''; return go('Styles'); }
  if (action === 'back') { styleOpenId = ''; return render(); }
  if (action === 'download' && style) return downloadStyle(style);
  if (action === 'copy' && style) return copy(styleMarkdown(style));
  if (action === 'remove-ref' && style) {
    const ref = db.refs.find(r => r.id === el.dataset.ref);
    style.refs = style.refs.filter(id => id !== el.dataset.ref);
    bumpStyle(style, `Removed ${ref?.title || 'a reference'}`);
    return render();
  }
});

document.addEventListener('change', event => {
  const t = event.target;
  if (t.dataset.styleName) {
    const style = db.styles.find(s => s.id === t.dataset.styleName);
    const name = t.value.trim();
    if (style && name && name !== style.name) { bumpStyle(style, `Renamed from ${style.name}`); style.name = name; save(); render(); }
  }
  if (t.dataset.styleList) {
    const style = db.styles.find(s => s.id === t.dataset.value);
    if (!style) return;
    const typed = t.value.split('\n').map(x => x.trim()).filter(Boolean);
    const auto = styleSummary({ ...style, keep: [], avoid: [], unkeep: [], unavoid: [] });
    const field = t.dataset.styleList;
    // What's typed becomes the list. Lines that came from the references and were deleted stay out.
    style[field] = typed;
    style[field === 'keep' ? 'unkeep' : 'unavoid'] = auto[field].filter(k => !typed.includes(k));
    bumpStyle(style, `${field === 'keep' ? 'Keep' : 'Avoid'} list edited`);
    render();
  }
});
