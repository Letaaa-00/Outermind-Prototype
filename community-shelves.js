'use strict';

/* Community: shared modules, shown as shelves. Each shelf previews the first four references of a
   module someone made, with See all. These are SAMPLE modules assembled from the library's own
   images until real sharing exists; the page says so. */

let communityModuleId = '';

const communitySamples = [
  {id:'warm-handmade', title:'Warm and handmade', by:'Mara L.', note:'Paper, print and things made by hand.', ids:['ref-01','ref-13','ref-19','ref-20','ref-07','ref-15']},
  {id:'street-signs', title:'Streets and signs', by:'Jonah K.', note:'Photographs and lettering found outdoors.', ids:['ref-26','ref-28','ref-29','ref-30','ref-03','ref-32']},
  {id:'identity-systems', title:'Identity systems', by:'Dev P.', note:'Marks, stamps and labels that hold together.', ids:['ref-14','ref-25','ref-24','ref-27','ref-11','ref-33']},
  {id:'flat-colour', title:'Flat colour illustration', by:'Ines R.', note:'Limited palettes and confident shapes.', ids:['ref-02','ref-12','ref-21','ref-20','ref-04','ref-17']},
  {id:'editorial-layouts', title:'Editorial layouts', by:'Sam O.', note:'Spreads, grids and pacing.', ids:['ref-08','ref-09','ref-06','ref-18','ref-04','ref-17']}
];

const communityRefs = sample => sample.ids.map(id => db.refs.find(ref => ref.id === id)).filter(Boolean);

function communityView() {
  const sample = communitySamples.find(item => item.id === communityModuleId);
  if (sample) {
    const refs = communityRefs(sample);
    return `<div class="detail-top"><button type="button" class="back-link" data-community="back">${cvsBackArrow}<span>Community</span></button></div>
      <div class="heading library-heading"><div><h1 id="library-title">${escape(sample.title)}</h1><p class="com-by">Shared by ${escape(sample.by)} · ${refs.length} references</p></div></div>
      <section class="design-shelf all-saves">${organizeCards(refs)}</section>`;
  }
  return `<div class="heading library-heading"><div><h1 id="library-title">Community</h1><p class="com-by">Collections people have shared. Sample content for now.</p></div></div>
    ${communitySamples.map(item => {
      const refs = communityRefs(item);
      return `<section class="organize-section design-shelf"><header><h2>${escape(item.title)} <small>by ${escape(item.by)}</small></h2><button type="button" data-community="open" data-value="${item.id}">See all</button></header>${organizeCards(refs.slice(0, 4))}</section>`;
    }).join('')}`;
}

document.addEventListener('click', event => {
  const control = event.target.closest('[data-community]');
  if (!control || $('om-workspace').hidden) return;
  communityModuleId = control.dataset.community === 'open' ? control.dataset.value : '';
  render();
  window.scrollTo(0, 0);
});
