const test=require('node:test');
const assert=require('node:assert/strict');
const {inventory,usage,snapshot}=require('./monitor.cjs');
const {demo,reasons,tone}=require('./dashboard.js');
const fake=async ([cmd])=>({
  ps:[{ID:'abcdef123456',Names:'worker',State:'running',Size:'1MB'},{ID:'111111111111',Names:'batch',State:'exited'}].map(c=>JSON.stringify(c)),
  stats:[JSON.stringify({ID:'abcdef123456',CPUPerc:'153.2%',MemPerc:'91.5%',MemUsage:'915MiB / 1000MiB'})],
  images:['same','same'],inspect:['abcdef123456 2','111111111111 0']
})[cmd];
test('match by ID and preserve multi-core CPU',async()=>{
  const result=await inventory(fake);
  assert.equal(result.rows[0].cpu,153.2);
  assert.equal(result.rows[0].restarts,2);
  assert.equal(result.rows[0].mem,91.5);
  assert.equal(result.rows[1].cpu,null);
  assert.equal(result.dangling,1);
});
test('no invented samples when Docker fails',async()=>{
  const result=await snapshot(async()=>{throw Error()});
  assert.equal(result.containers,null);
  assert.ok(result.machine.Memory>=0);
});
test('partial failures keep the inventory',async()=>{
  const result=await inventory(args=>args[0]==='ps'?fake(args):Promise.reject(Error()));
  assert.equal(result.rows.length,2);
  assert.equal(result.rows[0].cpu,null);
  assert.equal(result.warnings.length,3);
});
test('empty engine skips stats and inspect',async()=>{
  const calls=[];
  const result=await inventory(async args=>{calls.push(args[0]);return []});
  assert.deepEqual(result.rows,[]);
  assert.deepEqual(calls,['ps','images']);
});
test('disabled swap and thresholds',()=>{
  assert.equal(usage(0,0),null);
  assert.equal(usage(20,80),75);
  assert.equal(tone(72,90),'warn');
  assert.equal(tone(90,90),'bad');
});
test('review rules distinguish idle jobs and saturated workers',()=>{
  const {rows}=demo(0).containers;
  assert.deepEqual(rows.filter(c=>reasons(c).length).map(c=>c.name),['event-worker','nightly-export']);
});
