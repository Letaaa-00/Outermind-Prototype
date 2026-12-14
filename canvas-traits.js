/* Canvas: a reference card shows its traits around it.
   Colours sit along the top as swatches, Mood and Light on the left,
   Layout, Texture and Subject on the right, and the parts you marked
   (samples) as small crops underneath, with your note.
   Crossed-out and hidden traits are left out.
   Each card can fold its traits away (node.traits === false). */

const CVS_TRAIT_SIDE = 178, CVS_TRAIT_TOP = 70;
const cvsTraitsOpen = node => !!node?.refId && !node.sample && (!node.role || node.role === 'whole') && node.traits !== false;

function cvsTraitBits(ref) {
  ensureTraits(ref);
  const samples = typeof markedAreas === 'function' ? markedAreas(ref) : [];
  const note = String(ref.reason || '').trim();
  return { samples, note };
}

// Room a card needs around it for its traits (used when placing and fitting).
function cvsTraitPad(node) {
  if (!cvsTraitsOpen(node)) return { side: 0, top: 0, bottom: 0 };
  const ref = db.refs.find(r => r.id === node.refId);
  const bits = ref ? cvsTraitBits(ref) : { samples: [], note: '' };
  return { side: CVS_TRAIT_SIDE, top: CVS_TRAIT_TOP, bottom: (bits.samples.length ? 104 : 0) + (bits.note ? 52 : 0) };
}

function cvsTraitGroup(ref, row) {
  const items = liveTraits(ref, row);
  if (!items.length) return '';
  return `<div class="cvs-tgroup is-${row.toLowerCase()}"><small>${escape(row === 'Composition' ? 'Layout' : row)}</small><span>${items.map(t =>
    `<em>${t.region ? `<b class="cvs-tcrop" style="${regionArt(ref, t.region)}"></b>` : ''}${escape(t.w)}</em>`).join('')}</span></div>`;
}

function cvsTraitsHtml(node) {
  const ref = db.refs.find(r => r.id === node.refId);
  if (!ref || typeof liveTraits !== 'function') return '';
  const open = cvsTraitsOpen(node);
  const toggle = `<button type="button" class="cvs-traits-toggle" data-cvs="traits" data-node="${escape(node.id)}" aria-pressed="${open}">${open ? 'Hide traits' : 'Traits'}</button>`;
  if (!open) return toggle;
  const { samples, note } = cvsTraitBits(ref);
  const left = ['Mood', 'Light'].map(row => cvsTraitGroup(ref, row)).join('');
  const right = ['Composition', 'Texture', 'Subject'].map(row => cvsTraitGroup(ref, row)).join('');
  const colours = liveTraits(ref, 'Colour');
  const top = colours.length ? `<div class="cvs-tcolours">${colours.map(t => `<span><i style="background:${escape(t.c || 'transparent')}"${t.c ? '' : ' class="is-empty"'}></i><small>${escape(t.w)}</small></span>`).join('')}</div>` : '';
  const below = samples.length || note ? `<div class="cvs-tbelow">${samples.length ? `<div class="cvs-tsamples">${samples.map(a =>
      `<span><b style="${regionArt(ref, a.t.region)}"></b><small>${escape(a.t.w)}</small></span>`).join('')}</div>` : ''}${note ? `<p class="cvs-tnote">“${escape(note.length > 110 ? note.slice(0, 108) + '…' : note)}”</p>` : ''}</div>` : '';
  return `${toggle}<div class="cvs-traits" aria-label="Traits of ${escape(ref.title)}">${top}${left ? `<div class="cvs-tside is-left">${left}</div>` : ''}${right ? `<div class="cvs-tside is-right">${right}</div>` : ''}${below}</div>`;
}

function cvsToggleTraits(id) {
  const node = cvsNode(id);
  if (!node) return;
  cvsPersist({...cvs.board, nodes: cvs.board.nodes.map(n => n.id === id ? {...n, traits: !cvsTraitsOpen(n)} : n)});
  cvsRenderAll();
}
