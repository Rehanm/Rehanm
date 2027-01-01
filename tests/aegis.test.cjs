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
  assert.equal((await ask('Explain C4'))[0],422);
  assert.equal((await ask('Compare M3 and P6'))[0],422);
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

test('record lookups quote one source and keep interpretation fixed',()=>{
  for(const [id,record] of Object.entries(records)){
    for(const q of [id,'  explain '+id.toLowerCase()+' ','What does '+id+' mean?']){
      const answer=assess(q);
      assert.deepEqual(answer.ids,[id]);
      assert.ok(answer.text.startsWith(record+' '));
      assert.doesNotMatch(answer.text,/undefined/);
      assert.ok(!answer.allowDraft);
    }
  }
  assert.match(assess('C4').text,/unverified/);
  assert.match(assess('M3').text,/7%/);
  assert.match(assess('P6').text,/Exactly 1% fails/);
});

test('unknown IDs get no citations and longer questions retain topic routing',()=>{
  assert.deepEqual(assess('C40').ids,[]);
  assert.deepEqual(assess('M3 and C4').ids,[]);
  assert.deepEqual(assess('Does C4 prove approval?'),assess('audit'));
});

test('availability comparison applies the strict threshold without inference',()=>{
  const answer=assess('Compare M3 and P6');
  assert.deepEqual(answer.ids,['M3','P6']);
  assert.ok(!answer.allowDraft);
  assert.match(answer.text,/84 ÷ 1,200 = 7%/);
  assert.match(answer.text,/12 failures.*exactly 1%.*at most 11/);
  assert.match(answer.text,/two consecutive five-minute windows/);
  for(const q of ['M3 and P6',' p6 vs. m3? ','Compare P6 with M3']){
    assert.deepEqual(assess(q),answer);
  }
  assert.deepEqual(assess('M3 and P60').ids,[]);
});
