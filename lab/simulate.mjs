import { game, VARIANTS } from './runtime.mjs';
import { parseArgs } from 'node:util';
import { writeFileSync } from 'node:fs';

const cli = parseArgs({options:{ seeds:{type:'string',default:'24'}, limit:{type:'string',default:'140'}, out:{type:'string'} }});
const seeds=Number(cli.values.seeds),limit=Number(cli.values.limit);
if(!Number.isInteger(seeds)||seeds<1||seeds>1000||!Number.isInteger(limit)||limit<1||limit>2000)
  throw new Error('seeds must be 1..1000 and limit 1..2000');
const matches=[['basic','basic'],['tactical','basic'],['hunter','guardian']];
const rows=[];
for(const variant of VARIANTS)
  for(const [a,b] of matches)
    for(let i=1;i<=seeds;i++)
      for(const starter of ['yellow','red'])
        for(const swap of (a===b?[false]:[false,true])){
          const yellow=swap?b:a,red=swap?a:b;
          const seed=(0x10385*i)>>>0;
          rows.push({seed,match:`${a}/${b}`,yellow,red,...game(seed,{variant,starter,yellow,red,limit})});
        }
const quant=(l,q)=>l.length?l.slice().sort((x,y)=>x-y)[Math.floor((l.length-1)*q)]:null;
const summarize=rs=>{
  const decided=rs.filter(r=>r.winner);
  const a=rs[0].match.split('/')[0];
  const moveTotals={};
  for(const row of rs) for(const [k,v] of Object.entries(row.totals)) moveTotals[k]=(moveTotals[k]||0)+v;
  return { games:rs.length, decided:decided.length, capped:rs.filter(r=>r.terminal==='capped').length,
    blocked:rs.filter(r=>r.terminal==='blocked').length,
    noSurvivor:rs.filter(r=>r.terminal==='no-survivor').length,
    gamesWithTripledPosition:rs.filter(r=>r.repeatMax>=3).length,
    cappedWithTripledPosition:rs.filter(r=>r.terminal==='capped'&&r.repeatMax>=3).length,
    firstWins:decided.filter(r=>r.winner===r.starter).length,
    yellowWins:decided.filter(r=>r.winner==='yellow').length,
    firstPolicyWins:rs[0].yellow===rs[0].red?null:decided.filter(r=>r[r.winner]===a).length,
    pliesP10:quant(rs.map(r=>r.plies),.1), pliesMedian:quant(rs.map(r=>r.plies),.5), pliesP90:quant(rs.map(r=>r.plies),.9),
    firstCaptureMedian:quant(rs.map(r=>r.firstCapture).filter(n=>n!==null),.5),
    gamesWithNestExtra:rs.filter(r=>r.extras>0).length,
    gamesWithTrap:rs.filter(r=>r.traps>0).length,
    meanCaptures:rs.reduce((s,r)=>s+r.captures,0)/rs.length, moveTotals };
};
const summary={};
for (const variant of VARIANTS) {
  const games=rows.filter(r=>r.variant===variant);
  summary[variant]={ overall:summarize(games), matchups:Object.fromEntries(matches.map(m=>{
    const key=m.join('/');
    return [key,summarize(games.filter(r=>r.match===key))];
  })) };
  delete summary[variant].overall.firstPolicyWins;
}
const output={ seeds, limit, rows:rows.length, scope:'offline 1v1; social/online and powers excluded; alternate starting seats are laboratory controls', summary };
if(cli.values.out) writeFileSync(cli.values.out,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify(output,null,2));
