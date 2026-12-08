const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');

function spiral(reduced) {
  const callbacks=[], outcomes=[];
  const ctx=vm.createContext({
    G:{over:false},_animating:false, Math:Object.assign(Object.create(Math),{random:()=>.99}),
    inB:(r,c)=>r>=0&&r<9&&c>=0&&c<9,
    document:{getElementById:()=>null},window:{matchMedia:()=>({matches:reduced})},
    setInfoPhase(){},sfxSPSpiral(){},reportLanding:(r,c)=>outcomes.push([r,c]),
    setTimeout:(f,n)=>callbacks.push([f,n])
  });
  vm.runInContext(fs.readFileSync('js/07-powers.js','utf8'),ctx);
  vm.runInContext('onSPLand=(r,c)=>reportLanding(r,c); launchSPAnimation()',ctx);
  const drain=()=>{let sum=0;while(callbacks.length){const [f,n]=callbacks.shift();sum+=n;f();}return sum;};
  return {ctx,outcomes,drain};
}

test('power announcement is bounded, preserves target, and releases to original landing once',()=>{
  const full=spiral(false); const reduced=spiral(true);
  assert.equal(full.ctx.G.spPaused,true);
  assert.ok(full.drain()<=710);
  assert.equal(reduced.drain(),115);
  assert.deepEqual(full.outcomes,[[8,8]]);
  assert.deepEqual(reduced.outcomes,[[8,8]]);
});

test('obsolete match timer never grants a power to a new board',()=>{
  const x=spiral(false);
  x.ctx.G={over:false};
  x.drain();
  assert.equal(x.outcomes.length,0);
  assert.equal(x.ctx.G.spPaused,undefined);
});

test('sound motifs avoid scheduling any notes while muted',()=>{
  const notes=[], callbacks=[];
  const ctx=vm.createContext({_sfxMuted:true,setTimeout:f=>callbacks.push(f),notes});
  vm.runInContext(fs.readFileSync('js/02-audio-fx.js','utf8'),ctx);
  vm.runInContext('tone=(freq)=>notes.push(freq); sfxCapture(); sfxSPSpiral(); sfxEncirclement();',ctx);
  assert.deepEqual(notes,[]); assert.deepEqual(callbacks,[]);
  vm.runInContext('_sfxMuted=false; sfxCapture();',ctx);
  assert.equal(callbacks.length,1); callbacks.shift()();
  assert.deepEqual(notes,[170,290]);
});

test('idle effects do not run a frame loop; reduced motion does not queue particles',()=>{
  const pending=[];
  const draw={clearRect(){throw new Error('idle draw');}};
  const ctx=vm.createContext({
    document:{getElementById:()=>({getContext:()=>draw})},window:{matchMedia:()=>({matches:true})},
    innerWidth:320,innerHeight:590,addEventListener(){},requestAnimationFrame:f=>pending.push(f)
  });
  vm.runInContext(fs.readFileSync('js/02-audio-fx.js','utf8'),ctx);
  assert.equal(vm.runInContext("FX.init(); FX.spawnQueen(30,40,'red'); FX.pts.length",ctx),0);
  assert.deepEqual(pending,[]);
});
