import { game } from './runtime.mjs';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
const legacy='94c2ebc';
const old=execFileSync('git',['show',legacy+':js/06-ai.js'],{encoding:'utf8'});
const repeat=[];
for(let i=1;i<=24;i++) for(const starter of ['yellow','red']) for(const swap of [false,true]){
  const yellow=swap?'guardian':'hunter', red=swap?'hunter':'guardian';
  const base={starter,yellow,red,limit:140};
  repeat.push([game(0x10385*i,base),game(0x10385*i,{...base,drawRepeats:3})]);
}
const cut=repeat.filter(([,trial])=>trial.terminal==='repetition-draw');
const models={};
for(const [version,aiSource] of [['legacy',old],['revised',null]]){
  const runs=[];
  for(let i=1;i<=4;i++) for(const starter of ['yellow','red']) for(const swap of [false,true]){
    const yellow=swap?'expert':'tactical',red=swap?'tactical':'expert';
    const start=performance.now();
    const r=game(0x10385*i,{starter,yellow,red,limit:96,aiSource,expertClockStep:16});
    runs.push({result:r.winner?({yellow,red})[r.winner]:r.terminal,plies:r.plies,
               ms:Math.round(performance.now()-start)});
  }
  models[version]={games:runs.length,
    outcomes:Object.fromEntries([...new Set(runs.map(r=>r.result))].map(k=>[k,runs.filter(r=>r.result===k).length])),
    totalRuntimeMs:runs.reduce((a,r)=>a+r.ms,0),
    medianMatchMs:runs.map(r=>r.ms).sort((a,b)=>a-b)[Math.floor(runs.length/2)]};
}
const result={
  scope:'solo duel, powers off, seeded, no network; Expert budget simulated as 16 ms per deadline clock call, no mobile performance claim',
  baselineAICommit:legacy,
  repetition:{games:repeat.length,classicCapped:repeat.filter(([a])=>a.terminal==='capped').length,
    classicWillWinButDrawIntervenes:cut.filter(([a])=>a.winner).length,
    classicTripleFullState:repeat.filter(([a])=>a.ruleRepeatMax>=3).length,
    trialsDrawn:cut.length,trialsCapped:repeat.filter(([,a])=>a.terminal==='capped').length,
    meanPliesSavedAmongDrawn:cut.length?cut.reduce((n,[a,b])=>n+a.plies-b.plies,0)/cut.length:null},
  expert:models
};
const text=JSON.stringify(result,null,2)+'\n';
if(process.argv[2]) writeFileSync(process.argv[2],text);
console.log(text);
