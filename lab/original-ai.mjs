import { game } from './runtime.mjs';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const base = 'c5ee2ac851b230300f9f8c2a66a89b4df1ac8a0a';
const before = process.argv[2] ? readFileSync(process.argv[2], 'utf8') :
  execFileSync('git',['show',base+':js/06-ai.js'],{encoding:'utf8'});
const probes = [];
for (let seed=1;seed<=6;seed++) {
  for (const starter of ['yellow','red']) {
    for (const expert of ['yellow','red']) {
      const options = {starter, yellow:expert==='yellow'?'expert':'tactical',
        red:expert==='red'?'expert':'tactical',limit:96,expertClockStep:16};
      const summarize = r=>({outcome:r.winner ? (r.winner===expert?'expert':'tactical') : r.terminal,
        plies:r.plies, extras:r.extras, captures:r.captures});
      probes.push({seed:seed*0x10385, starter, expert,
        before:summarize(game(seed*0x10385,{...options,aiSource:before})),
        after:summarize(game(seed*0x10385,options))});
    }
  }
}
const totals = {};
for (const tag of ['before','after']) {
  const values=probes.map(p=>p[tag]);
  totals[tag]={outcomes:Object.fromEntries(['expert','tactical','capped','blocked','no-survivor'].map(k=>[k,values.filter(p=>p.outcome===k).length])),
    plies:values.reduce((sum,p)=>sum+p.plies,0),captures:values.reduce((sum,p)=>sum+p.captures,0),
    extraTurns:values.reduce((sum,p)=>sum+p.extras,0)};
}
console.log(JSON.stringify({base, scope:'original rules, browser runtime, 2 colonies, SP off, 96-ply cap; virtual clock step 16ms, not a mobile benchmark',
  totals, probes},null,2));
