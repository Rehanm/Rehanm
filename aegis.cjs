const http = require('node:http');
const fs = require('node:fs');
const {assess,records} = require('./docs/aegis/case.js');
const assets = {'/':'index.html','/case.js':'case.js'};
const hosts = ['localhost:8787','127.0.0.1:8787'];

function createApp(request=fetch){
  return http.createServer(async(req,res)=>{
    const send=(code,body,type='application/json')=>{
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});
      res.end(body);
    };
    if(!hosts.includes(req.headers.host))return send(403,'{}');
    const path=req.url.split('?',1)[0];
    if(req.method==='GET' && Object.hasOwn(assets,path)){
      return send(200,fs.readFileSync(__dirname+'/docs/aegis/'+assets[path]),
        path==='/'?'text/html':'text/javascript');
    }
    if(req.url!=='/ask'||req.method!=='POST')return send(404,'{}');
    if(req.headers.origin!=='http://'+req.headers.host ||
       req.headers['content-type']!=='application/json')return send(403,'{}');
    let raw='',q;
    try{
      req.setEncoding('utf8');
      for await(const chunk of req){
        raw+=chunk;
        if(raw.length>4096)return send(413,'{}');
      }
      q=JSON.parse(raw).q;
      if(typeof q!=='string'||!q.trim()||q.length>400)return send(400,'{}');
    }catch{return send(400,'{}')}
    const answer=assess(q);
    if(!answer.allowDraft)return send(422,'{}');
    const context=answer.ids.map(id=>id+' '+records[id]).join('\n');
    try{
      const result=await request(process.env.IN_CONTAINER==='1'?
        'http://host.docker.internal:11434/api/generate':'http://127.0.0.1:11434/api/generate',{
        method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(60000),
        body:JSON.stringify({model:process.env.MODEL||'qwen2.5:1.5b',stream:false,
          system:'Answer only about this synthetic incident. Use the evidence below. Distinguish observations from hypotheses. Cite supplied IDs. Never claim to have performed actions. Limit to 100 words.\n'+context+'\nAnalyst guidance: '+answer.text,
          prompt:q,options:{temperature:0,num_predict:240}})
      });
      if(!result.ok)throw Error();
      const {response}=await result.json();
      if(typeof response!=='string'||!response.trim())throw Error();
      send(200,JSON.stringify({text:response}));
    }catch{send(503,'{}')}
  });
}
if(require.main===module)createApp().listen(8787,process.env.IN_CONTAINER==='1'?'0.0.0.0':'127.0.0.1');
module.exports=createApp;
