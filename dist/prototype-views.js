'use strict';

const prototypeViews=(()=>{
  const viewNames=['Run overview','Execution trace','Human approval'];
  const directions=[
    {key:'console',name:'Signal console',description:'A compact queue with status chips for scanning many runs.',ink:'#175746',paper:'#edf4ef',first:'Run queue'},
    {key:'dossier',name:'Evidence brief',description:'A paper-like report with generous space for evidence and decisions.',ink:'#734b36',paper:'#f8f1e5',first:'Review brief'},
    {key:'timeline',name:'Trace studio',description:'A dark event timeline for following one run from start to finish.',ink:'#a9b5ff',paper:'#24283a',first:'Activity stream'}
  ];
  function screen(project,n,interactive=false) {
    const d=directions.find(item=>item.key===project.direction), flow=project.flow, decision=project.decision;
    const badge=(label,kind)=>'<span class="agent-badge '+kind+'">'+label+'</span>';
    const liveStatus=badge(decision || 'Pending',decision==='Approved'?'green':'amber');
    const target=(label,i,action='')=>interactive
      ? `<button type="button" ${action?'data-cx="'+action+'"':'data-cx-screen="'+i+'"'}>${escape(label)}</button>`
      : '<span>'+escape(label)+'</span>';
    const steps=flow.steps,waypoints=steps.length>1?[steps[0],steps.length>2?steps[Math.floor((steps.length-1)/2)]:'Review',steps.at(-1)]:viewNames;
    const sample=flow.key==='run-review';
    const task=sample?'Weekly report':flow.key==='handoff'?'Incident release':flow.name;
    const targetFile=sample?'reports/weekly.md':flow.key==='handoff'?'incidents/handoff.md':'reviews/run-2048.md';
    const change=sample?'Append weekly summary':flow.key==='handoff'?'Record release decision':'Append flow review';
    const table='<div class="agent-table"><small>RUN / TASK</small><small>STATUS</small><b>2048　'+escape(task)+'</b>'+liveStatus+'<b>2047　Refresh index</b>'+badge('Done','green')+'<b>2046　Archive events</b>'+badge('Done','green')+'</div>';
    const brief='<div class="agent-brief"><small>CASE FILE　/　2048</small><h4>'+escape(task)+'</h4><p>The agent is waiting to write its findings. Check the evidence before release.</p>'+liveStatus+'</div>';
    const feed='<ol class="agent-timeline"><li><time>09:41</time>2048 · '+escape(task)+' '+liveStatus+'</li><li><time>09:32</time>2047 · Index refreshed</li><li><time>08:56</time>2046 · Events archived</li></ol>';
    const trace='<ol class="agent-timeline"><li><time>09:41:02</time>'+escape(sample?'Read source notes':'Inspect '+waypoints[0])+'</li><li><time>09:41:05</time>'+escape(sample?'Draft weekly report':'Check '+waypoints[1])+'</li><li><time>09:41:08</time>Request write '+liveStatus+'</li></ol>';
    const queue=d.key==='timeline'?feed:d.key==='dossier'?brief:table;
    const review='<div class="agent-permission"><b>Request to write</b> '+liveStatus+'<dl><dt>File</dt><dd>'+targetFile+'</dd><dt>Change</dt><dd>'+change+'</dd></dl></div>';
    const foot=n===0 ? target(waypoints[1]+' →',1) : n===1 ? target(waypoints[2]+' →',2) :
      decision ? target('Back to overview',0) : target('Decline',0,'decline-example')+target('Approve',0,'approve-example');
    return `<div class="cx-agent-frame theme-${d.key}" style="--agent-ink:${d.ink};--agent-paper:${d.paper}"><div class="cx-agent-screen"><div class="agent-bar"><b>◈　Relay</b><span>${escape(d.name)}</span></div><div class="agent-body"><small title="${escape(flow.name)}">${escape(flow.name)}　/　${n+1} of 3</small><h3>${escape(waypoints[n])}</h3><span class="agent-view-label">${[d.first,'Run 2048 · Execution trace','Run 2048 · Human approval'][n]}</span>${[queue,trace,review][n]}</div><div class="agent-actions">${foot}</div></div></div>`;
  }
  return {directions,viewNames,screen};
})();
