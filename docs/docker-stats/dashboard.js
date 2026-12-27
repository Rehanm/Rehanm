const limits={CPU:80,Memory:90,Disk:85,Swap:80};
const tone=(n,limit)=>n==null?'':n>=limit?'bad':n>=limit*.8?'warn':'good';
const percent=n=>n==null?'—':n+'%';
function reasons(c){
  const messages=[];
  if(c.state!=='running')messages.push('State: '+c.state);
  if(c.status?.includes('(unhealthy)'))messages.push('Health check failed');
  if(c.restarts>0)messages.push('Review restart history');
  if(c.mem>=72)messages.push('Memory at least 72% of limit');
  if(c.state==='running' && (c.cpu==null||c.mem==null))messages.push('Incomplete metrics');
  return messages;
}
function demo(tick){
  const wave=Math.round(6*Math.sin(tick/3));
  const rows=[
    ['api-gateway','gateway:2.8',18+wave,36,0,'running','369 MiB / 1 GiB','116 MB'],
    ['event-worker','worker:4.1',112+wave,92,3,'running','942 MiB / 1 GiB','312 MB'],
    ['cache','redis:7',2,24+wave,0,'running',Math.round((24+wave)*5.12)+' MiB / 512 MiB','11 MB'],
    ['nightly-export','export:1.2',null,null,0,'exited',null,'4 MB']
  ].map(([name,image,cpu,mem,restarts,state,memory,size],i)=>({
    id:'sample-'+i,name,image,cpu,mem,restarts,state,memory,size,
    net:state==='running'?(19+i*42+tick)+' MB / 8 MB':null,
    status:state==='running'?'Up 45 minutes':'Exited (0) 2 hours ago',
    io:state==='running'?'4 MB / 1 MB':null,pids:state==='running'?12+i:null
  }));
  return {machine:{CPU:38+wave,Memory:71,Disk:86,Swap:4},
    containers:{rows,dangling:2,warnings:[]},time:new Date().toISOString()};
}
if(typeof module!=='undefined')module.exports={tone,reasons,demo};
if(typeof document!=='undefined'){
  const $=s=>document.querySelector(s);
  const local=['localhost','127.0.0.1'].includes(location.hostname)&&location.port==='8790';
  let data,selected,timer,tick=0,busy=false;
  function add(parent,tag,value='',css=''){
    const el=document.createElement(tag);
    el.textContent=value;
    el.className=css;
    parent.append(el);
    return el;
  }
  function render(){
    const fleet=data?.containers;
    const rows=fleet?.rows||[];
    $('#metrics').replaceChildren();
    for(const [label,limit] of Object.entries(limits)){
      const n=data?.machine[label];
      const card=add($('#metrics'),'article','',tone(n,limit));
      add(card,'small',label.toUpperCase()+' · '+(n==null?'N/A':n>=limit?'CRITICAL':n>=limit*.8?'WARNING':'OK'));
      add(card,'b',percent(n));
      add(add(card,'div','','track'),'div').style.width=Math.min(100,n||0)+'%';
    }
    const up=rows.filter(c=>c.state==='running').length;
    const attention=rows.filter(c=>reasons(c).length).length;
    $('#notice').className=fleet?'':'bad';
    $('#notice').textContent=fleet?[up+' / '+rows.length+' running',attention+' to review',
      (fleet.dangling??'—')+' dangling images',...fleet.warnings].join('   ·   '):
      data?'Docker unavailable. Check the engine, CLI and active context. Host data only.':'Collector unreachable. Reconnect and refresh.';
    const query=$('input').value.trim().toLowerCase();
    const view=$('#filter').value,sort=$('#sort').value;
    const visible=rows.filter(c=>(c.name+' '+c.image).toLowerCase().includes(query)&&
      (view==='all'||(view==='issues'?reasons(c).length:view==='running'?c.state==='running':c.state!=='running')))
      .sort((a,b)=>(b[sort]??-1)-(a[sort]??-1));
    const table=$('tbody');
    table.replaceChildren();
    for(const c of visible){
      const tr=add(table,'tr'),cell=add(tr,'td');
      const button=add(cell,'button',c.name);
      button.setAttribute('aria-pressed',String(selected===c.id));
      button.onclick=()=>{selected=selected===c.id?null:c.id;render();if(selected)$('#detail').scrollIntoView({block:'nearest'})};
      add(cell,'small',c.image);
      const state=add(tr,'td',c.state,reasons(c).length?'warn':'good');
      if(reasons(c).length)add(state,'small','Review');
      add(tr,'td',percent(c.cpu));
      add(add(tr,'td',percent(c.mem),tone(c.mem,90)),'small',c.memory??'—');
      add(tr,'td',c.restarts??'—');
      add(tr,'td',c.net??'—');
      add(tr,'td',c.size?.split(' (')[0]??'—');
    }
    $('#count').textContent=fleet?visible.length+' of '+rows.length+' shown · Select a container for details.':'';
    const detail=$('#detail'),c=visible.find(row=>row.id===selected);
    detail.replaceChildren();
    detail.hidden=!c;
    if(c){
      add(detail,'h2',c.name+' · '+c.id);
      add(detail,'p',c.status+' · PIDs: '+(c.pids??'—')+' · Block I/O: '+(c.io??'—'));
      add(detail,'strong',reasons(c).join(' · ')||'No review flags');
      add(detail,'p','Recent CPU samples, oldest first');
      add(detail,'pre',(history.get(c.id)||[]).map(percent).join(' → '));
    }
  }
  const history=new Map();
  function schedule(){
    clearTimeout(timer);
    const ms=Number($('#rate').value)*1000;
    if(ms)timer=setTimeout(refresh,ms);
  }
  async function refresh(){
    if(busy)return;
    busy=true;
    $('#refresh').disabled=true;
    try{
      if(local){
        const res=await fetch('/snapshot',{signal:AbortSignal.timeout(30000)});
        if(!res.ok)throw Error();
        data=await res.json();
      }else data=demo(tick++);
    }catch{data=null}
    const ids=new Set();
    for(const c of data?.containers?.rows||[]){
      ids.add(c.id);
      history.set(c.id,[...(history.get(c.id)||[]),c.cpu].slice(-12));
    }
    for(const id of history.keys())if(!ids.has(id))history.delete(id);
    $('#stamp').textContent=data?'Sampled '+new Date(data.time).toLocaleString()+' · '+(local?'Local collector':'Simulated values only'):'No current sample';
    $('#save').disabled=!data;
    $('#refresh').disabled=busy=false;
    schedule();
    render();
  }
  $('#mode').textContent=local?'LOCAL COLLECTOR':'SIMULATED DEMO';
  $('#filter').onchange=$('#sort').onchange=$('input').oninput=render;
  $('#refresh').onclick=refresh;
  $('#rate').onchange=schedule;
  $('#save').onclick=()=>{
    if(!data)return;
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify({mode:local?'local':'demo',...data},null,2)],{type:'application/json'}));
    link.download='docker-stats-'+Date.now()+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  refresh();
}
