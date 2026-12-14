'use strict';

/* Community: shared modules, shown as shelves. Each shelf previews the first four references of a
   module someone made, with See all. These are SAMPLE modules assembled from the library's own
   images until real sharing exists; the page says so. */

let communityModuleId = '';

const communitySamples = [
  {id:'printed-ephemera', title:'Printed ephemera', by:'Theo B.', note:'Stickers, napkins, invitations and lettering from small print jobs.', items:[
    {title:'Scratch and sniff sticker', kind:'Print', photo:'library-assets/community/scratch-and-sniff.jpg'},
    {title:'McDonnell\u2019s cocktail napkin', kind:'Identity', photo:'library-assets/community/mcdonnells-napkin.jpg'},
    {title:'Galleria d\u2019Arte del Naviglio invitation, 1959', kind:'Print', photo:'library-assets/community/naviglio-invitation-1959.jpg'},
    {title:'Blanch\u2019s script lettering', kind:'Type', photo:'library-assets/community/blanchs-script.jpg'}]},
  {id:'warm-handmade', title:'Warm and handmade', by:'Mara L.', note:'Paper, print and things made by hand.', ids:['ref-01','ref-13','ref-19','ref-20','ref-07','ref-15']},
  {id:'street-signs', title:'Streets and signs', by:'Jonah K.', note:'Photographs and lettering found outdoors.', ids:['ref-26','ref-28','ref-29','ref-30','ref-03','ref-32']},
  {id:'identity-systems', title:'Identity systems', by:'Dev P.', note:'Marks, stamps and labels that hold together.', ids:['ref-14','ref-25','ref-24','ref-27','ref-11','ref-33']},
  {id:'flat-colour', title:'Flat colour illustration', by:'Ines R.', note:'Limited palettes and confident shapes.', ids:['ref-02','ref-12','ref-21','ref-20','ref-04','ref-17']},
  {id:'editorial-layouts', title:'Editorial layouts', by:'Sam O.', note:'Spreads, grids and pacing.', ids:['ref-08','ref-09','ref-06','ref-18','ref-04','ref-17']}
];

const communityStore = 'outermind-shared-v1';
const communityMine = () => { try { return (JSON.parse(localStorage.getItem(communityStore)) || []).map(item => ({...item, mine:true})); } catch { return []; } };
const communitySaveMine = list => { try { localStorage.setItem(communityStore, JSON.stringify(list.map(({mine, ...item}) => item))); return true; } catch { return false; } };
const communityAll = () => [...communityMine(), ...communitySamples];
const communityRefs = sample => sample.items
  ? sample.items.map((item, index) => ({id:'cm-' + sample.id + '-' + index, source:'', year:'', ...item}))
  : sample.ids.map(id => db.refs.find(ref => ref.id === id)).filter(Boolean);

function communityView() {
  const sample = communityAll().find(item => item.id === communityModuleId);
  if (sample) {
    const refs = communityRefs(sample);
    return `<div class="detail-top"><button type="button" class="back-link" data-community="back">${cvsBackArrow}<span>Community</span></button></div>
      <div class="heading library-heading"><div><h1 id="library-title">${escape(sample.title)}</h1><p class="com-by">Shared by ${escape(sample.by)} · ${refs.length} references</p></div><span class="com-actions"><button type="button" class="header-add" data-agent="community">Send to agent<svg class="send-arrow" width="11" height="8" viewBox="0 0 11 8" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4h8.5M6.8 1.3 9.5 4 6.8 6.7"/></svg></button>${sample.mine ? '<button type="button" class="header-add" data-community="unshare">Stop sharing</button>' : ''}</span></div>
      <section class="design-shelf all-saves">${organizeCards(refs)}</section>`;
  }
  return `<div class="heading library-heading"><div><h1 id="library-title">Community</h1></div><button type="button" class="header-add" data-community="share">+ Share a collection</button></div>
    ${communityAll().map(item => {
      const refs = communityRefs(item);
      return `<section class="organize-section design-shelf com-shelf"><header><h2>${escape(item.title)} <small>${item.mine ? 'by you' : 'by ' + escape(item.by)}</small></h2><button type="button" data-community="open" data-value="${item.id}">See all</button></header>${organizeCards(refs.slice(0, 4))}</section>`;
    }).join('')}`;
}

function communityShare() {
  const ids = [...new Set([...starterModuleIds, ...workspaceSetup().modules])].filter(id => db.refs.some(ref => ref.moduleId === id));
  if (!ids.length) return dialog('<div class="stack"><h2>Share a collection</h2><p class="cvs-confirm">Save a few references to a collection first, then you can share it here.</p><div class="row right"><button type="button" data-close>Close</button></div></div>');
  dialog(`<div class="stack"><h2>Share a collection</h2>
    <p class="cvs-confirm">Pick one of your collections to show on Community. Sharing is stored on this device for now, and nobody else sees it yet.</p>
    <label>Collection<select name="collection">${ids.map(id => `<option value="${escape(id)}">${escape(workspaceModules[id]?.[0] || id)} (${db.refs.filter(ref => ref.moduleId === id).length})</option>`).join('')}</select></label>
    <label>One line about it <input name="note" maxlength="90" placeholder="Optional"></label>
    ${dialogButtons('Share')}</div>`, data => {
    const id = data.get('collection'), refs = db.refs.filter(ref => ref.moduleId === id);
    const title = workspaceModules[id]?.[0] || id;
    const mine = communityMine().filter(item => item.id !== 'mine-' + id);
    if (!communitySaveMine([{id:'mine-' + id, title, by:'You', note:data.get('note') || '', ids:refs.map(ref => ref.id)}, ...mine])) return false;
    communityModuleId = ''; render();
    return true;
  });
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-community]');
  if (!control || $('om-workspace').hidden) return;
  const action = control.dataset.community;
  if (action === 'share') return communityShare();
  if (action === 'unshare') communitySaveMine(communityMine().filter(item => item.id !== communityModuleId));
  communityModuleId = action === 'open' ? control.dataset.value : '';
  render();
  window.scrollTo(0, 0);
});
