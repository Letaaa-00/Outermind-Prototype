'use strict';

(() => {
  const root=document.getElementById('community-page');
  const embedded=!!document.getElementById('om-desktop');
  const folders={references:'Design References',flows:'Interface Flows',research:'Research & Ideation',skills:'Skills'};
  const templates=[
    {id:'material-index',title:'The material index',folder:'references',kind:'Texture',art:'material',
      description:'Build a tactile moodboard from woven surfaces, printed textures and a working color palette.',
      sources:['loom-close-up.heic','Warm paper and ink','starter-market-palette'],
      steps:['Collect a close-up of a material and a print made with a different process. Note the scale and the light in each image.','Pull one ground color, one ink color and one accent. Pair each swatch with the surface it came from.','Apply the combination to a single layout. Record which texture stays legible behind type.']},
    {id:'type-specimen',title:'Type in the wild',folder:'references',kind:'Type',art:'type',
      description:'Compare an alphabet specimen with lettering made to be read across a street.',
      sources:['font-specimen.pdf','Hand-painted market signs'],
      steps:['Compare a display face and a hand-painted sign using the same headline.','Set the headline at phone size and at poster size. Mark the letters that become hard to distinguish.','Save your chosen pairing with its reading distance and minimum size.']},
    {id:'checkout-sequence',title:'The checkout sequence',folder:'flows',kind:'Flow',art:'checkout',
      description:'Map the point where a shopper checks the order, commits and sees confirmation.',
      sources:['Marketplace checkout','Review an order'],
      steps:['Map Basket → Review → Payment → Confirmation. Give each screen a single decision.','Compare when each example exposes the total, delivery and edit controls.','Walk through a changed order and a declined payment. Mark the route back to review.']},
    {id:'field-notes',title:'Field notes to findings',folder:'research',kind:'Research',art:'field',
      description:'Turn an observation and a verbatim quote into a finding you can test.',
      sources:['Market visit observations','starter-vendor-research'],
      steps:['Record the location, task and what the participant did. Keep their exact words on a separate line.','Group two observations that suggest the same difficulty. Record an alternative explanation.','Write one question for the next interview and link it back to the original evidence.']},
    {id:'three-directions',title:'Three directions, one brief',folder:'skills',kind:'Skill',art:'directions',
      description:'A skill for turning approved references into three comparable prototype directions.',
      sources:['starter-pre-prototype','SKILL.md'],
      steps:['Ask for the brief, the chosen Knowledge Link and permission to read the references.','Present three visual directions. For each, name the reference, the design choice and the trade-off.','Wait for a direction and a source flow. Build three connected screens and retain the source credits.']},
    {id:'permission-flow',title:'Permission by design',folder:'flows',kind:'Flow',art:'permission',
      description:'Design the path from an access request to a decision and a visible receipt.',
      sources:['starter-import-flow','starter-mcp-guide'],
      steps:['Show the app, purpose and exact scope before approval.','Provide both approval and decline paths. In each path, show what the tool can read.','Return to the same task with a receipt and a way to close the ticket.']},
    {id:'idea-interview',title:'The first interview',folder:'research',kind:'Ideation',art:'interview',
      description:'Use one client conversation to narrow a broad idea into a testable concept.',
      sources:['Ideation 4 · Start with a client','Seller interviews'],
      steps:['Ask the participant to describe the last time they tried the task.','Write down the moment they changed course and what information they needed.','Sketch one intervention for that moment and define what you expect to observe.']},
    {id:'handoff-review',title:'A better design handoff',folder:'skills',kind:'Skill',art:'handoff',
      description:'Review decisions, edge cases and outstanding questions before sharing a prototype.',
      sources:['handoff-checklist.md','starter-interface-review'],
      steps:['Identify the task and the decision the prototype supports.','Walk through success, cancellation and retry. Check keyboard focus at each transition.','Attach the approved references, note unresolved questions and name who should review them.']}
  ];
  const byId=new Map(templates.map(t=>[t.id,t]));
  const featured=templates[0];
  const imagePath=key=>'library-assets/'+referencePreviews[key][0];
  const refId=t=>'community-'+t.id;
  const inLibrary=t=>embedded && db.refs.some(r=>r.id===refId(t));
  let filter='',query='',selected=null,catalogScroll=0,returnId='';
  const scroller=()=>embedded?root:document.scrollingElement;
  const route=t=>'#template/'+t.id;
  const art=t=>'<div class="com-art com-art-'+t.art+'" aria-hidden="true">'+t.sources.map(key=>'<img src="'+imagePath(key)+'" alt="" draggable="false">').join('')+'</div>';
  const itemLink=(t,classes,body)=>'<a class="'+classes+'" href="community.html'+route(t)+'" data-template="'+t.id+'">'+body+'</a>';
  const wordmark='<div class="com-brand"><img src="outermind.png" alt=""><strong>OuterMind</strong><span>Community</span></div>';
  function shell(content) {
    if(embedded) {
      const hash=selected?route(selected):'';
      document.querySelector('.om-community-tab-link').href='community.html'+hash;
      document.querySelector('.om-address').textContent='outermind.studio/community'+hash;
    } else document.title=selected?selected.title+' · OuterMind Community':'OuterMind Community';
    root.innerHTML='<div class="com-top"><div class="com-wrap">'+wordmark+'<a class="com-nav" href="community.html" data-browse>Browse templates</a></div></div><div class="com-wrap com-content">'+content+'</div>';
  }
  function card(t) {
    return itemLink(t,'com-card',art(t)+'<span class="com-card-title">'+t.title+'</span><small>'+folders[t.folder]+'</small>');
  }
  function updateResults() {
    const term=query.trim().toLowerCase();
    const items=templates.filter(t=>(filter || term || t!==featured) && (!filter || t.folder===filter) &&
      (!term || [t.title,t.kind,folders[t.folder],t.description,...t.sources].join(' ').toLowerCase().includes(term)));
    root.querySelector('.com-feature').hidden=!!(term || filter);
    root.querySelector('.com-grid').innerHTML=items.map(card).join('');
    root.querySelector('.com-empty').hidden=!!items.length;
    root.querySelector('.com-count').textContent=items.length+' template'+(items.length===1?'':'s');
    root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
  }
  function catalog() {
    selected=null;
    shell('<section class="com-feature"><div class="com-feature-copy"><small>Featured template</small><h1 tabindex="-1">'+featured.title+'</h1><p>'+featured.description+'</p>'+itemLink(featured,'com-primary','Explore template <span aria-hidden="true">↗</span>')+'</div>'+art(featured)+'</section>'+
      '<section class="com-list"><div class="com-list-head"><h2 tabindex="-1">Explore templates</h2><label class="com-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search templates…" aria-label="Search templates"></label></div>'+
      '<div class="com-filters" role="group" aria-label="Filter by module">'+[['','All templates'],...Object.entries(folders)].map(([id,name])=>'<button type="button" data-filter="'+id+'">'+name+'</button>').join('')+'</div><span class="com-count" role="status"></span>'+
      '<div class="com-grid"></div><div class="com-empty" hidden><p>No matching templates.</p><button type="button" data-clear>Clear filters</button></div></section>');
    root.querySelector('input').value=query;
    updateResults();
  }
  function detail(t) {
    selected=t;
    const added=inLibrary(t);
    const action=embedded?'<button type="button" class="com-primary" data-use>'+ (added?'View in Library':'Add to Library')+'</button>':
      '<a class="com-primary" href="index.html#community/'+t.id+'">Open in OuterMind <span aria-hidden="true">↗</span></a>';
    shell('<a href="community.html" class="com-back" data-back>‹ All templates</a><section class="com-detail">'+art(t)+'<div class="com-detail-copy"><small>'+folders[t.folder]+'</small><h1 tabindex="-1">'+t.title+'</h1><p>'+t.description+'</p>'+action+'<p class="com-destination" role="status">'+(added?'Saved in ':'Library folder · ')+folders[t.folder]+'</p></div></section>'+
      '<div class="com-details"><section><h2>How to use it</h2><ol>'+t.steps.map(s=>'<li>'+s+'</li>').join('')+'</ol></section>'+
      '<section><h2>Source material</h2><ul>'+t.sources.map(key=>{
        const [,url,credit]=referencePreviews[key];
        const title=url?'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+credit+' ↗</a>':credit;
        return '<li><img src="'+imagePath(key)+'" alt=""><span>'+title+'</span></li>';
      }).join('')+'</ul></section></div>');
    scroller().scrollTop=0;
    root.querySelector('h1').focus({preventScroll:true});
  }
  function returnToCatalog() {
    catalog();
    scroller().scrollTop=catalogScroll;
    const target=returnId && root.querySelector('[data-template="'+returnId+'"]');
    (target || root.querySelector('h2')).focus({preventScroll:true});
  }
  function navigate(t) {
    if(!selected && t) {catalogScroll=scroller().scrollTop;returnId=t.id;}
    if(embedded) {if(t) detail(t);else returnToCatalog();return;}
    const hash=t?route(t):'';
    if(location.hash!==hash) location.hash=hash;
  }
  root.addEventListener('input',event=>{
    if(event.target.type==='search') {query=event.target.value;updateResults();}
  });
  root.addEventListener('click',event=>{
    const el=event.target.closest('button,a');
    if(!el || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if(el.hasAttribute('data-template')) {event.preventDefault();navigate(byId.get(el.dataset.template));return;}
    if(el.hasAttribute('data-back') || el.hasAttribute('data-browse')) {
      event.preventDefault();
      if(el.hasAttribute('data-browse')) {returnId='';catalogScroll=0;filter='';query='';}
      if(selected) navigate(null);
      else if(el.hasAttribute('data-browse')) {catalog();root.querySelector('.com-list').scrollIntoView({block:'start'});root.querySelector('h2').focus({preventScroll:true});}
      return;
    }
    if(el.hasAttribute('data-filter')) {filter=el.dataset.filter;updateResults();return;}
    if(el.hasAttribute('data-clear')) {filter='';query='';root.querySelector('input').value='';updateResults();root.querySelector('input').focus();return;}
    if(!el.hasAttribute('data-use') || !selected || !embedded) return;
    const t=selected;
    if(inLibrary(t)) {window.dispatchEvent(new CustomEvent('outermind:open-library-item',{detail:refId(t)}));return;}
    const credits=t.sources.map(key=>referencePreviews[key][2]);
    const text=t.steps.map((s,i)=>(i+1)+'. '+s).join('\n\n')+'\n\nSource material\n'+t.sources.map(key=>{
      const [,url,credit]=referencePreviews[key];return credit+(url?' · '+url:'');
    }).join('\n');
    const ref={id:refId(t),title:t.title,moduleId:t.folder,kind:t.kind,source:'OuterMind Community',capture:'Community template',
      previewKey:t.sources[0],credit:credits.join(' · '),reason:t.description,text};
    if(t.folder==='skills') ref.fileName=t.id+'.md';
    const prior=db.refs;db.refs=[ref,...prior];
    if(!save()) {db.refs=prior;root.querySelector('.com-destination').textContent='Could not save to the library. Please try again.';return;}
    render();
    el.textContent='View in Library';
    root.querySelector('.com-destination').textContent='Saved in '+folders[t.folder];
  });

  if(embedded) {
    document.addEventListener('click',event=>{
      if(event.target.closest('[data-community-launch]')) {
        dialog('<div class="com-launch">'+art(featured)+'<div class="com-launch-copy"><h2 id="com-launch-title">OuterMind Community</h2><p>Browse design references, flows, research templates and skills to use in your workspace.</p></div><div class="com-launch-actions"><button type="button" data-close>Cancel</button><button type="button" class="primary" data-open-community>Open in Chrome ↗</button></div></div>');
        const modal=document.getElementById('dialog');
        modal.setAttribute('aria-labelledby','com-launch-title');
        modal.addEventListener('close',()=>modal.removeAttribute('aria-labelledby'),{once:true});
      }
      if(event.target.closest('[data-open-community]')) {
        document.getElementById('dialog').close();
        window.dispatchEvent(new Event('outermind:open-community'));
      }
    });
    window.addEventListener('outermind:community-visible',()=>{if(selected) detail(selected);else catalog();});
    window.addEventListener('outermind:reset-preview-setup',()=>{query='';filter='';selected=null;catalogScroll=0;returnId='';});
    function openSharedTemplate() {
      const t=byId.get(location.hash.replace(/^#community\//,''));
      if(!t) return;
      window.dispatchEvent(new Event('outermind:open-community'));detail(t);
      history.replaceState(null,'',location.href.split('#')[0]);
    }
    window.addEventListener('load',openSharedTemplate);
    window.addEventListener('hashchange',openSharedTemplate);
  } else {
    function readLocation() {
      const t=byId.get(location.hash.replace(/^#template\//,''));
      if(t) detail(t);else returnToCatalog();
    }
    window.addEventListener('hashchange',readLocation);
    if(location.hash) readLocation();else catalog();
  }
})();
