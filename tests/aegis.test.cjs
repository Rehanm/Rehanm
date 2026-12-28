const test=require('node:test');
const assert=require('node:assert/strict');
const {assess,records,brief}=require('../docs/aegis/case.js');
const createApp=require('../aegis.cjs');
const http=require('node:http');
for(const [question,expected] of [
  ['why did checkout fail','D1'],['Business impact','M3'],
  ['Audit evidence','P5'],['Recovery plan','P6'],['summary','C4']
]){
  test(question,()=>{
    const {ids}=assess(question);
    assert.ok(ids.includes(expected));
    assert.ok(ids.every(id=>records[id] && brief().includes(records[id])));
  });
}
test('avoid unsupported claims',()=>{
  assert.match(assess('approval').text,/cannot prove/);
  assert.match(assess('impact').text,/7%/);
  assert.deepEqual(assess('weather').ids,[]);
});
test('local HTTP contract with simulated inference',async t=>{
  let calls=0;
  const app=createApp(async(url,opts)=>{
    calls++;
    const body=JSON.parse(opts.body);
    if(body.prompt==='risk')throw Error();
    assert.ok(body.system.includes(records.P5));
    assert.ok(!body.system.includes(records.M3));
    return {ok:true,json:async()=>({response:'Check C4.'})};
  });
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
  t.after(()=>app.close());
  const ask=(q,origin='http://localhost:8787')=>new Promise((resolve,reject)=>{
    const req=http.request({hostname:'127.0.0.1',port:app.address().port,path:'/ask',method:'POST',
      headers:{Host:'localhost:8787',Origin:origin,'Content-Type':'application/json'}},res=>{
        let data='';
        res.on('data',chunk=>data+=chunk);
        res.on('end',()=>resolve([res.statusCode,JSON.parse(data)]));
      });
    req.on('error',reject);
    req.end(JSON.stringify({q}));
  });
  assert.deepEqual(await ask('audit'),[200,{text:'Check C4.'}]);
  assert.equal((await ask('risk'))[0],503);
  assert.equal((await ask('weather'))[0],422);
  assert.equal((await ask('audit','https://example.org'))[0],403);
  assert.equal((await ask('a'.repeat(401)))[0],400);
  assert.equal(calls,2);
});

test('handover identifies fixed analysis even after a local draft',()=>{
  const answer=assess('audit');
  answer.draft=true;
  answer.text='Synthetic model suggestion';
  const report=brief();
  assert.match(report,/Fixed demo analysis.*Chat messages and local AI drafts are excluded.*UTC/);
  assert.doesNotMatch(report,/Synthetic model suggestion/);
  assert.ok(report.includes(assess('audit').text));
});
