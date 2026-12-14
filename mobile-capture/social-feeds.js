/* Local, simulated social feeds. Only an OuterMind capture writes to the phone inbox. */
const socialFeed = (() => {
  const drawings={
    home:'<path class="sf-home" d="m3 10 9-8 9 8v11h-6v-7H9v7H3z"/>',search:'<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5 5"/>',
    heart:'<path d="M20.8 4.9a5.4 5.4 0 0 0-7.8 0L12 6l-1.1-1.1a5.4 5.4 0 0 0-7.8 7.5L12 21l8.9-8.6a5.4 5.4 0 0 0-.1-7.5z"/>',
    comment:'<path d="M21 11.5a8.8 8.8 0 0 1-9.1 8.7 10 10 0 0 1-3.1-.5L3.2 21l1.4-5.1a8 8 0 0 1-1.7-4.8 9 9 0 0 1 18.1.4z"/>',
    send:'<path d="m22 2-7 20-4.6-8.4L2 9zM10.4 13.6 22 2"/>',bookmark:'<path d="M5 3h14v18l-7-4.6L5 21z"/>',
    more:'<g fill="currentColor" stroke="none"><circle cx="4" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="20" cy="12" r="1.6"/></g>',
    repeat:'<path d="m2 8 4-4 4 4M6 5v10a3 3 0 0 0 3 3h3m10-2-4 4-4-4m4 3V9a3 3 0 0 0-3-3h-3"/>',
    stats:'<path d="M5 21V11m5 10V3m5 18v-8m5 8V7"/>',bell:'<path d="M4 17h16l-2-3V9A6 6 0 0 0 6 9v5zM9 20a3 3 0 0 0 6 0"/>',
    plus:'<path d="M12 3v18M3 12h18"/>',back:'<path d="m12 4-8 8 8 8M4 12h17"/>',close:'<path d="m5 5 14 14m0-14L5 19"/>',
    reels:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m9 3 4 6m2-6 4 6M3 9h18m-11 3 5 3-5 3z"/>',
    mail:'<rect x="2.5" y="4" width="19" height="16" rx="4"/><path d="m3 6 9 7 9-7"/>',
    list:'<path d="M5 7h14M5 12h14M5 17h9"/>',up:'<path d="M12 16V3m-4 4 4-4 4 4M4 15v5h16v-5"/>'
  };
  const ui={page:'feed',id:null,tab:'For you',scroll:0,back:[],slide:new Map(),liked:new Set(),saved:new Set(),reposted:new Set(),query:'',draft:''};
  const app=()=>additionalSources[state.activeApp];
  const ig=()=>state.activeApp==='instagram';
  const posts=()=>app().items;
  const find=id=>posts().find(p=>p.id===id);
  const action=(name,id='')=>' data-social="'+name+'"'+(id?' data-post="'+id+'"':'');
  const svg=g=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+drawings[g]+'</svg>';
  function ctl(name,label,g,id='',tail='',attrs=''){
    return '<button type="button" class="sf-icon" aria-label="'+label+'"'+action(name,id)+' '+attrs+'>'+svg(g)+tail+'</button>';
  }
  const avatar=(art,cls='sf-avatar')=>'<img class="'+cls+'" draggable="false" alt="" src="'+assets[art]+'">';
  const mine=()=>avatar('floral');
  const head=(left,middle,right)=>'<header class="sf-head">'+left+middle+right+'</header>';
  function reset(){Object.assign(ui,{page:'feed',id:null,tab:'For you',scroll:0,back:[],query:''})}
  function current(){
    if(['story','detail','reels','options'].includes(ui.page))return find(ui.id);
    if(!['feed','saved','search'].includes(ui.page))return null;
    const area=view.querySelector('.sf-scroll');if(!area)return null;
    const r=area.getBoundingClientRect();let best=null,height=0;
    for(const row of area.querySelectorAll('[data-feed-post]')){
      const b=row.getBoundingClientRect(),visible=Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top);
      if(visible>height){height=visible;best=find(row.dataset.feedPost)}
    }
    return best;
  }
  function toolbar(){
    const profile='<button class="sf-icon" aria-label="Profile and saved posts"'+action('saved')+'>'+mine()+'</button>';
    const home=ctl('feed','Home feed','home','','',ui.page==='feed'?'aria-current="page"':'');
    const search=ctl('search','Search posts','search');
    return '<nav class="sf-nav" aria-label="'+app().label+' navigation">'+(ig()
      ?home+ctl('reels','Reels','reels')+ctl('messages','Messages','send')+search+profile
      :home+search+ctl('saved','Bookmarks','bookmark')+ctl('activity','Notifications','bell')+ctl('messages','Messages','mail'))+'</nav>';
  }
  function stories(){
    const bubble=(p,own)=>'<button class="sf-story-btn"'+action(own?'saved':'story',own?'':p.id)+' aria-label="'+(own?'Your story and profile':'View story by '+p.author)+'"><span class="sf-ring'+(own?' mine':'')+'">'+avatar(own?'floral':p.avatar)+'</span><small>'+(own?'Your story':p.handle)+'</small></button>';
    return '<div class="sf-stories">'+bubble(null,true)+posts().map(p=>bubble(p,false)).join('')+'</div>';
  }
  function like(p){
    const on=ui.liked.has(p.id);
    return ctl('like',on?'Unlike':'Like','heart',p.id,String(p.likes+(on?1:0)),'aria-pressed="'+on+'"');
  }
  function bookmark(p){
    const on=ui.saved.has(p.id);
    return ctl('bookmark',on?'Remove bookmark':'Bookmark post','bookmark',p.id,'','aria-pressed="'+on+'"');
  }
  function igPost(p){
    const i=ui.slide.get(p.id)||0;
    return '<article class="sf-ig-post" data-feed-post="'+p.id+'"><header class="sf-post-head">'+avatar(p.avatar)+'<div><span class="sf-name">'+p.handle+'</span><small class="sf-sub">'+p.place+'</small></div>'+ctl('options','Post options','more',p.id)+'</header>'+
      '<div class="sf-media"><div class="sf-slides" data-gallery="'+p.id+'">'+p.photos.map((art,n)=>'<button class="sf-slide"'+action('detail',p.id)+' aria-label="Open '+p.name+', photo '+(n+1)+'">'+avatar(art,'sf-photo')+'</button>').join('')+'</div><span class="sf-counter">'+(i+1)+'/'+p.photos.length+'</span></div>'+
      '<div class="sf-dots">'+p.photos.map((_,n)=>'<button aria-label="Photo '+(n+1)+' of '+p.photos.length+'" aria-current="'+(n===i)+'" data-slide="'+n+'"'+action('slide',p.id)+'></button>').join('')+'</div>'+
      '<div class="sf-actions">'+like(p)+ctl('detail','View post details','comment',p.id)+ctl('repost','Repost','repeat',p.id,'','aria-pressed="'+ui.reposted.has(p.id)+'"')+ctl('share','Save a screenshot to OuterMind','send',p.id)+bookmark(p)+'</div>'+
      '<div class="sf-ig-copy"><p><b>'+p.handle+'</b> '+p.caption+'</p><time>'+p.age+'</time></div></article>';
  }
  function xPost(p,detail=false){
    const reposted=ui.reposted.has(p.id);
    return '<article class="sf-tweet'+(detail?' sf-single':'')+'" data-feed-post="'+p.id+'">'+avatar(p.avatar)+'<div><header class="sf-byline"><strong>'+p.author+'</strong><small>'+p.handle+' · '+p.age+'</small><button class="sf-icon sf-ell" aria-label="Post options"'+action('options',p.id)+'>'+svg('more')+'</button></header>'+
      '<button class="sf-body"'+action('detail',p.id)+'>'+p.caption+'</button>'+
      (p.photos?.length?'<button class="sf-attachment" aria-label="Open '+p.name+'"'+action('detail',p.id)+'>'+avatar(p.photos[0],'sf-photo')+'</button>':'')+
      (detail?'<small class="sf-sub">'+p.author+' · '+p.views+' views</small>':'')+
      '<div class="sf-stats">'+ctl('detail','View post details','comment',p.id,String(p.replies))+ctl('repost','Repost','repeat',p.id,String(p.reposts+(reposted?1:0)),'aria-pressed="'+reposted+'"')+like(p)+ctl('detail','Post views','stats',p.id,p.views)+bookmark(p)+ctl('share','Save a screenshot to OuterMind','up',p.id)+'</div></div></article>';
  }
  function feedHead(){
    if(ig())return head(ctl('create','Create a post','plus'),'<h2><img class="sf-wordmark" src="instagram-wordmark.svg" alt="Instagram"></h2>',ctl('activity','Activity','heart'));
    return head('<button class="sf-icon" aria-label="Profile and saved posts"'+action('saved')+'>'+mine()+'</button>','<h2 aria-label="X">'+app().icon+'</h2>',ctl('saved','Saved posts','list'))+
      '<div class="sf-tabs" role="tablist">'+['For you','Following'].map(t=>'<button role="tab" aria-selected="'+(t===ui.tab)+'"'+action('tab')+' data-tab="'+t+'">'+t+'</button>').join('')+'</div>';
  }
  function storyView(p){
    const steps=posts().map((item,i)=>'<i class="'+(i<=posts().indexOf(p)?'seen':'')+'"></i>').join('');
    return '<section class="sf-story-view">'+avatar(p.photos[0],'sf-story-photo')+
      '<button class="sf-edge prev" aria-label="Previous story"'+action('previous',p.id)+'></button><button class="sf-edge next" aria-label="Next story"'+action('advance',p.id)+'></button>'+
      '<header class="sf-story-top"><div class="sf-progress">'+steps+'</div><div class="sf-story-by">'+avatar(p.avatar)+'<strong>'+p.handle+'</strong><small>'+p.age+'</small>'+ctl('back','Close','close')+'</div></header>'+
      '<footer class="sf-story-bottom"><button'+action('detail',p.id)+'>View post</button>'+ctl('share','Save a screenshot to OuterMind','send',p.id)+'</footer></section>';
  }
  function list(items){return items.map(p=>ig()?igPost(p):xPost(p)).join('')}
  function panel(){
    const p=find(ui.id);
    if(ui.page==='story'||ui.page==='reels')return storyView(p);
    const titles={detail:ig()?'Posts':'Post',search:'Search',saved:ig()?'Saved':'Bookmarks',activity:ig()?'Activity':'Notifications',messages:'Messages',options:'Post options',create:'Create',compose:'New post'};
    const header=ui.page==='feed'?feedHead():head(ctl('back','Back','back'),'<h2>'+titles[ui.page]+'</h2>','<span></span>');
    let body='',field='';
    if(ui.page==='feed')body=(ig()?stories():'')+list(ui.tab==='Following'?posts().filter(p=>p.following):posts());
    else if(ui.page==='detail')body=ig()?igPost(p):xPost(p,true);
    else if(ui.page==='search'){
      field='<input class="sf-filter" type="search" placeholder="Search posts" aria-label="Search posts">';
      body=list(posts().filter(p=>(p.author+' '+p.name+' '+p.caption).toLowerCase().includes(ui.query.toLowerCase())))||'<p class="sf-empty">No matching posts.</p>';
    }else if(ui.page==='compose')body='<div class="sf-compose">'+mine()+'<textarea aria-label="Post draft" placeholder="What’s happening?"></textarea></div><button class="sf-draft"'+action('save-draft')+'>Save draft</button>';
    else if(ui.page==='saved')body=list(posts().filter(p=>ui.saved.has(p.id)))||'<p class="sf-empty">Posts you bookmark appear here.</p>';
    else if(ui.page==='options')body='<button class="sf-activity"'+action('detail',p.id)+'>'+svg('comment')+'View post</button><button class="sf-activity"'+action('share',p.id)+'>'+svg('up')+'Save screenshot to OuterMind</button><a class="sf-activity" href="'+p.sourceUrl+'" target="_blank" rel="noopener noreferrer">Open original post ↗</a>';
    else if(ui.page==='create')body='<button class="sf-activity" data-action="photos">'+svg('plus')+'Choose from Photos</button>';
    else body='<p class="sf-empty">'+(ui.page==='messages'?'No messages yet.':'You’re all caught up.')+'</p>';
    const compose=!ig()&&ui.page==='feed'?'<button class="sf-fab" aria-label="Compose a post"'+action('compose')+'>'+svg('plus')+'</button>':'';
    return header+field+'<div class="sf-scroll">'+body+'</div>'+compose+toolbar();
  }
  function screen(){return '<section class="sf '+(ig()?'sf-ig':'sf-x')+'" aria-label="'+app().label+'">'+panel()+'</section>'}
  function afterRender(){
    const sc=view.querySelector('.sf-scroll');if(!sc)return;
    if(ui.page==='feed')sc.scrollTop=ui.scroll;
    if(ui.page==='compose')sc.querySelector('textarea').value=ui.draft;
    for(const g of sc.querySelectorAll('[data-gallery]'))g.scrollLeft=(ui.slide.get(g.dataset.gallery)||0)*g.clientWidth;
  }
  function change(page,id,remember=true){
    if(ui.page==='feed')ui.scroll=view.querySelector('.sf-scroll')?.scrollTop||0;
    if(remember&&page!==ui.page)ui.back.push([ui.page,ui.id]);
    if(page==='feed'&&remember){ui.back=[];ui.scroll=0}
    if(page==='search')ui.query='';
    ui.page=page;ui.id=id||null;render(true);
  }
  function toggle(set,id){if(set.has(id))set.delete(id);else set.add(id)}
  function click(el){
    const name=el.dataset.social,id=el.dataset.post,post=find(id);
    if(['like','bookmark','repost'].includes(name)){
      const set=name==='like'?ui.liked:name==='bookmark'?ui.saved:ui.reposted;
      toggle(set,id);
      if(ui.page==='saved'&&name==='bookmark'){render();return}
      const on=set.has(id);el.setAttribute('aria-pressed',String(on));
      if(name==='like'){el.setAttribute('aria-label',on?'Unlike':'Like');el.innerHTML=svg('heart')+(post.likes+(on?1:0))}
      if(name==='bookmark')el.setAttribute('aria-label',on?'Remove bookmark':'Bookmark post');
      if(name==='repost')el.innerHTML=svg('repeat')+(ig()?'':post.reposts+(on?1:0));
    }else if(name==='slide'){
      const g=el.closest('article').querySelector('[data-gallery]');g.scrollLeft=Number(el.dataset.slide)*g.clientWidth;
    }else if(name==='tab'){ui.tab=el.dataset.tab;ui.scroll=0;render(true)}
    else if(name==='back'){const [page,previousId]=ui.back.pop()||['feed',null];change(page,previousId,false)}
    else if(name==='save-draft'){ui.draft=view.querySelector('.sf-compose textarea').value;change('feed');notice('Draft saved.')}
    else if(name==='reels'){change('reels',posts()[0].id)}
    else if(name==='advance'||name==='previous'){
      const index=posts().findIndex(p=>p.id===id),delta=name==='advance'?1:-1;
      change(ui.page,posts()[(index+delta+posts().length)%posts().length].id);
    }
    else if(name==='share'){
      change('detail',id);
      if(!state.shortcutReady||!state.folderAdded){state.captureAfterSetup=true;run('suggest-shortcut')}else captureScreen();
    }else change(name,id);
  }
  function galleryScroll(g){
    const n=Math.round(g.scrollLeft/g.clientWidth);if(!Number.isFinite(n))return;
    ui.slide.set(g.dataset.gallery,n);
    const article=g.closest('article'),dots=[...article.querySelectorAll('[data-slide]')];
    article.querySelector('.sf-counter').textContent=(n+1)+'/'+dots.length;
    dots.forEach((btn,i)=>btn.setAttribute('aria-current',String(i===n)));
  }
  function search(input){
    ui.query=input.value;
    view.querySelector('.sf-scroll').innerHTML=list(posts().filter(p=>(p.author+' '+p.name+' '+p.caption).toLowerCase().includes(ui.query.toLowerCase())))||'<p class="sf-empty">No matching posts.</p>';
  }
  function rememberScroll(){if(ui.page==='feed')ui.scroll=view.querySelector('.sf-scroll')?.scrollTop||0}
  return {screen,reset,click,current,afterRender,galleryScroll,search,rememberScroll};
})();
