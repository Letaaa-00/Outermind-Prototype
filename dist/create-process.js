'use strict';

(() => {
  const win = $('codex-window');
  const desktop = $('om-desktop');
  const skillId = 'starter-pre-prototype';
  const guideId = 'starter-mcp-guide';
  const exampleKey = 'library:logic:agent-review-example';
  const previousExample = 'library:logic:market-discovery-example';
  const projectChat = 'Agent run review';
  const history = [
    ['Google Design Sprint', [
      ['Ideation 1 / 2','Should we start with the run list or the event stream?','Start with the run that needs attention. Its trace can show an engineer what triggered the request.'],
      ['Friday prep','What task should we test on Friday?','Ask the engineer to find a paused run, inspect its proposed change, and decide whether to release it.'],
      ['Sprint interviews','Why did reviewers leave requests pending?','Three engineers wanted to see the destination file before approving a write. Put the target and the proposed change beside the decision.']]],
    ['Hypercubic', [
      ['Desktop design notes','Document the desktop interaction.','The notes cover window controls, keyboard navigation, and inline permission requests.'],
      ['Case study','How should I explain the design trade-off?','Show the two options you considered and the observation that changed your decision.']]],
    ['AI product studies', [
      ['Notion reading list','Summarize this week’s notes.','Three themes came up: tool permissions, source attribution, and how users know a task finished.']]],
    ['Sketch ideation', [
      ['Concept map','How do these sketches fit together?','Group them by exploration, comparison, and decision. Connect each sketch to the decision it supports.'],
      ['Portfolio outline','Where should the case study begin?','Start with the task, then show the point in the flow where people needed help.']]]
  ];
  const icons = {
    home:'<path d="m3 10 7-6 7 6v7h-5v-5H8v5H3z"/>',
    folder:'<path d="M2 6h6l2 2h8v8H2z"/><path d="M2 7V4h6l2 2h6v2"/>',
    search:'<circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/>',
    new:'<path d="M9 4H4v12h12v-5m-7 0 7-7 2 2-7 7-3 1z"/>',
    panel:'<rect x="2" y="3" width="16" height="14" rx="3"/><path d="M8 3v14"/>',
    trace:'<circle cx="5" cy="5" r="2"/><circle cx="15" cy="14" r="2"/><path d="M5 7v5a2 2 0 0 0 2 2h6"/>',
    clock:'<circle cx="10" cy="10" r="7"/><path d="M10 5v5l3 2"/>',
    lock:'<rect x="4" y="8" width="12" height="9" rx="2"/><path d="M7 8V6a3 3 0 0 1 6 0v2"/>',
    file:'<path d="M5 2h7l4 4v12H5zM12 2v5h4M8 11h5m-5 3h4"/>',
    arrow:'<path d="M10 16V4m-5 5 5-5 5 5"/>',
    back:'<path d="m12 4-6 6 6 6"/>',
    layers:'<path d="m2 7 8-4 8 4-8 4zM2 11l8 4 8-4m-16 4 8 4 8-4"/>'
  };
  const icon = name => '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>';
  const tool = (action,label,shape) => '<button type="button" data-cx="'+action+'" aria-label="'+label+'" title="'+label+'">'+icon(shape)+'</button>';
  let run, timer, playbackTimer, archiveChat = '', chatFilter = '', composing = '';
  let navOpen = true, traceOpen = true, compactNav = false, compactTrace = false;
  const closedProjects = new Set();

  function savedBoards() {
    return Object.entries(db.canvases || {}).filter(([key,b])=>key.includes(':logic:') && b.title)
      .sort((a,b)=>(b[1].savedAt || 0)-(a[1].savedAt || 0));
  }

  function ensureExample() {
    if (savedBoards().some(([key])=>key!==previousExample)) return;
    const nodes = [
      {id:'queue',note:'Task overview puts runs awaiting human approval first and keeps the run ID visible.',plain:true,x:40,y:40},
      {id:'trace',note:'Show source reads, draft creation, and the pending write in chronological order.',plain:true,x:304,y:40},
      {id:'decision',note:'Show the target file and proposed change. Return to the same run after the decision.',plain:true,x:304,y:208}
    ];
    if (db.refs.some(ref=>ref.id==='starter-import-flow')) nodes.unshift({id:'source',refId:'starter-import-flow',x:40,y:208});
    const labels = nodes.length===4 ? ['borrows progressive confirmation','locates the run','explains the permission request'] : ['locates the run','explains the permission request'];
    const links = nodes.slice(1).map((n,i)=>({id:'sample-edge-'+i,from:nodes[i].id,to:n.id,label:labels[i]}));
    db.canvases = {...db.canvases,[exampleKey]:{title:'Agent traces and approvals',nodes,links,savedAt:0}};
    save();
  }

  function defaultPrompt(title) {
    return 'Design an AI agent review workspace. Read my Pre-prototype workflow skill and the “'+title+'” Knowledge Link in OuterMind. Show me three moodboard directions. Let me pick one and tell you which flow to borrow before you build the prototype.';
  }

  function plannedReply() {
    return 'I’ll use your saved skill to develop three directions from “'+run.requestedTitle+'”. First, please review this permission ticket so I can read the selected material.';
  }

  function newRun(preferred='', prompt='', phase=prompt ? 'waiting' : 'typing') {
    clearTimeout(timer);
    stopReplay();
    clearTimeout(playbackTimer);
    ensureExample();
    const boards = savedBoards();
    const board = boards.find(([key])=>key===preferred) || boards.find(([key])=>key!==previousExample);
    run = {key:board[0], title:board[1].title, requestedTitle:board[1].title, prompt:prompt || defaultPrompt(board[1].title), custom:!!prompt, phase, typed:0, replied:0, decision:'', direction:'', flowKey:'', flowText:'', flow:null, log:[], queue:[], picked:new Set(), materials:[], edges:[]};
    archiveChat = ''; composing = '';
  }

  function open(key='') {
    if (!run || key) newRun(key);
    else if (run.projectId) {
      const project=maintain.get(run.projectId);
      if(project && project.revision!==run.projectRevision) loadSavedProject(project);
    }
    if (key) archiveChat='';
    if (!$('om-workspace').hidden) window.dispatchEvent(new Event('outermind:minimize'));
    desktop.hidden=false;
    desktop.inert=!win.classList.contains('cx-restored');
    $('om-active-app').textContent='Codex';
    win.hidden=false;
    render(true);
    $('cx-stream').focus({preventScroll:true});
  }
  function leave(minimized) {
    stopReplay();
    clearTimeout(playbackTimer);
    win.hidden=true; desktop.inert=false; desktop.hidden=false;
    $('om-active-app').textContent='Finder';
    desktop.querySelector('.om-dock [data-desktop-app=codex]').classList.toggle('cx-running',minimized);
    if (!minimized) {clearTimeout(timer);run=null;composing='';}
    desktop.querySelector('.om-dock [data-desktop-app=codex]').focus({preventScroll:true});
  }

  win.innerHTML = `<header class="cx-top">
    <div class="mac-lights" role="group" aria-label="Codex window"><button data-window="close" data-cx="close" title="Close window" aria-label="Close window"></button><button data-window="minimize" data-cx="minimize" title="Minimize" aria-label="Minimize"></button><button data-window="zoom" data-cx="zoom" title="Toggle window size" aria-label="Toggle window size"></button></div>
    ${tool('sidebar','Project sidebar','panel')}<div class="cx-crumb">${icon('folder')}<strong id="cx-project-title"></strong><span> / </span><span id="cx-chat-title"></span></div>
    <button data-cx="trace" class="cx-trace-toggle" aria-label="OuterMind activity" title="OuterMind activity">${icon('trace')}<span>OuterMind activity</span></button></header>
    <div class="cx-layout"><div class="cx-rail"><div>${tool('current','Current chat','home')}${tool('search','Search chat history','search')}${tool('sidebar','Browse projects','folder')}${tool('trace','Show database activity','trace')}</div><span class="cx-avatar" aria-label="Demo user">Y</span></div>
    <aside id="cx-nav" class="cx-nav" aria-label="Projects and chats"><div class="cx-nav-head"><strong>Codex</strong>${tool('search','Search chats','search')}</div>
    <button class="cx-new" data-cx="new">${icon('new')} New chat</button>
    <input id="cx-search" type="search" placeholder="Search projects or chats…" aria-label="Search projects or chats" hidden>
    <div id="cx-history"></div></aside>
    <main class="cx-main"><div id="cx-stream" tabindex="-1"></div><div class="cx-bottom"><div id="cx-action"></div>
    <form id="cx-form"><textarea rows="1" id="cx-composer" aria-label="Message Codex" placeholder="Work with Codex"></textarea>
    <div class="cx-compose-tools"><span>${icon('folder')} Local workspace</span><div><small>Codex · Demo</small><button type="submit" id="cx-send" aria-label="Send message" title="Send message">${icon('arrow')}</button></div></div></form></div></main>
    <aside id="cx-inspector" class="cx-inspector" aria-label="OuterMind database activity"></aside></div>
    <dialog id="cx-preview" aria-labelledby="cx-preview-title"><header><strong id="cx-preview-title"></strong><button data-cx="dismiss-preview" aria-label="Close preview">×</button></header><div id="cx-preview-body"></div></dialog>`;

  function navHistory() {
    const filter=chatFilter.toLowerCase();
    const row=(id,title)=>`<button data-cx-chat="${escape(id)}" ${archiveChat===id?'aria-current="page"':''}>${escape(title)}</button>`;
    $('cx-history').innerHTML='<p>Projects</p>'+history.map(([project,chats],pi)=>{
      const group = pi===0 ? [['',projectChat],...chats.map(([title],i)=>[pi+'-'+i,title])] : chats.map(([title],i)=>[pi+'-'+i,title]);
      const matches=group.filter(([,title])=>[project,title].some(s=>s.toLowerCase().includes(filter)));
      if (!matches.length) return '';
      const expanded=!!filter || !closedProjects.has(pi);
      return `<div class="cx-group"><button data-cx-folder="${pi}" aria-expanded="${expanded}">${icon('folder')}${project}</button>${expanded ? matches.map(([id,title])=>row(id,title)).join(''):''}</div>`;
    }).join('');
    if (!$('cx-history').querySelector('.cx-group')) $('cx-history').insertAdjacentHTML('beforeend','<small>No matching chats</small>');
  }

  function layout() {
    const narrow=window.innerWidth<820;
    win.classList.toggle('cx-hide-nav',narrow ? !compactNav : !navOpen);
    win.classList.toggle('cx-hide-trace',narrow ? !compactTrace : !traceOpen);
    win.querySelector('.cx-trace-toggle').setAttribute('aria-expanded',String(narrow ? compactTrace : traceOpen));
  }

  const actionButton=(id,label,primary=false)=>`<button type="button" data-cx="${id}" class="${primary?'cx-primary':''}">${label}</button>`;
  const clockLabel=()=>new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'});
  const pathTitle=item=>item.path.join('  ›  ');
  const phases={draft:'Idle',typing:'Idle',sending:'Idle',waiting:'Idle',replying:'Idle',ticket:'Awaiting permission',denied:'Access declined',reading:'Reading sources',review:'Ready for review',making:'Preparing directions',directions:'Choose a direction',flow:'Choose a flow',building:'Building prototype',done:'Complete'};
  const playbackPhases=['typing','sending','waiting','replying'];

  function ticket(readOnly=false) {
    const granted=run.queue.length>0, denied=run.phase==='denied';
    const state=granted?'Approved':denied?'Declined':'Requested';
    const link=readOnly ? '<strong>'+escape(run.title)+'</strong>' : `<select id="cx-scope" aria-label="Knowledge Link to share">${savedBoards().map(([key,b])=>`<option value="${escape(key)}" ${key===run.key?'selected':''}>${escape(b.title)}</option>`).join('')}</select>`;
    return `<section class="cx-ticket"><header><span class="cx-ticket-icon">${icon('lock')}</span><div><strong>OuterMind permission ticket</strong><small>Codex via MCP · This request only</small></div><b class="cx-ticket-state">${state}</b></header>
      <label>Knowledge Link ${link}</label><dl class="cx-permissions"><dt>Read</dt><dd>Selected link, its connections, linked references and notes</dd><dt>Read skills</dt><dd>Use OuterMind through MCP · Pre-prototype workflow</dd><dt>Write / delete</dt><dd>No access</dd></dl>
      ${run.phase!=='ticket'?'':'<footer>'+actionButton('deny','Decline')+actionButton('approve','Approve read access',true)+'</footer>'}</section>`;
  }

  function authorize() {
    if (run.phase!=='ticket') return;
    const board=db.canvases?.[run.key];
    if (!board) {newRun();render(true);return;}
    // Freeze the ticket scope. No other board or file enters the retrieval queue.
    const guide=db.refs.find(r=>r.id===guideId), skill=db.refs.find(r=>r.id===skillId);
    if (!guide || !skill) {run.phase='denied';run.error='A required skill is missing. Restore it in Skills and request access again.';render(true);return;}
    const asSkill=r=>({type:'skill',id:r.id,name:r.title,path:['OuterMind','Skills',r.title],detail:r.text});
    const folder=workspaceModules[run.key.split(':logic:')[0]]?.[0] || 'Library';
    const boardPath=['OuterMind',folder,'Canvas','Knowledge Links',board.title];
    const entries=new Map(), nodeNames=new Map();
    for(const node of board.nodes) {
      const ref=node.refId && db.refs.find(r=>r.id===node.refId);
      if (node.refId && !ref) continue;
      const id=ref ? ref.id : node.id;
      const material=ref ? {type:'ref',id,name:ref.title,path:['OuterMind',workspaceModules[ref.moduleId]?.[0] || 'Library',ref.title],summary:ref.reason || ref.kind,detail:[...new Set([ref.reason,ref.text].filter(Boolean))].join('\n\n') || ref.kind,credit:ref.credit || ref.source,ref:{...ref}} :
        {type:'note',id,name:(node.note || 'Canvas note').slice(0,55),path:[...boardPath,'Canvas note'],detail:node.note || 'Canvas note'};
      entries.set(id,material);
      nodeNames.set(node.id,{id,name:material.name});
    }
    run.edges=board.links.filter(e=>nodeNames.has(e.from)&&nodeNames.has(e.to)).map(e=>({from:nodeNames.get(e.from),to:nodeNames.get(e.to),label:e.label || '→'}));
    const map={type:'map',id:run.key,name:board.title,path:boardPath,detail:run.edges.map(e=>e.from.name+' '+e.label+' '+e.to.name).join('\n') || board.title};
    run.queue=[asSkill(guide),asSkill(skill),map,...entries.values()];
    run.phase='reading';run.log=[];run.materials=[];run.picked.clear();
    advanceRead();
  }
  function advanceRead() {
    if (run.log.length===run.queue.length) {
      run.phase='review';
      run.picked=new Set(run.materials.map(m=>m.id));
      render(true);
      return;
    }
    const item=run.queue[run.log.length];
    render(false);
    timer=setTimeout(()=>{
      run.log.push({...item,time:clockLabel()});
      if (item.type==='ref' || item.type==='note') run.materials.push(item);
      advanceRead();
    },run.queue.length>12 ? 1050 : 1450);
  }
  function makeDirections() {
    if (run.phase!=='review' || !run.picked.size) return;
    run.phase='making';render(true);
    timer=setTimeout(()=>{run.phase='directions';render(true);},750);
  }
  const borrowed=()=>run.materials.filter(m=>run.picked.has(m.id));
  const attributedEdges=()=>run.edges.filter(e=>run.picked.has(e.from.id)&&run.picked.has(e.to.id));
  const userMessage=t=>'<div class="cx-user"><p>'+escape(t)+'</p></div>';
  const assistant=t=>'<div class="cx-reply"><span class="cx-author">Codex</span>'+t+'</div>';

  function materialRole(m) {
    const roles={Palette:'Color',Type:'Typography',Texture:'Material',Motion:'Motion',Layout:'Layout',Flow:'Interaction flow',Research:'Research',Ideation:'Concept'};
    return roles[m.ref?.kind] || (m.type==='note' ? 'Canvas note' : 'Reference');
  }
  function review() {
    return '<div class="cx-review">'+run.materials.map(m=>`<label><input type="checkbox" data-cx-pick="${escape(m.id)}" ${run.picked.has(m.id)?'checked':''}><span><strong>${escape(m.name)}</strong><small>${materialRole(m)} · ${escape(m.summary || m.detail)}</small></span></label>`).join('')+'</div>';
  }
  function thumb(m) {
    return m.ref ? organizeArt(m.ref) : '<div class="cx-note-art">'+escape(m.detail)+'</div>';
  }
  const {directions,viewNames}=prototypeViews;
  const directionForRun=()=>directions.find(d=>d.key===run.direction);
  function moodboard() {
    return '<div class="cx-mood">'+borrowed().map(m=>`<figure>${thumb(m)}<figcaption><b>${materialRole(m)}</b> · ${escape(m.name)}</figcaption></figure>`).join('')+'</div>';
  }
  const directionSamples={
    console:'<span><i>2048 · Report</i><em>Review</em></span><span><i>2047 · Index</i><em>Done</em></span>',
    dossier:'<span>Weekly report</span><span>The draft is ready for a source check.</span><em>2 source notes</em>',
    timeline:'<span><time>09:41</time> Read notes</span><span><time>09:42</time> Draft report</span><span><time>09:43</time> Await review</span>'
  };
  function directionChoices() {
    return '<h3>Three directions for the workspace</h3><p>Each takes a different approach to reviewing a paused run. Pick the one you want to develop.</p><div class="cx-directions">'+directions.map(d=>`<button data-cx-direction="${d.key}" aria-pressed="${d.key===run.direction}"><span class="cx-sample sample-${d.key}" aria-hidden="true"><small>RELAY / 2048</small><b>${d.first}</b><span class="cx-sample-data">${directionSamples[d.key]}</span></span><strong>${d.name}</strong><small>${d.description}</small></button>`).join('')+'</div>';
  }
  function materialFlow(m) {
    const sourceLine=[m.ref.reason,m.ref.text].filter(Boolean).flatMap(t=>t.split('\n')).find(t=>t.includes('→'));
    const numbered=(m.ref.text || '').split('\n').filter(line=>/^\d+\. /.test(line)).map(line=>line.replace(/^\d+\. |\.$/g,''));
    const steps=sourceLine ? sourceLine.split('→').map(step=>step.trim()).filter(Boolean) : numbered;
    return {key:'ref:'+m.id,name:m.name,steps,source:m.credit || 'Approved Knowledge Link'};
  }
  function flowOptions() {
    return [...borrowed().filter(m=>m.ref?.kind==='Flow' || m.ref?.moduleId==='flows').map(materialFlow),
      {key:'run-review',name:'Review a paused run',steps:['Find a run','Inspect evidence','Decide'],source:'Demo flow'},
      {key:'handoff',name:'Incident handoff',steps:['Triage incident','Review handoff','Release fix'],source:'Demo flow'}];
  }
  function flowForm() {
    const options=flowOptions();
    return `<form id="cx-flow-form"><label for="cx-flow-choice">Which flow should the prototype follow?</label><select id="cx-flow-choice" required><option value="">Choose a flow…</option>${options.map(f=>`<option value="${escape(f.key)}" ${run.flowKey===f.key?'selected':''}>${escape(f.name)} · ${escape(f.source)}</option>`).join('')}<option value="custom" ${run.flowKey==='custom'?'selected':''}>Describe my own flow…</option></select>
      ${run.flowKey==='custom'?'<input id="cx-flow-text" aria-label="Your flow" placeholder="Find a run → Check the output → Approve" maxlength="250" value="'+escape(run.flowText)+'" required>':''}
      <button class="cx-primary" type="submit" ${!run.flowKey || (run.flowKey==='custom'&&!run.flowText.trim())?'disabled':''}>Generate prototype</button></form>`;
  }
  function buildPrototype(flow) {
    if (run.phase!=='flow' || !directionForRun() || !flow) return;
    run.flow=flow;run.phase='building';composing='';render(true);
    timer=setTimeout(()=>{
      run.phase='done';
      const project=maintain.snapshot(run,directionForRun());
      run.projectSnapshot=project;
      if(maintain.storeProject(project)) {run.projectId=project.id;run.projectRevision=project.revision;}
      render(true);
    },1350);
  }
  function describedFlow(text) {
    const known=flowOptions().filter(f=>text.toLowerCase().includes(f.name.toLowerCase())).sort((a,b)=>b.name.length-a.name.length)[0];
    if(known) return known;
    const steps=text.split(/\s*(?:→|->|>|,? then )\s*/i).filter(Boolean);
    return {key:'custom',name:text,steps:steps.length>1?steps:[],source:'Your flow'};
  }
  const agentScreen=(n,interactive=false)=>prototypeViews.screen(run,n,interactive);
  function results() {
    const d=directionForRun(),flow=run.flow;
    return '<div class="cx-output">'+agentScreen(0)+'<div><small>Interactive prototype · 3 views</small><h3>'+escape(d.name)+'</h3><p>'+escape(flow.name)+'</p>'+actionButton('launch-prototype','Open prototype',true)+actionButton('show-ticket','View ticket')+actionButton('maintain','Maintain project')+'</div></div>';
  }
  const currentProject=()=>run.projectId?maintain.get(run.projectId):run.projectSnapshot;
  const prototypeRefId=p=>'prototype-'+p.id;
  const libraryFolders=()=>[...new Set(['references',...workspaceSetup().modules,...starterModuleIds])];
  function libraryOffer() {
    const p=currentProject();
    if(!p) return '';
    const ref=db.refs.find(item=>item.id===prototypeRefId(p));
    if(ref) return '<div class="cx-library-offer"><p role="status">Saved to Library · '+escape(workspaceModules[ref.moduleId]?.[0] || 'Library')+'</p>'+actionButton('view-library-project','View in Library')+'</div>';
    if(run.choosingFolder) {
      const options=libraryFolders().map(id=>'<option value="'+escape(id)+'" '+(id===run.libraryFolder?'selected':'')+'>'+escape(workspaceModules[id][0])+'</option>');
      return '<form id="cx-library-form" class="cx-library-offer"><label for="cx-library-folder">Where would you like to save this prototype?</label><select required id="cx-library-folder"><option value="">Choose a folder…</option>'+options.join('')+'</select><small>Save this project once. Your access ticket stays the same.</small><div>'+actionButton('skip-library','Cancel')+'<button type="submit" class="cx-primary" '+(run.libraryFolder?'':'disabled')+'>Save project</button></div><span role="status" class="cx-save-status"></span></form>';
    }
    if(p.librarySaveDeferred || run.libraryLater) return '<div class="cx-library-offer">'+actionButton('choose-library','Add to Library')+'</div>';
    return '<div class="cx-library-offer"><p>Would you like to add this prototype to your OuterMind Library?</p><div>'+actionButton('choose-library','Yes, choose a folder',true)+actionButton('skip-library','Not now')+'</div></div>';
  }
  function savePrototypeReference() {
    const p=currentProject(),folder=run.libraryFolder;
    if(!p || !run.choosingFolder || !libraryFolders().includes(folder)) return;
    const id=prototypeRefId(p);
    if(!db.refs.some(ref=>ref.id===id)) {
      const used=p.items.filter(item=>item.used);
      const ref={id,prototypeId:p.id,title:p.title+' · '+p.directionName,moduleId:folder,kind:'Interface',
        capture:'Generated prototype',source:'Codex',credit:'Created with Codex · '+p.linkTitle,
        reason:p.directionName+' prototype following '+p.flow.name+'.',
        linked:used.filter(item=>item.kind==='reference' || item.kind==='skill').map(item=>item.id),
        text:['Knowledge Link: '+p.linkTitle,'Interaction flow: '+p.flow.name,p.flow.steps.join(' → '),
          ...used.map(item=>item.title+(item.credit?' · '+item.credit:''))].filter(Boolean).join('\n')};
      const updated={...p,revision:p.revision+1,updated:Date.now()};
      if(!maintain.storeProject(updated,[ref,...db.refs])) {
        $('cx-library-form').querySelector('.cx-save-status').textContent='Could not save the project. Try again.';
        return;
      }
      run.projectId=updated.id;run.projectRevision=updated.revision;
      window.dispatchEvent(new Event('outermind:library-updated'));
    }
    run.choosingFolder=false;
    render(true);win.querySelector('[data-cx=view-library-project]')?.focus({preventScroll:true});
  }
  function ticketDetails() {
    const p=currentProject();
    if(!p) return ticket(true);
    const active=maintain.activeTicket(p);
    const action=active?actionButton('complete-project','Complete &amp; close',true):actionButton('maintain',p.status==='closed'?'Review project materials':'View project in Maintain');
    return '<div class="cx-project-ticket">'+maintain.receipt(p)+'<footer><p>'+(active?'Closing this project ends Codex’s read access. Your prototype stays available.':'Your prototype is still available in Codex.')+'</p>'+action+'</footer></div>';
  }

  function loadSavedProject(p) {
    clearTimeout(timer);clearTimeout(playbackTimer);stopReplay();
    archiveChat='';composing='';
    run={saved:true,projectId:p.id,projectRevision:p.revision,key:p.boardKey,title:p.linkTitle,direction:p.direction,flow:p.flow,
      phase:'done',decision:'',log:[],queue:[],picked:new Set(),materials:[],edges:[]};
  }
  function readProject() {
    const p=maintain.get(run.projectId);
    if(!run.saved || run.phase!=='done' || !maintain.activeTicket(p)) return;
    stopReplay();
    run.log=[];
    run.queue=p.ticket.scope.map(key=>{
      const item=maintain.scopedRead(p,key);
      return item && {...item,scopeKey:key};
    }).filter(Boolean);
    run.phase='project-reading';
    function next() {
      const item=run.queue[run.log.length];
      if(!item) {run.phase='done';render(true);return;}
      render();
      timer=setTimeout(()=>{
        const updated=maintain.scopedRead(maintain.get(run.projectId),item.scopeKey);
        if(!updated) {run.phase='done';run.queue=[];render(true);return;}
        run.log.push({...updated,time:clockLabel()});next();
      },1150);
    }
    next();
  }
  window.addEventListener('outermind:project-access-changed',()=>{
    if(!run?.projectId) return;
    const p=maintain.get(run.projectId);
    if(!p) {if(!win.hidden) leave(false);else {clearTimeout(timer);stopReplay();run=null;}return;}
    if(p.revision===run.projectRevision) return;
    if($('cx-preview').open) $('cx-preview').close();
    loadSavedProject(p);
    if(!win.hidden) render(true);
  });
  window.addEventListener('outermind:maintained-prototype',({detail})=>{
    const p=maintain.get(detail);if(!p)return;
    loadSavedProject(p);open();
  });
  function renderChat() {
    if (archiveChat) {
      const [pi,ci]=archiveChat.split('-').map(Number), [title,question,reply]=history[pi][1][ci];
      $('cx-project-title').textContent=history[pi][0];$('cx-chat-title').textContent=title;
      return '<div class="cx-date">November '+(24-pi*3-ci)+'</div>'+userMessage(question)+assistant('<p>'+escape(reply)+'</p>');
    }
    $('cx-project-title').textContent=history[0][0];$('cx-chat-title').textContent=projectChat;
    if(run.saved) {
      const p=maintain.get(run.projectId),access=maintain.activeTicket(p);
      const summary=access?'The project ticket allows read-only access to its selected items.':'This project is closed. Reopen it in Maintain to request a new ticket.';
      return '<div class="cx-date">Saved prototype</div>'+assistant(results()+'<div class="cx-event">'+icon('lock')+actionButton('show-ticket','Permission ticket · '+maintain.receiptStatus(p))+'</div><p>'+summary+'</p>'+
        (access && run.phase==='done'?actionButton('read-project','Read approved context'):'')+
        (run.phase==='project-reading'?'<p class="cx-live">Reading project context…</p>':run.log.length?'<p>'+run.log.length+' approved items read.</p>':'')+(run.phase==='done'?libraryOffer():''));
    }
    let conversation='<div class="cx-date">Today</div>';
    if (['draft','typing','sending'].includes(run.phase)) return conversation;
    conversation+=userMessage(run.prompt);
    if (run.phase==='waiting') return conversation+assistant('<p class="cx-thinking" role="status">Thinking<span aria-hidden="true">•••</span></p>');
    if (run.phase==='replying') return conversation+assistant('<p id="cx-draft-reply">'+escape(plannedReply().slice(0,run.replied))+'</p>');
    conversation+=assistant('<p>'+escape(plannedReply())+'</p>');
    if(run.phase==='ticket') return conversation;
    const project=currentProject();
    const receiptState=project?maintain.receiptStatus(project):run.phase==='denied'?'Declined':'Approved';
    conversation+='<div class="cx-event">'+icon('lock')+actionButton('show-ticket','Permission ticket · '+receiptState)+'</div>';
    if(run.phase==='denied') return conversation+assistant('<p>'+escape(run.error || 'Access was declined. You can review the scope and request access again.')+'</p>');
    if(run.phase==='reading') return conversation+assistant('<p class="cx-live">Reading '+escape(run.queue[run.log.length]?.name || run.title)+'…</p>');
    conversation+=assistant('<p>I found '+run.materials.length+' linked items in <strong>'+escape(run.title)+'</strong>. '+(run.phase==='review'?'Choose the material to use for the moodboard.':'')+'</p>'+(run.phase==='review'?review():''));
    if(run.phase==='review') return conversation;
    if(run.phase==='making') return conversation+'<p class="cx-event" role="status">Preparing three design directions…</p>';
    const mood='<button class="cx-mood-open" data-cx="mood">Source moodboard '+icon('layers')+'</button>'+moodboard();
    if(run.phase==='directions') return conversation+assistant(mood+directionChoices());
    const dir=directionForRun();
    conversation+=assistant('<details class="cx-borrowed"><summary>Source moodboard · '+borrowed().length+' items</summary>'+mood+'</details>')+userMessage('Use '+dir.name+'.');
    if(run.phase==='flow') return conversation+assistant('<p>I’ll use the '+escape(dir.name)+' direction. Choose a source flow below or describe one in the chat.</p>'+flowForm()+actionButton('change-direction','Change direction'));
    conversation+=userMessage('Combine '+dir.name+' with '+run.flow.name+'.')+assistant(run.phase==='building'?'<p class="cx-thinking" role="status">Building the prototype<span aria-hidden="true">•••</span></p>':'<p>Your prototype is ready. Open it to walk through an agent run and review the proposed write.</p>'+results());
    if(run.phase==='done' && attributedEdges().length) conversation+='<details class="cx-attribution"><summary>Source connections</summary>'+attributedEdges().map(e=>'<p>'+escape([e.from.name,e.label,e.to.name].join(' · '))+'</p>').join('')+'</details>';
    if(run.phase==='done') conversation+=assistant(libraryOffer());
    return conversation;
  }

  let replayIndex=-1,replayTimer;
  function stopReplay() { clearTimeout(replayTimer);replayIndex=-1; }
  function replayReads() {
    stopReplay();
    if(!run.log.length || archiveChat || run.phase==='reading') return;
    function next() {
      replayIndex++;
      if(replayIndex>=run.log.length) stopReplay();
      $('cx-inspector').innerHTML=inspector();
      if(replayIndex>=0) replayTimer=setTimeout(next,1300);
    }
    next();
  }
  function databaseView(item,sequence,index,moving) {
    if(!item) return '<div class="cx-db-idle">'+icon('lock')+'<span>Database viewer locked</span></div>';
    const folder=item.path[1],folders=[...new Set(['Library',...starterModuleIds.map(id=>workspaceModules[id][0]),folder])];
    const files=sequence.filter(entry=>entry.path[1]===folder);
    const active=files.indexOf(item), start=Math.max(0,Math.min(active-1,files.length-3)), visible=files.slice(start,start+3);
    const itemY=41+24*(active-start), folderY=11+20*folders.indexOf(folder);
    const prev=sequence[index-1], previousGroup=sequence.filter(row=>row.path[1]===prev?.path[1]);
    const prevIndex=previousGroup.indexOf(prev);
    const previousY=prev ? 41+24*(prevIndex-Math.max(0,Math.min(prevIndex-1,previousGroup.length-3))) : 10;
    return `<div class="cx-db-shell" aria-label="Codex database viewer"><div class="cx-db-chrome"><i></i><i></i><i></i><span>OuterMind</span></div>
    <div class="cx-db-surface"><div class="cx-db-folders">${folders.map(f=>`<span class="${f===folder?'current':''}">${icon('folder')}${escape(f)}</span>`).join('')}</div>
    <div class="cx-db-files"><b>${escape(folder)}</b>${visible.map(f=>`<span class="${f===item?'current':''}">${icon(f.type==='map'?'trace':'file')}<i>${escape(f.name)}</i></span>`).join('')}</div>
    ${moving?`<div aria-hidden="true" class="cx-cursor" style="--folder-y:${folderY}px;--file-y:${itemY}px;--prev-y:${previousY}px"><svg width="15" height="19" viewBox="0 0 16 20"><path d="M2 1v16l4-4 3 6 3-1-3-6h6Z" fill="#26242b" stroke="white" stroke-width="1.5"/></svg><b>Codex</b></div>`:''}</div></div>`;
  }
  function inspector() {
    const logs=archiveChat?[]:run.log,live=!archiveChat && ['reading','project-reading'].includes(run.phase),replaying=!archiveChat && replayIndex>=0;
    const sequence=live?run.queue:logs,index=live?logs.length:replaying?replayIndex:logs.length-1;
    const item=sequence[index],moving=live||replaying;
    const project=currentProject();
    const status=archiveChat?'Disconnected':replaying?'Replaying reads':run.phase==='project-reading'?'Reading sources':project?'Ticket '+maintain.receiptStatus(project).toLowerCase():phases[run.phase];
    return `<div class="cx-inspect-card cx-watch"><header><img src="outermind.png" alt=""><div><strong>OuterMind</strong><small>Database activity</small></div><button data-cx="trace" title="Hide activity" aria-label="Hide activity">×</button></header>
      <div class="cx-inspect-status"><i class="${moving?'cx-busy':''}"></i>${status}</div>${databaseView(item,sequence,index,moving)}
      ${item?`<p class="cx-watch-name">${moving?'Reading':'Last read'} · ${escape(item.name)}</p><p class="cx-trace-path">${escape(pathTitle(item))}</p>`:''}
      <div class="cx-watch-tools">${!archiveChat && (run.phase==='ticket' || run.phase==='denied' || run.saved || run.queue.length)?actionButton('show-ticket','View ticket'):''}${!live && logs.length?actionButton(replaying?'stop-replay':'replay-reads',replaying?'Stop replay':'Replay reads'):''}</div></div>
      <div class="cx-inspect-card"><h3>Read history <small>${logs.length}</small></h3>${logs.length?logs.map((entry,i)=>`<button class="cx-log" data-cx-log="${i}"><span class="cx-log-icon">${icon(entry.type==='map'?'trace':'file')}</span><span><strong>${escape(entry.name)}</strong><small>${escape(entry.path[1])} · ${entry.time}</small></span></button>`).join(''):'<p class="cx-empty-log">'+(archiveChat?'No database activity in this chat.':run.phase==='denied'?'Access declined. No files read.':'Reads appear here after approval.')+'</p>'}</div>`;
  }
  function actionArea() {
    if(archiveChat) return '';
    if(run.phase==='draft') return actionButton('play','Play sample request');
    if(run.phase==='ticket') return ticket();
    if(run.phase==='denied') return actionButton('retry','Request access again');
    if(run.phase==='review') return `<div class="cx-confirm"><span><b id="cx-count">${run.picked.size}</b> selected</span>${actionButton('rescope','Change scope')}<button class="cx-primary" data-cx="generate" ${run.picked.size?'':'disabled'}>Show three directions</button></div>`;
    return '';
  }
  function showDraft(text) {
    const input=$('cx-composer');
    input.value=text;
    input.style.height='auto';
    if (text) input.style.height=Math.min(input.scrollHeight,84)+'px';
    input.scrollTop=input.scrollHeight;
  }
  function schedulePlayback() {
    clearTimeout(playbackTimer);
    if (!run || win.hidden || document.hidden || archiveChat || !playbackPhases.includes(run.phase)) return;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phase=run.phase;
    const delays={typing:run.typed ? 38 : 350,sending:420,waiting:900,replying:35};
    playbackTimer=setTimeout(()=>{
      if (document.hidden || win.hidden || archiveChat) return;
      if (phase==='typing') {
        run.typed=reduced ? run.prompt.length : Math.min(run.typed+4,run.prompt.length);
        showDraft(run.prompt.slice(0,run.typed));
        if(run.typed<run.prompt.length) return schedulePlayback();
        run.phase='sending';
      } else if (phase==='sending') {
        run.phase='waiting';
      } else if (phase==='waiting') {
        run.phase='replying';
      } else {
        const reply=plannedReply();
        run.replied=reduced ? reply.length : Math.min(run.replied+4,reply.length);
        const stream=$('cx-stream'), atEnd=stream.scrollHeight-stream.clientHeight-stream.scrollTop<48;
        $('cx-draft-reply').textContent=reply.slice(0,run.replied);
        if(atEnd) stream.scrollTop=stream.scrollHeight;
        if(run.replied<reply.length) return schedulePlayback();
        run.phase='ticket';
      }
      render(true);
    },delays[phase]);
  }
  function render(toEnd=false) {
    layout();navHistory();
    const stream=$('cx-stream'), bottom=stream.scrollHeight-stream.clientHeight-stream.scrollTop<48;
    stream.innerHTML='<div class="cx-transcript">'+renderChat()+'</div>';
    $('cx-action').innerHTML=actionArea();$('cx-inspector').innerHTML=inspector();
    if($('cx-preview').open && currentProject() && $('cx-preview-body').querySelector('.cx-ticket')) $('cx-preview-body').innerHTML=ticketDetails();
    const scripted=!archiveChat && playbackPhases.includes(run.phase);
    const preparing=scripted && (run.phase==='typing' || run.phase==='sending');
    const working=!archiveChat && ['reading','making','building','project-reading'].includes(run.phase);
    showDraft(preparing ? run.prompt.slice(0,run.typed) : composing);
    $('cx-composer').placeholder=!archiveChat && run.phase==='flow'?'Describe the flow to combine…':'Work with Codex';
    $('cx-composer').readOnly=scripted;
    $('cx-composer').disabled=working;
    $('cx-send').disabled=working || scripted || !composing.trim();
    $('cx-send').classList.toggle('cx-sending',!archiveChat && run.phase==='sending');
    if(toEnd || bottom) stream.scrollTop=stream.scrollHeight;
    schedulePlayback();
  }
  function preview(title,html) {
    $('cx-preview-title').textContent=title;$('cx-preview-body').innerHTML=html;
    if (!$('cx-preview').open) $('cx-preview').showModal();
  }

  win.addEventListener('click',e=>{
    const button=e.target.closest('button');if(!button)return;
    const d=button.dataset;
    if('cxChat' in d) {stopReplay();archiveChat=d.cxChat;composing='';compactNav=false;render(true);return;}
    if('cxFolder' in d) {const i=Number(d.cxFolder);closedProjects.has(i)?closedProjects.delete(i):closedProjects.add(i);navHistory();return;}
    if('cxLog' in d) {
      const item=run.log[Number(d.cxLog)];
      if(item) preview(item.name,'<p class="cx-filepath">'+escape(pathTitle(item))+'</p>'+(item.ref?'<div class="cx-source-preview">'+thumb(item)+'</div>':'')+'<pre>'+escape(item.detail)+'</pre>'+(item.credit?'<small>'+escape(item.credit)+'</small>':''));
      return;
    }
    if('cxDirection' in d && run.phase==='directions') {
      run.direction=d.cxDirection;run.phase='flow';render(true);$('cx-flow-choice').focus({preventScroll:true});return;
    }
    if('cxScreen' in d && (run.phase==='done'||run.saved)) {
      const i=Number(d.cxScreen);preview(viewNames[i],agentScreen(i,true));return;
    }
    switch(d.cx) {
      case 'close': return leave(false);
      case 'minimize': return leave(true);
      case 'zoom': {
        const restored=win.classList.toggle('cx-restored');
        desktop.inert=!restored;
        button.setAttribute('aria-pressed',String(!restored));
        return;
      }
      case 'sidebar': if(innerWidth<820){compactNav=!compactNav;compactTrace=false;}else navOpen=!navOpen;layout();return;
      case 'trace': if(innerWidth<820){compactTrace=!compactTrace;compactNav=false;}else traceOpen=!traceOpen;layout();return;
      case 'search': compactNav=true;compactTrace=false;navOpen=true;layout();$('cx-search').hidden=false;$('cx-search').focus();return;
      case 'current': archiveChat='';composing='';compactNav=false;render(true);return;
      case 'new': newRun('','','draft');compactNav=false;render(true);$('cx-composer').focus();return;
      case 'play': newRun(run.key);render(true);return;
      case 'deny': if(run.phase==='ticket'){if($('cx-preview').open) $('cx-preview').close();run.phase='denied';render(true);}return;
      case 'retry': run.phase='ticket';run.error='';render(true);return;
      case 'rescope': newRun(run.key,run.custom ? run.prompt : '','ticket');render(true);return;
      case 'approve': if($('cx-preview').open) $('cx-preview').close();return authorize();
      case 'generate': return makeDirections();
      case 'maintain': {
        if(!run.projectId) {
          if(!run.projectSnapshot || !maintain.storeProject(run.projectSnapshot)) return;
          run.projectId=run.projectSnapshot.id;
        }
        const id=run.projectId;
        clearTimeout(timer);
        if(run.phase==='project-reading') run.phase='done';
        const fromTicket=$('cx-preview').open;
        if(fromTicket) $('cx-preview').close();
        leave(true);maintain.open(id,{reviewClosing:fromTicket});return;
      }
      case 'complete-project': {
        const p=currentProject();
        if(!maintain.activeTicket(p)) return;
        const closed=maintain.closeProject(p);
        if(!closed) {
          button.previousElementSibling.textContent='Could not save this change. The ticket is still open. Try again.';
          return;
        }
        clearTimeout(timer);stopReplay();
        run.phase='done';run.projectId=closed.id;run.projectRevision=closed.revision;
        render();preview('Permission ticket',ticketDetails());
        $('cx-preview-body').querySelector('footer button').focus();
        return;
      }
      case 'read-project': return readProject();
      case 'choose-library':
        run.choosingFolder=true;run.libraryFolder='';render(true);$('cx-library-folder').focus();return;
      case 'skip-library': {
        run.choosingFolder=false;run.libraryLater=true;run.libraryFolder='';
        const p=currentProject();
        if(p && !p.librarySaveDeferred && maintain.storeProject({...p,librarySaveDeferred:true})) run.projectId=p.id;
        render(true);win.querySelector('[data-cx=choose-library]')?.focus({preventScroll:true});return;
      }
      case 'view-library-project': {
        const id=prototypeRefId(currentProject());
        leave(true);window.dispatchEvent(new CustomEvent('outermind:open-library-item',{detail:id}));return;
      }
      case 'show-ticket': return preview('Permission ticket',ticketDetails());
      case 'replay-reads': return replayReads();
      case 'stop-replay': stopReplay();$('cx-inspector').innerHTML=inspector();return;
      case 'change-direction': run.phase='directions';render(true);return;
      case 'launch-prototype': return preview(viewNames[0],agentScreen(0,true));
      case 'approve-example':
      case 'decline-example':
        run.decision=d.cx==='approve-example' ? 'Approved' : 'Declined';
        render();preview(viewNames[0],agentScreen(0,true));return;
      case 'mood': return preview('Moodboard · Approved sources',moodboard()+borrowed().map(m=>'<p class="cx-filepath">'+escape(m.name+' · '+(m.credit || pathTitle(m)))+'</p>').join(''));
      case 'dismiss-preview': return $('cx-preview').close();
    }
  });
  win.addEventListener('change',e=>{
    if(e.target.id==='cx-library-folder') {
      run.libraryFolder=e.target.value;$('cx-library-form').querySelector('[type=submit]').disabled=!run.libraryFolder;return;
    }
    if(e.target.id==='cx-flow-choice' && run.phase==='flow'){
      run.flowKey=e.target.value;render(true);($('cx-flow-text') || $('cx-flow-choice')).focus({preventScroll:true});return;
    }
    if(e.target.id==='cx-scope' && run.phase==='ticket'){
      const board=savedBoards().find(([key])=>key===e.target.value);if(!board)return;
      run.key=board[0];run.title=board[1].title;render();
      $('cx-scope').focus();
    } else if(e.target.matches('[data-cx-pick]') && run.phase==='review'){
      const id=e.target.dataset.cxPick;e.target.checked?run.picked.add(id):run.picked.delete(id);
      $('cx-count').textContent=run.picked.size;win.querySelector('[data-cx=generate]').disabled=!run.picked.size;
    }
  });
  win.addEventListener('input',e=>{
    if(e.target.id!=='cx-flow-text') return;
    run.flowText=e.target.value;
    $('cx-flow-form').querySelector('button').disabled=!run.flowText.trim();
  });
  win.addEventListener('submit',e=>{
    if(e.target.id==='cx-library-form') {e.preventDefault();savePrototypeReference();return;}
    if(e.target.id!=='cx-flow-form') return;
    e.preventDefault();
    const flow=run.flowKey==='custom' && run.flowText.trim()?describedFlow(run.flowText.trim()):flowOptions().find(f=>f.key===run.flowKey);
    buildPrototype(flow);
  });
  $('cx-search').addEventListener('input',e=>{chatFilter=e.target.value;navHistory();});
  $('cx-composer').addEventListener('input',e=>{composing=e.target.value;$('cx-send').disabled=!composing.trim();});
  $('cx-form').addEventListener('submit',e=>{
    e.preventDefault();
    const prompt=composing.trim();
    if(!prompt || $('cx-send').disabled)return;
    if(!archiveChat && run.phase==='flow') {buildPrototype(describedFlow(prompt));return;}
    const named=savedBoards().find(([,board])=>prompt.toLowerCase().includes(board.title.toLowerCase()));
    newRun(named?.[0] || run.key,prompt);
    render(true);
  });
  $('cx-composer').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('cx-form').requestSubmit();}});
  window.addEventListener('resize',()=>{if(!win.hidden) layout();});
  document.addEventListener('visibilitychange',schedulePlayback);
  window.addEventListener('outermind:open-codex',()=>open());
  desktop.addEventListener('click',e=>{
    if (win.hidden || !win.classList.contains('cx-restored')) return;
    const app=e.target.closest('[data-desktop-app],.om-launch');
    if (app && app.dataset.desktopApp!=='codex') leave(true);
  },true);
  window.addEventListener('outermind:reset-preview-setup',()=>{stopReplay();clearTimeout(timer);clearTimeout(playbackTimer);run=null;win.hidden=true;desktop.inert=false;});
  document.addEventListener('click',e=>{
    const trigger=e.target.closest('[data-create-codex],[data-preview-project]');
    if(!trigger) return;
    if(!trigger.hasAttribute('data-preview-project')) return open(trigger.dataset.createCodex);
    const p=maintain.get(trigger.dataset.previewProject);
    if(p) {loadSavedProject(p);open();preview(viewNames[0],agentScreen(0,true));}
  });
})();
