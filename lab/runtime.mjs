import vm from 'node:vm';
import { readFileSync, existsSync } from 'node:fs';

const files = ['01-core.js','04-board.js','rules-engine.js','05-rules.js','06-ai.js','07-powers.js'];
const code = files.map(file => {
  const path = new URL('../js/'+file, import.meta.url);
  return file === 'rules-engine.js' && !existsSync(path) ? null : new vm.Script(readFileSync(path,'utf8'), {filename:file});
}).filter(Boolean);
const noop = () => {};
export const VARIANTS = ['classic','no-nest-extra','no-corpses'];
export const POLICIES = ['random','basic','tactical','hunter','guardian'];
export function seeded(seed) {
  let n=seed>>>0;
  return () => {
    n=(n+0x6d2b79f5)>>>0;
    let x=Math.imul(n^(n>>>15),1|n);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
}

const adapter = new vm.Script(`
  for (const name of ['showScreen','stopBGM','playBGM','sfxStart','sfxCapture','sfxQueenKill',
    'sfxNid','renderBoard','renderPlayers','updateTurnUI','buildBoard','showInfoText','screenFlash',
    'boardShake','updateToggleUI','saveGame','logMove','logMoveAction']) globalThis[name] = () => {};
  resolveColor = () => 'yellow';
  launchCurrentTeam = () => skipBlockedTeams();
  animMove = (piece,r,c) => {
    movePiece(piece,r,c);
    _animating=false;
    return { then: fn => fn() };
  };
  endGame = winner => { G.over=true; G.labWinner=winner; };
  _optSP=false; _mode=1;
  startGame();
  G.human=null;
  for (const pl of Object.values(G.players)) pl.human=false;
  G.idx=globalThis.starter==='red'?1:0;

  const originalCheck = checkStalemates;
  const originalTrapped = eliminateTrapped;
  eliminateTrapped = (...args) => { G.labTraps=(G.labTraps||0)+1; return originalTrapped(...args); };
  checkStalemates = () => {
    if (variant==='no-corpses') {
      for (const p of G.board.flat()) if (p?.dead) removeFromBoard(p);
    }
    originalCheck();
  };
  const runtime = {
    inspect: () => G,
    action: color => getAllMoves(color),
    tick(policy, select) {
      const color=cur();
      const legal=getAllMoves(color);
      if (!legal.length) return {color, type:'pass', options:0};
      let choice;
      if (select) choice=legal.find(select);
      else if (policy==='random') choice=legal[Math.floor(Math.random()*legal.length)];
      else if(policy==='basic') choice=aiLevel1(color);
      else if(policy==='tactical') choice=aiLevel2(color);
      else {
        const queenKill=legal.find(m => (m.type==='kill'||m.type==='reporter-kill') && m.target?.type==='chef');
        const ownQueen=G.players[color].pieces.find(p=>p.type==='chef'&&!p.dead);
        const threatened=isQueenThreatened(color);
        const distance=(a,b)=>Math.max(Math.abs(a.r-b.r),Math.abs(a.c-b.c));
        if (queenKill) choice=queenKill;
        else {
          const values=legal.map(m=>{
            const t=m.target;
            const loc={r:m.toR,c:m.toC};
            const ownDist=ownQueen?distance(loc,ownQueen):0;
            const openSpace=4-distance(loc,LAB);
            let weight=scoreAIMoveDefensive(m,color,threatened);
            if (t && (m.type==='kill'||m.type==='reporter-kill')) weight+=policy==='hunter'?100:30;
            if (policy==='hunter') weight+=openSpace*10;
            if (policy==='guardian') {
              weight+=m.piece.type==='chef'?-25:Math.max(0,5-ownDist)*9;
              if (m.piece.type==='chef' && threatened && countThreatsTo(m.toR,m.toC,color)===0) weight+=200;
            }
            return weight+Math.random()*1e-4;
          });
          choice=legal[values.indexOf(Math.max(...values))];
        }
      }
      if (!choice || !legal.some(m=>m.piece.id===choice.piece.id && m.type===choice.type &&
          m.target?.id===choice.target?.id && m.toR===choice.toR && m.toC===choice.toC && m.isOrtho===choice.isOrtho))
        throw new Error('policy selected illegal action');
      const captures=_gameCaps;
      let done=false;
      execAIMove(choice,color,()=>{ finishTurn(); done=true; });
      if (!done) throw new Error('turn did not settle');
      return {color,type:choice.type, options:legal.length, captures:_gameCaps-captures,
          nest:G.labActive!==null, extra:!G.over&&cur()===color};
    }
  };
  globalThis.runtime = runtime;
`,{filename:'lab-adapter'});

export function runtime(seed, { variant='classic', starter='yellow' }={}) {
  if (!VARIANTS.includes(variant) || !['yellow','red'].includes(starter)) throw new Error('invalid experiment');
  const math=Object.create(Math);
  math.random=seeded(seed);
  let actionRunning=false;
  const scope=vm.createContext({
    Math: math, variant, starter, document:{getElementById:()=>null}, window:{},
    localStorage:{ getItem:()=>null, setItem:noop, removeItem:noop },
    setTimeout: fn=>{ if (actionRunning) fn(); return 0; },
    clearTimeout:noop, console,
  });
  for (const script of code) script.runInContext(scope);
  if (variant==='no-nest-extra') {
    // Change the solo doubling predicate only. Center, capture, and legal
    // movement are still the browser's own rules.
    const src=readFileSync(new URL('../js/05-rules.js',import.meta.url),'utf8');
    const before='if(G.labActive===justPlayed&&G.labExtra===-1)';
    if (src.split(before).length!==2) throw new Error('nest predicate changed, review variant');
    const start=src.indexOf('function finishTurn(');
    const stop=src.indexOf('let _toastTimer',start);
    new vm.Script(src.slice(start,stop).replace(before,'if(false)')).runInContext(scope);
  }
  adapter.runInContext(scope);
  return { ...scope.runtime, tick(policy, select) {
    if (!POLICIES.includes(policy)) throw new Error('unknown policy');
    actionRunning=true;
    try { return scope.runtime.tick(policy, select); } finally { actionRunning=false; }
  } };
}

export function game(seed,{variant='classic',starter='yellow',yellow='basic',red='basic',limit=140}={}) {
  const env=runtime(seed,{variant,starter});
  const totals={}; let plies=0, captures=0, extras=0, terminal='capped', firstCapture=null, repeatMax=1;
  const positions=new Map();
  for (; plies<limit; plies++) {
    const s=env.inspect();
    const color=s.order[s.idx];
    const layout=s.board.flat().map(p=>p?(`${p.color[0]}/${p.type}/${+p.dead}`):'-').join(';');
    const key=`${color}|${s.labActive}|${s.labExtra}|${layout}`;
    const count=(positions.get(key)||0)+1;
    positions.set(key,count);
    repeatMax=Math.max(repeatMax,count);
    const ev=env.tick(color==='yellow'?yellow:red);
    if(ev.type==='pass') { terminal='blocked'; break; }
    totals[ev.type]=(totals[ev.type]||0)+1;
    captures+=ev.captures;
    if(ev.captures && firstCapture===null) firstCapture=plies+1;
    extras+=Number(ev.extra);
    if(s.over) { plies++; terminal=s.labWinner?'winner':'no-survivor'; break; }
  }
  const s=env.inspect();
  return {variant,starter,winner:s.labWinner||null,terminal,plies,captures,extras,firstCapture,repeatMax,totals,traps:s.labTraps||0};
}
