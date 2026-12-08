import test from 'node:test';
import assert from 'node:assert/strict';
import {simulator} from '../lab/powers-runtime.mjs';
import {scenarios,summarize} from '../lab/powers-benchmark.mjs';

test('power test matrix rotates starting colors and AI policy seats separately',()=>{
  const plan=scenarios();
  assert.equal(plan.length,2688);
  for (const n of [2,4]) {
    const group=plan.filter(c=>c.name===n+'-expert-vs-tactical');
    const slots=new Set(group.map(v=>v.seat+':'+v.policies.indexOf('expert')));
    assert.equal(slots.size,n*n);
  }
});

test('headless driver actually triggers original powers and is repeatable across games',()=>{
  const go=simulator();
  const config={players:4,seat:0,policies:Array(4).fill('basic')};
  const replay=go(77,config);
  assert.ok(replay.metrics.draws>0);
  assert.ok(replay.metrics.livingGrants+replay.metrics.corpseGrants>0);
  assert.ok(replay.metrics.emptyDraws<=replay.metrics.draws);
  assert.ok(replay.metrics.chargeClaims<=replay.metrics.emptyDraws);
  go(3429,{players:2,seat:1,policies:['tactical','basic']});
  assert.deepEqual(go(77,config),replay);
  assert.equal(replay.firstSame[0],'yellow');
});

test('lab aggregates count games and keep unresolved games separate from wins',()=>{
  const go=simulator();
  const rows=[77,67].map((seed,i)=>({name:'duel',...go(seed,{players:2,seat:i,policies:['tactical','basic'],limit:10})}));
  const sum=summarize(rows).duel;
  assert.equal(sum.games,2);
  assert.equal(Object.values(sum.finals).reduce((a,b)=>a+b),2);
  assert.equal(sum.starterCounts.yellow,1);
  assert.equal(sum.starterCounts.red,1);
  assert.equal(sum.seatPolicyCounts.tactical,2);
  assert.equal(sum.seatPolicyCounts.basic,2);
  for(const s of Object.values(sum.species))assert.ok((s.actions||0)<=(s.opportunities||0));
});
