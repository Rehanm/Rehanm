const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('docs/restore-drill/index.html','utf8');
const source = html.split('<script id="engine">')[1].split('</script>')[0];
const {cases,decision,report} = vm.runInNewContext(source+'\n;({cases,decision,report})');
const valid = cases[2];

test('only replay meets all five requirements',()=>{
  assert.deepEqual(Array.from(cases,decision),['Hold','Hold','Reopen']);
});
test('both limits are inclusive',()=>{
  assert.equal(decision({...valid,age:5,elapsed:15}),'Reopen');
});
for(const [field,value] of Object.entries({age:6,elapsed:16,login:false,users:23,roles:5})){
  test(field+' alone can block a cutover',()=>{
    assert.equal(decision({...valid,[field]:value}),'Hold');
    assert.equal(decision({...valid,[field]:undefined}),'Hold');
  });
}
test('invalid measurements fail closed',()=>{
  for(const age of [-1,NaN,null,'2']) assert.equal(decision({...valid,age}),'Hold');
});
test('a partial report keeps unanswered decisions hidden',()=>{
  const result=report(['Reopen']);
  assert.match(result,/Your call: Reopen\nExpected: Hold/);
  assert.equal(result.match(/Pending/g).length,2);
  assert.ok(!result.includes(valid.note));
});
