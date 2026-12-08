import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {writeFileSync} from 'node:fs';
import {simulator} from './powers-runtime.mjs';

export function scenarios(sample=1) {
  const layouts=[];
  function add(name,players,count,mix) {
    for(let i=0;i<Math.max(players,Math.floor(count*sample));i++){
      const policies=mix(i,players);
      layouts.push({name,seed:(Math.imul(i+1,0x9E3779B1)>>>0),players,seat:i%players,policies});
    }
  }
  for(const n of [2,4]) {
    for(const level of ['basic','tactical'])add(`${n}-${level}-homogene`,n,512,()=>Array(n).fill(level));
    add(`${n}-tactical-vs-basic`,n,256,(i,n)=>Array.from({length:n},(_,j)=>j===(Math.floor(i/n)%n)?'tactical':'basic'));
    add(`${n}-expert-vs-tactical`,n,64,(i,n)=>Array.from({length:n},(_,j)=>j===(Math.floor(i/n)%n)?'expert':'tactical'));
  }
  return layouts;
}

function addRow(bucket,key,value=1){bucket[key]=(bucket[key]||0)+value;}
function percentiles(values,f) {
  const ranked=values.filter(v=>v!==null).sort((a,b)=>a-b);
  return ranked.length?ranked[Math.floor((ranked.length-1)*f)]:null;
}
export function summarize(rows) {
  const batches=Object.groupBy(rows,r=>r.name);
  return Object.fromEntries(Object.entries(batches).map(([name,games])=>{
    const finals={},winnerBySeat={},starterCounts={},winsByStarter={},winsByPolicy={},seatPolicyCounts={},flags={};
    const species={}, movesBySpecies={}, blockedBy={}; let starterWin=0, caps=0, boosts=0, firstNestGames=0,firstNestWins=0, firstCaptureGames=0,firstCaptureWins=0;
    for(const row of games){
      addRow(finals,row.terminal);
      addRow(starterCounts,row.starter);
      if(row.winner){
        const seat=row.order.indexOf(row.winner);
        addRow(winnerBySeat,row.winner);
        addRow(winsByStarter,row.starter+'>'+row.winner);
        addRow(winsByPolicy,row.policies[seat]);
        starterWin+=Number(row.winner===row.starter);
      }
      for(const p of row.policies)addRow(seatPolicyCounts,p);
      caps+=row.metrics.captures;boosts+=row.metrics.extras;
      if(row.metrics.firstNestOwner){firstNestGames++;firstNestWins+=Number(row.winner===row.metrics.firstNestOwner);}
      if(row.metrics.firstCaptureActor){firstCaptureGames++;firstCaptureWins+=Number(row.winner===row.metrics.firstCaptureActor);}
      for(const field of Object.keys(row.metrics.movesBySpecies))addRow(movesBySpecies,field,row.metrics.movesBySpecies[field]);
      for(const field of Object.keys(row.metrics.blockedBy))addRow(blockedBy,field,row.metrics.blockedBy[field]);
      for(const key of ['draws','emptyDraws','livingGrants','corpseGrants','chargeClaims','traps','skippedLaunch','spDoubleAdvance','animationBlocks']){
        if(row.metrics[key]){addRow(flags,key,row.metrics[key]);addRow(flags,key+'Games');}
      }
      if(row.repeat>1)addRow(flags,'repeatStateGames');
      if(row.repeat>=3)addRow(flags,'repeat3StateGames');
      for(const category of ['opportunities','actions','attacks','taken','powers','activatedActions','powerOnlyActions']){
        for(const [type,count] of Object.entries(row.metrics[category])){
          (species[type]||={});
          addRow(species[type],category,count);
        }
      }
    }
    const gt0=(flags.drawsGames||0);
    return [name,{games:games.length,finals,starterCounts,winnerBySeat,winsByStarter,starterWin,winsByPolicy,
      seatPolicyCounts, medianPlies:percentiles(games.map(r=>r.plies),.5),p90Plies:percentiles(games.map(r=>r.plies),.9),
      medianFirstCapture:percentiles(games.map(r=>r.metrics.firstCapture),.5),
      gamesWithoutCapture:games.filter(r=>r.metrics.firstCapture===null).length,
      caps,boosts,flags,species,movesBySpecies,blockedBy,firstNestGames,firstNestWins,firstCaptureGames,firstCaptureWins,
      drawsPerGameWithDraw:gt0?flags.draws/gt0:0}];
  }));
}

const limit=96,clockStep=48;
if(!isMainThread) {
  const run=simulator({clockStep});
  let i=0;
  for(const scenario of workerData){
    const row=run(scenario.seed,{...scenario,limit});
    parentPort.postMessage({name:scenario.name,seed:scenario.seed,...row});
    i++;
  }
}else if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
  const filename=process.argv[2]||'/tmp/powers-results.json';
  const scale=Number(process.argv[3]||1), count=Number(process.argv[4]||4);
  const input=scenarios(scale);
  const rows=[];
  const workers=Array.from({length:count},(_,i)=>new Worker(new URL(import.meta.url),{workerData:input.filter((_,j)=>j%count===i)}));
  await Promise.all(workers.map(w=>new Promise((resolve,reject)=>{
    w.on('message',r=>{rows.push(r);if(rows.length%256===0)console.error(`${rows.length}/${input.length}`);});
    w.on('error',reject);w.on('exit',code=>code===0?resolve():reject(new Error('worker exit '+code)));
  })));
  rows.sort((a,b)=>a.name.localeCompare(b.name)||a.seed-b.seed);
  const totals=summarize(rows);
  const out={base:'6b1df9ca838bcd546550868404c4e26df0f7a63d',limit,virtualExpertClockStepMs:clockStep,
    engine:process.argv[5]||'named-browser-source',
    scope:'all-AI, production-browser rules; exercised these paths with default powers + deterministic seed; visual/audio timers removed and modal accepted; no network or new mode',
    count:rows.length,groups:totals};
  writeFileSync(filename,JSON.stringify(out,null,2)+'\n');
  console.log(JSON.stringify({games:rows.length,groups:Object.fromEntries(Object.entries(totals).map(([k,r])=>[k,{games:r.games,wins:r.winsByPolicy,finals:r.finals,flags:r.flags}]))},null,2));
}
