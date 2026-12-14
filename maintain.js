'use strict';

const maintain = (() => {
  const baseSkills = ['starter-mcp-guide','starter-pre-prototype'];
  const statusNames = {ready:'Ready for review',active:'Active',closed:'Closed',archived:'Archived'};
  const groupNames = {reference:'References',note:'Notes',skill:'Skills'};
  let projectId = '', step = 'status', draft = null, notice = '';
  const projects = () => db.maintainedProjects || [];
  const get = id => projects().find(p => p.id === id);
  const sampleId = 'sample-agent-review';
  const token = item => item.kind + ':' + item.id;
  const button = (action,label,primary=false,attrs='') => '<button type="button" data-mt="'+action+'" class="'+(primary?'primary':'')+'" '+attrs+'>'+escape(label)+'</button>';
  const colorId = p => 'maintain-colors-'+p.id;
  const activeTicket = p => !!p && p.ticket.open && !['closed','archived'].includes(p.status);
  const receiptStatus = p => activeTicket(p) ? (p.ticket.renewed?'Renewed':'Approved') : 'Closed';

  // Store identifiers and source credits. The editable text stays in its original library or canvas record.
  function makeProject(data) {
    const now=Date.now();
    return {...data, status:'ready', created:now, updated:now, note:'', revision:0,
      ticket:{open:true,renewed:false,scope:['link',...data.items.map(token)]}};
  }
  function sample() {
    const items=['starter-import-flow','starter-market-palette',...baseSkills].map(id=>db.refs.find(r=>r.id===id)).filter(Boolean)
      .map(r=>({id:r.id,kind:r.moduleId==='skills'?'skill':'reference',title:r.title,credit:r.credit || r.source,used:true}));
    const p=makeProject({id:sampleId,title:'Agent run review',direction:'console',directionName:'Signal console',
      flow:{key:'run-review',name:'Review a paused run',steps:['Find a run','Inspect evidence','Decide'],source:'Demo flow'},
      linkTitle:'Agent traces and approvals',boardKey:'',colors:['#175746','#edf4ef','#d19b43'],items});
    p.note='Keep the run ID visible when a reviewer opens the permission request.';
    return p;
  }
  function current() { return get(projectId) || (projectId===sampleId?sample():null); }
  function snapshot(run,direction) {
    const seen=new Set();
    const items=[];
    for(const entry of run.queue) {
      if(entry.type==='map') continue;
      const kind=entry.type==='skill' || entry.ref?.moduleId==='skills'?'skill':entry.type==='note'?'note':'reference';
      const item={id:entry.id,kind,title:entry.name,credit:entry.credit || entry.path[1],used:entry.type==='skill'||run.picked.has(entry.id)};
      if(!seen.has(token(item))) {seen.add(token(item));items.push(item);}
    }
    return makeProject({id:uid(),title:'Agent run review',direction:direction.key,directionName:direction.name,
      flow:{...run.flow},linkTitle:run.title,boardKey:run.key,colors:[direction.ink,direction.paper,'#d19b43'],items});
  }
  function storeProject(p,nextRefs=db.refs,nextBoards=db.canvases) {
    const previous=db;
    db={...db,refs:nextRefs,canvases:nextBoards,maintainedProjects:[p,...projects().filter(other=>other.id!==p.id)]};
    if(save()) return true;
    db=previous;
    return false;
  }
  function linkExists(p) {return !p.boardKey || !!db.canvases?.[p.boardKey];}
  function resolve(p,item) {
    if(item.kind==='note') {
      const node=db.canvases?.[p.boardKey]?.nodes?.find(n=>n.id===item.id && !n.refId);
      return node ? {value:node.note || '',title:item.title,path:['OuterMind','Library','Canvas',p.linkTitle,'Canvas note']} : null;
    }
    const ref=db.refs.find(r=>r.id===item.id);
    if(!ref) return null;
    return {value:(item.kind==='skill'?ref.text:ref.reason) || '',title:ref.title,
      path:['OuterMind',workspaceModules[ref.moduleId]?.[0] || 'Library',ref.title],ref};
  }
  function scopedRead(p,key) {
    if(!activeTicket(p) || !p.ticket.scope.includes(key)) return null;
    if(key==='reflection') return p.note?{id:key,type:'note',name:'Project reflection',path:['OuterMind','Maintain',p.title,'Project reflection'],detail:p.note}:null;
    if(key==='link') return linkExists(p)?{type:'map',id:key,name:p.linkTitle,path:['OuterMind','Library','Canvas','Knowledge Links',p.linkTitle],detail:p.linkTitle}:null;
    const item=p.items.find(i=>token(i)===key);
    const result=item && resolve(p,item);
    if(!result) return null;
    return {id:item.id,type:item.kind==='reference'?'ref':item.kind,name:result.title,path:result.path,
      detail:result.value,credit:item.credit,ref:result.ref};
  }
  function scopeName(p,key) {return key==='link'?p.linkTitle:key==='reflection'?'Project reflection':p.items.find(i=>token(i)===key)?.title || key;}
  function receipt(p) {
    return '<section class="mt-receipt"><strong>Project access ticket · '+receiptStatus(p)+'</strong><p>Codex via MCP · '+(activeTicket(p)?'Read only':'Access ended')+'</p>'+
      (activeTicket(p)?'<ul>'+p.ticket.scope.map(k=>'<li>'+escape(scopeName(p,k))+'</li>').join('')+'</ul>':'')+'<small>Write and delete permissions are off.</small></section>';
  }
  function reset(id='') {projectId=id;step='status';draft=null;notice='';}
  function open(id,{reviewClosing=false}={}) {
    reset(id);
    const p=get(id);
    if(reviewClosing && p?.status==='closed') {draft=newDraft(p,'close');step='materials';}
    window.dispatchEvent(new Event('outermind:open-maintain'));
  }
  function newDraft(p,branch) {
    return {branch,scope:[...p.ticket.scope],edits:new Map(),projectNote:p.note || '',
      saveColors:!db.refs.some(r=>r.id===colorId(p)),outcome:branch==='close'?'archive':'update',revision:p.revision};
  }
  function colorSkill(p) {
    const name=p.directionName+' color guide';
    const credits=p.items.filter(i=>i.used && i.kind==='reference').map(i=>'- '+i.title+(i.credit?' · '+i.credit:''));
    return {id:colorId(p),title:name,kind:'Skill',moduleId:'skills',source:'Project review',credit:p.title+' · '+p.directionName,
      capture:'Project color skill',fileName:'color-guide.md',reason:'Reuse the color roles from '+p.directionName+' in another prototype.',
      colors:[...p.colors],text:'# '+name+'\n\nUse this palette for an agent review interface.\n\n- Accent '+p.colors[0]+': identify the active run or a primary action.\n- Surface '+p.colors[1]+': group related evidence.\n- Attention '+p.colors[2]+': flag a pending decision and pair it with a text label.\n\nSource project: '+p.title+'\nDirection: '+p.directionName+'\nFlow: '+p.flow.name+'\nKnowledge Link: '+p.linkTitle+(credits.length?'\n\nSource credits\n'+credits.join('\n'):'')};
  }
  function heading(title,subtitle,action='') {
    return '<div class="heading mt-heading"><div><h1 tabindex="-1">'+escape(title)+'</h1><p>'+escape(subtitle)+'</p></div>'+action+'</div>';
  }
  function swatches(p) {
    return '<div class="mt-swatches">'+p.colors.map(color=>'<i style="background:'+( /^#[0-9a-f]{6}$/i.test(color)?color:'#ccc')+'" title="'+escape(color)+'"></i>').join('')+'</div>';
  }
  function overview() {
    const records=projects();
    const cards=records.length?records:[sample()];
    return heading('Maintain','Review completed work and decide what to carry forward.')+'<div class="mt-projects">'+cards.map(p=>
      '<button type="button" class="mt-project-card" data-mt="project" data-id="'+escape(p.id)+'">'+swatches(p)+'<div><small>'+(!records.length?'Completed example':statusNames[p.status])+'</small><strong>'+escape(p.title)+'</strong><span>'+escape(p.directionName+' · '+p.flow.name)+'</span><small>'+escape(p.linkTitle)+'</small></div><b aria-hidden="true">›</b></button>').join('')+'</div>';
  }
  function context(p) {
    const summary=[['Direction',p.directionName],['Interaction flow',p.flow.name],['Knowledge Link',p.linkTitle]];
    return '<div class="mt-context" role="complementary" aria-label="Project details"><div class="mt-project-art">'+swatches(p)+'<span>'+escape(p.directionName)+'</span></div>'+
      '<h3>Project details</h3><dl>'+summary.map(([k,v])=>'<dt>'+k+'</dt><dd>'+escape(v)+'</dd>').join('')+
      '<dt>Codex access</dt><dd>'+receiptStatus(p)+' · '+(activeTicket(p)?'read only':'no access')+'</dd></dl>'+
      (p.projectId?'<button type="button" data-proj="open" data-id="'+escape(p.projectId)+'">Open project</button>':button('prototype','Open in Codex'))+'</div>';
  }
  function status(p) {
    const closed=['closed','archived'].includes(p.status);
    const done=closed?'The project is '+p.status+'. Codex access has ended.':'The prototype is ready. Decide whether this project needs another pass.';
    return '<h2>Review project status</h2><p>'+done+'</p>'+(p.lastReview?'<div class="mt-previous"><strong>Last review · '+new Date(p.updated).toLocaleDateString('en-US',{month:'short',day:'numeric'})+'</strong><p>'+escape(p.lastReview)+'</p>'+(p.note?'<p>'+escape(p.note)+'</p>':'')+'</div>':'')+'<div class="mt-choices">'+
      (!closed?'<button data-mt="complete"><strong>Complete &amp; close</strong><span>End the current access ticket, then review what to keep.</span></button>':'')+
      '<button data-mt="continue"><strong>'+(closed?'Reopen project':'Continue project')+'</strong><span>Choose what Codex can read for the next round.</span></button>'+
      (p.status==='closed'?'<button data-mt="finish"><strong>Review closing changes</strong><span>Finish the review or archive the project.</span></button>':'')+'</div>';
  }
  function scopeView(p) {
    const options=[{key:'link',name:p.linkTitle,group:'Knowledge Link',exists:linkExists(p)},...p.items.map(i=>({key:token(i),name:i.title,group:groupNames[i.kind],exists:!!resolve(p,i)}))];
    if(p.note) options.push({key:'reflection',name:'Project reflection',group:'Notes',exists:true});
    return '<h2>Renew the access ticket</h2><p>Select the items Codex may read during the next project round.</p><div class="mt-scope">'+options.map(o=>
      '<label><input type="checkbox" data-mt-scope="'+escape(o.key)+'" '+(draft.scope.includes(o.key)&&o.exists?'checked ':'')+(o.exists?'':'disabled')+'><span><b>'+escape(o.name)+'</b><small>'+escape(o.group)+(o.exists?'':' · unavailable')+'</small></span></label>').join('')+
      '</div><p class="mt-small">Read only · This project · Ends when you close or archive it</p><div class="mt-actions">'+button('back','Back')+
      button('renew','Approve ticket & continue',true,draft.scope.length?'':'disabled')+'</div>';
  }
  function reviewItems(p,kind) {
    return p.items.filter(i=>i.kind===kind).map(i=>{
      const key=token(i),source=resolve(p,i),val=draft.edits.get(key)?.next ?? source?.value;
      return '<details class="mt-item"><summary><span>'+escape(source?.title || i.title)+'</span><small>'+escape(source?(i.credit || groupNames[kind]):'Source unavailable')+'</small></summary>'+
        (source?'<label>'+({reference:'Library reference note',note:'Canvas note',skill:'Library skill instructions'})[kind]+'<textarea rows="'+(kind==='skill'?6:3)+'" data-mt-edit="'+escape(key)+'">'+escape(val)+'</textarea></label>':'<p>This item is no longer in the workspace.</p>')+'</details>';
    }).join('');
  }
  function materials(p) {
    const existing=db.refs.find(r=>r.id===colorId(p));
    return '<h2>Review project materials</h2><p>Edit the references, notes and skills you want to keep for future work.</p>'+
      Object.entries(groupNames).map(([kind,label])=>'<section class="mt-group"><h3>'+label+'</h3>'+reviewItems(p,kind)+
      (kind==='reference'&&!p.items.some(i=>i.kind===kind)?'<p class="mt-small">This project used no library references.</p>':'')+
      (kind==='note'?'<label class="mt-note">Project reflection<textarea rows="2" data-mt-note placeholder="What should you remember for the next round?">'+escape(draft.projectNote)+'</textarea></label>':'')+
      (kind==='skill'?'<div class="mt-colors">'+swatches(p)+'<label><input type="checkbox" data-mt-colors '+(existing?'disabled checked':draft.saveColors?'checked':'')+'><span><strong>'+escape(p.directionName)+' color guide</strong><small>'+(existing?'Saved in Skills':'Save these color roles as a reusable library skill.')+'</small></span></label></div>':'')+'</section>').join('')+
      '<div class="mt-actions">'+button('back','Back')+button('confirm','Review changes',true)+'</div>';
  }
  function confirmation(p) {
    const changes=[...draft.edits.values()].map(change=>'<details class="mt-change"><summary>'+escape(change.title)+'</summary><p>Before</p><pre>'+escape(change.before || 'Empty')+'</pre><p>After</p><pre>'+escape(change.next || 'Empty')+'</pre></details>');
    if(draft.projectNote!==(p.note || '')) changes.push('<div class="mt-change"><b>Project reflection</b><p>'+escape(draft.projectNote || 'Clear reflection')+'</p></div>');
    if(draft.saveColors) changes.push('<div class="mt-change"><b>Add to Skills</b><p>'+escape(p.directionName)+' color guide</p></div>');
    return '<h2>Confirm changes</h2><p>Review the updates before applying them to your workspace.</p><div class="mt-changes">'+(changes.join('') || '<p>No material edits.</p>')+
      '</div><fieldset class="mt-outcome"><legend>Project outcome</legend>'+[['update',draft.branch==='close'?'Keep closed':'Update project'],['archive','Archive project']].map(([key,label])=>'<label><input type="radio" name="mt-outcome" value="'+key+'" '+(draft.outcome===key?'checked':'')+'> '+label+'</label>').join('')+
      '</fieldset><p class="mt-small" id="mt-outcome-note">'+outcomeNote()+'</p><div class="mt-actions">'+button('back','Back')+button('apply','Confirm & apply',true)+'</div>';
  }
  function outcomeNote() {return draft.outcome==='archive'?'Archive keeps the project and ends Codex access. You can reopen it later.':draft.branch==='close'?'Changes are saved with the project closed and access ended.':'The project stays active with its renewed read-only ticket.';}
  function finished(p) {
    const skill=db.refs.find(r=>r.id===colorId(p));
    return '<h2>Project '+(p.status==='archived'?'archived':p.status==='closed'?'closed':'updated')+'</h2><p>'+escape(p.lastReview || '')+'</p>'+
      (skill?'<div class="mt-saved">'+swatches(p)+'<div><small>Saved in Skills</small><strong>'+escape(skill.title)+'</strong></div>'+button('skill','View skill')+'</div>':'')+
      '<div class="mt-actions">'+button('status','Review status')+button('all','Back to projects',true)+'</div>';
  }
  function view() {
    const p=current();
    if(!p) return '<section class="maintain">'+overview()+'</section>';
    const stageNames=['Project status',...(draft?.branch==='continue'?['Access ticket']:[]),'Materials','Confirmation'];
    const stageIndex=step==='status'?0:step==='ticket'?1:step==='materials'?stageNames.length-2:stageNames.length-1;
    const body=step==='status'?status(p):step==='ticket'?scopeView(p):step==='materials'?materials(p):step==='confirm'?confirmation(p):finished(p);
    return '<section class="maintain">'+button('all','‹ Maintain projects')+heading(p.title,p.directionName+' · '+p.flow.name,'<span class="mt-status">'+statusNames[p.status]+'</span>')+
      '<div class="mt-layout"><div class="mt-main">'+(step==='done'?'':'<ol class="mt-steps" aria-label="Project review progress">'+stageNames.map((l,i)=>'<li '+(i===stageIndex?'aria-current="step"':'')+'>'+l+'</li>').join('')+
      '</ol>')+body+(notice?'<p class="mt-error" role="alert">'+escape(notice)+'</p>':'')+'</div>'+context(p)+'</div></section>';
  }
  function apply(p) {
    if(p.revision!==draft.revision) {notice='This project changed. Return to project status and start a new review.';return false;}
    let refs=[...db.refs],boards=db.canvases;
    const board=boards?.[p.boardKey];
    let nodes=board?.nodes;
    for(const [key,change] of draft.edits) {
      const item=p.items.find(i=>token(i)===key),source=item && resolve(p,item);
      if(!source || source.value!==change.before) {
        notice='A source changed during review. Go back to Materials and review its current text.';
        draft.edits.delete(key);
        return false;
      }
      if(item.kind==='note') nodes=nodes.map(n=>n.id===item.id?{...n,note:change.next}:n);
      else refs=refs.map(r=>r.id===item.id?{...r,[item.kind==='skill'?'text':'reason']:change.next}:r);
    }
    if(nodes && nodes!==board.nodes) boards={...boards,[p.boardKey]:{...board,nodes}};
    const items=p.items.map(item=>item.kind==='note' && draft.edits.has(token(item))?{...item,title:draft.edits.get(token(item)).next.slice(0,55) || 'Canvas note'}:item);
    if(draft.saveColors && !refs.some(r=>r.id===colorId(p))) {
      const skill=colorSkill(p);
      refs.unshift(skill);items.push({id:skill.id,kind:'skill',title:skill.title,credit:p.title,used:false});
    }
    const status=draft.outcome==='archive'?'archived':draft.branch==='close'?'closed':'active';
    const changed=draft.edits.size+(draft.projectNote!==(p.note || '')?1:0)+(draft.saveColors?1:0);
    const lastReview=(changed?changed+' material update'+(changed===1?'':'s')+' saved. ':'Project review saved. ')+(status==='active'?'Codex can read only the items on the renewed ticket.':'Codex access has ended.');
    return storeProject({...p,items,note:draft.projectNote,status,ticket:{...p.ticket,open:status==='active'},revision:p.revision+1,updated:Date.now(),lastReview},refs,boards);
  }
  function redraw(focus=true) {
    render();
    if(focus) {const heading=$('main').querySelector('.mt-main h2,.mt-heading h1');if(heading){heading.tabIndex=-1;heading.focus();}}
  }
  function closeProject(p) {
    if(!activeTicket(p)) return p;
    const next={...p,status:'closed',ticket:{...p.ticket,open:false},revision:p.revision+1,updated:Date.now()};
    return storeProject(next)?next:null;
  }
  function begin(p,branch) {
    if(branch==='close') {p=closeProject(p);if(!p) return;}
    draft=newDraft(p,branch);
    draft.scope=draft.scope.filter(k=>k==='link'?linkExists(p):k==='reflection'?!!p.note:p.items.some(i=>token(i)===k && resolve(p,i)));
    step=branch==='close'?'materials':'ticket';redraw();
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-mt]');if(!el || !el.closest('.maintain')) return;
    const action=el.dataset.mt,p=current();notice='';
    if(action==='all') { reset();redraw();return; }
    if(action==='project') { reset(el.dataset.id);redraw();return; }
    if(!p) return;
    switch(action) {
      case 'complete': case 'finish': return begin(p,'close');
      case 'continue': return begin(p,'continue');
      case 'renew': {
        if(step!=='ticket'||!draft.scope.length) return;
        const next={...p,status:'active',ticket:{open:true,renewed:true,scope:[...draft.scope]},revision:p.revision+1,updated:Date.now()};
        if(!storeProject(next)) return;
        draft.revision=next.revision;step='materials';break;
      }
      case 'back':
        if(step==='confirm') step='materials';
        else if(step==='materials' && draft.branch==='continue') step='ticket';
        else {reset(p.id);}
        break;
      case 'confirm': if(step!=='materials') return;step='confirm';break;
      case 'apply': if(step!=='confirm') return;if(apply(p)){step='done';draft=null;}break;
      case 'status': reset(p.id);break;
      case 'skill': return openOrganizeReference(colorId(p));
      case 'prototype': if(!get(p.id) && !storeProject(p)) return;window.dispatchEvent(new CustomEvent('outermind:maintained-prototype',{detail:p.id}));return;
      default: return;
    }
    redraw();
  });
  document.addEventListener('input',e=>{
    if(!draft || !e.target.closest('.maintain')) return;
    const el=e.target,p=current();
    if(el.matches('[data-mt-edit]')) {
      const key=el.dataset.mtEdit,item=p.items.find(i=>token(i)===key),source=resolve(p,item);
      if(!source) return;
      const before=draft.edits.get(key)?.before ?? source.value;
      if(el.value===before) draft.edits.delete(key);
      else draft.edits.set(key,{title:source.title,before,next:el.value});
    } else if(el.matches('[data-mt-note]')) draft.projectNote=el.value;
  });
  document.addEventListener('change',e=>{
    if(!draft || !e.target.closest('.maintain')) return;
    const el=e.target;
    if(el.matches('[data-mt-scope]')) {
      draft.scope=Array.from($('main').querySelectorAll('[data-mt-scope]:checked:not(:disabled)'),input=>input.dataset.mtScope);
      $('main').querySelector('[data-mt=renew]').disabled=!draft.scope.length;
    } else if(el.matches('[data-mt-colors]')) draft.saveColors=el.checked;
    else if(el.name==='mt-outcome') {draft.outcome=el.value;$('mt-outcome-note').textContent=outcomeNote();}
  });
  window.addEventListener('storage',event=>{
    if(event.key!=='outermind-web-v1' || !event.newValue) return;
    let latest;
    try { latest=JSON.parse(event.newValue); } catch { return; }
    if(!Array.isArray(latest.refs) || JSON.stringify(latest.maintainedProjects || [])===JSON.stringify(projects())) return;
    const before=get(projectId);
    db=latest;
    const after=get(projectId);
    if(before && before.revision!==after?.revision) {
      reset(after?.id || '');notice='The project was updated in another window.';
    }
    if(page==='Maintain' && !$('om-workspace').hidden) redraw(false);
    window.dispatchEvent(new Event('outermind:project-access-changed'));
  });
  window.addEventListener('outermind:reset-preview-setup',()=>reset());
  return {view,reset,open,get,snapshot,storeProject,closeProject,scopedRead,activeTicket,receipt,receiptStatus};
})();
