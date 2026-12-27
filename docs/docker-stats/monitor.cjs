const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const {promisify} = require('node:util');
const exec = promisify(require('node:child_process').execFile);
const wait = require('node:timers/promises').setTimeout;

async function docker(args) {
  const {stdout} = await exec('docker',args,{timeout:12000,maxBuffer:8388608,windowsHide:true});
  return stdout.trim().split(/\r?\n/).filter(Boolean);
}
function cpu() {
  return os.cpus().reduce(([idle,total],{times})=>
    [idle+times.idle,total+Object.values(times).reduce((a,b)=>a+b,0)],[0,0]);
}
const usage = (free,total)=>total>0 ? +(100*(1-free/total)).toFixed(1) : null;

async function host() {
  const [idle,total]=cpu();
  await wait(350);
  const [now,sum]=cpu();
  let disk=null, swap=null;
  try {
    const stat=fs.statfsSync(__dirname);
    disk=usage(stat.bavail,stat.blocks);
  } catch {}
  if(process.platform==='linux'){
    try {
      const info=fs.readFileSync('/proc/meminfo','utf8');
      const kb=key=>Number(info.match(new RegExp(key+': +([0-9]+)'))?.[1]);
      swap=usage(kb('SwapFree'),kb('SwapTotal'));
    } catch {}
  }
  return {CPU:usage(now-idle,sum-total),Memory:usage(os.freemem(),os.totalmem()),Disk:disk,Swap:swap};
}

async function inventory(run=docker) {
  const format=['--format','{{json .}}'];
  const list=(await run(['ps','-a','--size',...format])).map(line=>JSON.parse(line));
  const ids=list.map(c=>c.ID);
  if(ids.some(id=>!/^[a-f0-9]{12,64}$/.test(id)))throw Error('Unexpected ID');
  const warnings=[];
  async function optional(args,label){
    try{return await run(args)}catch{warnings.push(label+' unavailable');return []}
  }
  const [stats,images]=await Promise.all([
    list.some(c=>c.State==='running') ? optional(['stats','--no-stream',...format],'Usage') : [],
    optional(['images','--filter','dangling=true','--quiet'],'Image inventory')
  ]);
  const restarts=new Map();
  for(let i=0;i<ids.length;i+=64){
    const lines=await optional(['inspect','--type','container','--format','{{.Id}} {{.RestartCount}}',...ids.slice(i,i+64)],'Restart count');
    for(const line of lines){
      const [id,count]=line.split(' ');
      restarts.set(id.slice(0,12),Number(count));
    }
  }
  const samples=new Map(stats.map(line=>{
    const s=JSON.parse(line);
    return [s.ID.slice(0,12),s];
  }));
  const rows=list.map(c=>{
    const key=c.ID.slice(0,12);
    const s=c.State==='running'?samples.get(key):null;
    const percent=value=>/^[0-9.]+%$/.test(value)?parseFloat(value):null;
    return {id:key,name:c.Names,image:c.Image,state:c.State,status:c.Status,
      cpu:percent(s?.CPUPerc),mem:percent(s?.MemPerc),memory:s?.MemUsage,
      net:s?.NetIO,io:s?.BlockIO,pids:s?.PIDs,size:c.Size,restarts:restarts.get(key)??null};
  });
  return {rows,warnings:[...new Set(warnings)],dangling:warnings.includes('Image inventory unavailable')?null:new Set(images).size};
}

async function snapshot(run=docker){
  const [machine,containers]=await Promise.all([host(),inventory(run).catch(()=>null)]);
  return {machine,containers,time:new Date().toISOString()};
}
function server(read=snapshot){
  let active, last=0;
  const assets=new Map([['/','index.html'],['/dashboard.js','dashboard.js']]);
  return http.createServer(async(req,res)=>{
    function send(code,type,body){
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
        'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
        'X-Content-Type-Options':'nosniff'});
      res.end(body);
    }
    if(!['localhost:8790','127.0.0.1:8790'].includes(req.headers.host) || req.method!=='GET')
      return send(403,'text/plain','Forbidden');
    if(assets.has(req.url)){
      const file=assets.get(req.url);
      return send(200,file.endsWith('js')?'text/javascript':'text/html',fs.readFileSync(__dirname+'/'+file));
    }
    if(req.url!=='/snapshot')return send(404,'text/plain','Unknown path');
    if(req.headers['sec-fetch-site']!=='same-origin')return send(403,'text/plain','Same origin only');
    if(!active || Date.now()-last>4000){
      last=Infinity;
      active=read().finally(()=>{last=Date.now()});
    }
    try{send(200,'application/json',JSON.stringify(await active))}
    catch{send(503,'application/json','{}')}
  });
}
if(require.main===module)server().listen(8790,'127.0.0.1',()=>console.log('Docker Stats: http://127.0.0.1:8790'));
module.exports={server,inventory,snapshot,usage};
