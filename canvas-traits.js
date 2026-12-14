/* Canvas: a reference card shows its traits around it.
   Mood and Light sit on the left, Composition, Texture and Subject on the right,
   colours along the top. Crossed-out and hidden traits are left out.
   Each card can fold its traits away (node.traits === false). */

const CVS_TRAIT_SIDE = 168, CVS_TRAIT_TOP = 44;
const cvsTraitsOpen = node => !!node?.refId && !node.sample && (!node.role || node.role === 'whole') && node.traits !== false;

function cvsTraitGroup(ref, row) {
  const items = liveTraits(ref, row);
  if (!items.length) return '';
  return `<div class="cvs-tgroup"><small>${escape(row === 'Composition' ? 'Layout' : row)}</small><span>${items.map(t => `<em>${escape(t.w)}</em>`).join('')}</span></div>`;
}

function cvsTraitsHtml(node) {
  const ref = db.refs.find(r => r.id === node.refId);
  if (!ref || typeof liveTraits !== 'function') return '';
  ensureTraits(ref);
  const toggle = `<button type="button" class="cvs-traits-toggle" data-cvs="traits" data-node="${escape(node.id)}" aria-pressed="${cvsTraitsOpen(node)}" title="${cvsTraitsOpen(node) ? 'Hide traits' : 'Show traits'}">${cvsTraitsOpen(node) ? 'Hide traits' : 'Traits'}</button>`;
  if (!cvsTraitsOpen(node)) return toggle;
  const left = ['Mood', 'Light'].map(row => cvsTraitGroup(ref, row)).join('');
  const right = ['Composition', 'Texture', 'Subject'].map(row => cvsTraitGroup(ref, row)).join('');
  const colours = liveTraits(ref, 'Colour');
  const top = colours.length ? `<div class="cvs-tcolours">${colours.map(t => `<span>${t.c ? `<i style="background:${escape(t.c)}"></i>` : ''}${escape(t.w)}</span>`).join('')}</div>` : '';
  return `${toggle}<div class="cvs-traits" aria-label="Traits of ${escape(ref.title)}">${top}${left ? `<div class="cvs-tside is-left">${left}</div>` : ''}${right ? `<div class="cvs-tside is-right">${right}</div>` : ''}</div>`;
}

function cvsToggleTraits(id) {
  const node = cvsNode(id);
  if (!node) return;
  const next = {...cvs.board, nodes: cvs.board.nodes.map(n => n.id === id ? {...n, traits: !cvsTraitsOpen(n)} : n)};
  cvsPersist(next);
  cvsRenderAll();
}
