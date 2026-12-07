const E = require('./engine.js');
const {writeFileSync} = require('node:fs');
const N = 96, cap = 350;
function rng(seed) {
  return n => {seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed / 2**32 * n);};
}
function heuristic(s, n) {
  const b = n.board, gain = n.score - s.score;
  if (s.kind === 'fusion') {
    const heights = Array.from({length:5}, (_, x) => b.filter((v,i)=>v && i%5 === x).length);
    return gain * 1.8 - Math.max(...heights) * 2 - heights.slice(1).reduce((sum,h,i)=>sum + Math.abs(h - heights[i]),0) * .3;
  }
  if (s.kind === 'beetle') {
    const [max, next] = E.legal(n).reduce(([max, next], m) => {
      const k = E.step(n,m).hit.length;
      return [Math.max(max,k), next+k];
    }, [0,0]);
    return n.hit.length * 3 + max * .9 + next * .10;
  }
  return gain * 9 + b.reduce((sum,v,i) => {
    if (v !== 9) return sum;
    const neighbors=E.adjacent(i), ants=neighbors.filter(j=>b[j] === 1).length;
    return sum + (neighbors.some(j=>b[j] === 9) ? -1 : (ants / neighbors.length)**2);
  },0) + b.filter(v=>!v).length * .25;
}
const results = {};
for (const kind of E.kinds) {
  results[kind] = {};
  for (const policy of ['random','heuristic']) {
    const games = [];
    for(let i=0;i<N;i++) {
      const seed = Math.imul(i+1, 2654435761) >>> 0;
      const choose = rng(seed ^ 0x9e3779b9);
      let s=E.start(kind,seed), first=null, pos=0;
      while (!s.over && s.turn<cap) {
        const choices = E.legal(s).map(m => E.step(s,m));
        if (policy === 'heuristic') {
          const values = choices.map(n => n.over ? -1e9 : heuristic(s,n));
          const max = Math.max(...values);
          const shortlist = choices.filter((_, j) => values[j] === max);
          s = shortlist[choose(shortlist.length)];
        } else s = choices[choose(choices.length)];
        if (s.hit.length) {first ??= s.turn; pos++;}
      }
      games.push({turn:s.turn,score:s.score,first,over:s.over,pos});
    }
    const p = (key,quantile) => games.map(x=>x[key]).filter(Number.isFinite).sort((a,b)=>a-b)[Math.ceil(games.filter(x=>Number.isFinite(x[key])).length*quantile)-1] ?? null;
    results[kind][policy] = {p50Turns:p('turn',.5),p90Turns:p('turn',.9),p50Score:p('score',.5),
      p50FirstReward:p('first',.5),noReward:games.filter(x=>x.first===null).length,
      p50RewardingTurns:p('pos',.5),capReached:games.filter(x=>!x.over).length};
  }
}
const json=JSON.stringify({gamesPerPolicy:N,cap,results},null,2)+'\n';
if(process.argv[2]) writeFileSync(process.argv[2],json);
else process.stdout.write(json);
