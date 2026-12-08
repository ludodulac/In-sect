import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {seeded} from './runtime.mjs';

const read = f => new vm.Script(readFileSync(new URL('../js/'+f,import.meta.url),'utf8'),{filename:f});
const code=['01-core.js','04-board.js','rules-engine.js','05-rules.js','06-ai.js','07-powers.js'].map(read);
const adapter=new vm.Script(`
  for (const name of ['showScreen','stopBGM','playBGM','sfxStart','sfxCapture','sfxQueenKill',
    'sfxNid','sfxSPSpiral','sfxGhostResurrect','renderBoard','renderPlayers','updateTurnUI','buildBoard',
    'showInfoText','screenFlash','boardShake','updateToggleUI','saveGame','logMove','logMoveAction',
    'setInfoPhase','toast','setText','showWinOverlay','showDefeatOverlay']) globalThis[name] = () => {};
  resolveColor = () => 'yellow';
  const empty=()=>Object.create(null), inc=(bucket,key,value=1)=>bucket[key]=(bucket[key]||0)+value;
  let m;
  launchCurrentTeam = () => {
    const target=cur();
    const beforeCount=G.order.length;
    skipBlockedTeams();
    if (beforeCount && cur()!==target) m.skippedLaunch++;
  };
  animMove = (piece,r,c) => {
    movePiece(piece,r,c);
    _animating=false;
    return { then: fn => fn() };
  };
  endGame = winner => { G.over=true; G.labWinner=winner; };
  const landing=onSPLand, charge=checkSPCellCapture, trapped=eliminateTrapped;
  function acquire(p) {
    inc(m.powers,p.type);
    m.playersWithGrant[p.color]=true;
    if (p.dead) m.corpseGrants++;
    else m.livingGrants++;
  }
  onSPLand = (r,c) => {
    m.draws++;
    const p=G.board[r][c];
    if(p)acquire(p);else m.emptyDraws++;
    landing(r,c);
  };
  checkSPCellCapture = (p,r,c,...rest) => {
    const got=charge(p,r,c,...rest);
    if(got){m.chargeClaims++;acquire(p);}
    return got;
  };
  eliminateTrapped = (...args) => { m.traps++; return trapped(...args); };
  // Only the strictly audiovisual delay/modal is omitted. Exact draw,
  // onSPLand and closeSPResult logic are reused. The user click is queued
  // until the triggering stack finishes, so an accidental double advance
  // is a detectable engine mismatch rather than absorbed by the harness.
  launchSPAnimation = () => setTimeout(()=>onSPLand(Math.floor(Math.random()*9),Math.floor(Math.random()*9)),0);
  showSPResult = (_piece,_type,resume) => {
    G.spPaused=true; _animating=true;
    setTimeout(()=>{
      if(typeof _pendingSPResult !== 'undefined') {
        _pendingSPResult = { match:G, continuation:resume ?? _resumeAfterSP };
      }
      closeSPResult();
    },0);
  };
  function gridHash() {
    // Includes phases, power expiration, ghost delays and next draw relative
    // to the current turn. Not RNG-equivalent and not a rule to end games.
    const cells=G.board.flat().map(p=>p?[p.id,p.color,p.type,p.dead]:null);
    const sp=Object.entries(G.spPieces).map(([id,x])=>[id,x.type,x.turns,!!x.ghost]);
    const ghosts=(G.ghostQueue||[]).map(g=>[g.piece.id,g.reviveTurn-G.turn]);
    return JSON.stringify([G.order,G.idx,G.labActive,G.labExtra,G.phase,
      G.lastActor,G.spNextTrigger-G.turn,Object.keys(G.spCells).sort(),sp,ghosts,cells]);
  }
  function newGame(config) {
    m={draws:0,emptyDraws:0,livingGrants:0,corpseGrants:0,chargeClaims:0,traps:0,skippedLaunch:0,
       attacks:empty(),taken:empty(),actions:empty(),opportunities:empty(),activatedActions:empty(),movesBySpecies:empty(),powerOnlyActions:empty(),powers:empty(), blockedBy:empty(),
       decisions:empty(),captures:0,extras:0,firstCapture:null,spDoubleAdvance:0,playersWithGrant:empty()};
    _mode=config.players===2?1:3; _optSP=true; _aiPersonalities={};
    startGame();
    G.human=null;
    for(const pl of Object.values(G.players))pl.human=false;
    assignPersonalities(G.order);
    G.idx=config.seat;
    return {order:[...G.order]};
  }
  function tick(policy, queues) {
    const color=cur(), pl=G.players[color];
    if (!pl) throw new Error('actor absent');
    const before=G.turn, caps=_gameCaps, grants=m.chargeClaims, previousNest=G.labActive;
    const legal=getAllMoves(color);
    if (!legal.length) return {color, type:'pass'};
    // Presence of a legal action by that species, not simply presence on board.
    for(const type of new Set(legal.map(a=>a.piece.type)))inc(m.opportunities,type);
    const choice=policy==='basic'?aiLevel1(color):policy==='tactical'?aiLevel2(color):aiLevel3(color);
    if (!choice || !legal.some(a=>a.piece.id===choice.piece.id&&a.type===choice.type&&a.target?.id===choice.target?.id&&
          a.toR===choice.toR&&a.toC===choice.toC&&a.isOrtho===choice.isOrtho)) throw new Error('illegal choice');
    const actorType=choice.piece.type;
    const deaths=G.board.flat().filter(p=>p&&!p.dead).map(p=>[p,p.type]);
    inc(m.decisions,policy);
    inc(m.actions,actorType);
    inc(m.movesBySpecies,actorType+':'+choice.type);
    if(G.spPieces[choice.piece.id]&&!G.spPieces[choice.piece.id].ghost){
      inc(m.activatedActions,actorType);
      const base=getActions(choice.piece);
      const actionKey={move:'moves',kill:'kills',dipl:'diplT',necro:'necroT'}[choice.type];
      if(actionKey && !base[actionKey].some(v=>v.r===choice.toR&&v.c===choice.toC))inc(m.powerOnlyActions,actorType);
    }
    let callback=0;
    execAIMove(choice,color,()=>{ callback++; finishTurn(); });
    const immediateCallback=callback;
    queues();
    const stuck=!G.over && (_animating||G.spPaused);
    if(stuck) { m.animationBlocks=(m.animationBlocks||0)+1; inc(m.blockedBy,actorType+':'+choice.type); }
    if(callback>1 || G.turn-before>1 || immediateCallback===1&&m.chargeClaims>grants) m.spDoubleAdvance++;
    const captures=_gameCaps-caps;
    if(captures&&m.firstCapture===null) m.firstCapture=before+1;
    m.captures+=captures;
    if(captures)inc(m.attacks,actorType,captures);
    for(const [p,type] of deaths) if(p.dead) inc(m.taken,type);
    if(G.labActive===color&&cur()===color&&!G.over) m.extras++;
    if(G.labActive&&G.labActive!==previousNest&&!m.firstNestOwner) m.firstNestOwner=G.labActive;
    if(captures&&!m.firstCaptureActor) m.firstCaptureActor=color;
    return {color,type:choice.type,stuck};
  }
  globalThis.bridge={newGame,tick,gridHash,inspect:()=>G,metrics:()=>m};
`,{filename:'powers-lab-adapter'});

export function simulator({clockStep=48}={}) {
  const math=Object.create(Math);
  let frame=0, queue=[];
  class VirtualClock extends Date {static now(){return ++frame*clockStep;}}
  const scope=vm.createContext({
    Math:math, Date:VirtualClock, document:{getElementById:()=>null},window:{},
    localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}},
    setTimeout:fn=>{queue.push(fn);return queue.length;},clearTimeout:()=>{},
  });
  for (const s of code)s.runInContext(scope);
  adapter.runInContext(scope);
  const bridge=scope.bridge;
  return (seed,{players,seat=0,policies,limit=96})=>{
    if(![2,4].includes(players)||seat<0||seat>=players||!Number.isInteger(seat)||policies.length!==players||
       policies.some(p=>!['basic','tactical','expert'].includes(p)))throw new Error('invalid scenario');
    math.random=seeded(seed);frame=0;queue=[];
    const {order}=bridge.newGame({players,seat});
    queue=[]; // boot timers must never start a second turn in this driver
    const role=Object.fromEntries(order.map((color,i)=>[color,policies[i]]));
    const steps=new Map();
    const s=bridge.inspect();
    let terminal='cap',plies=0,repeat=1;
    let firstSame=[];
    const flush=()=>{let n=0;while(queue.length){if(++n>20)throw new Error('timers did not drain');queue.shift()();}};
    while(plies<limit&&!s.over){
      const key=bridge.gridHash();
      const count=(steps.get(key)||0)+1;steps.set(key,count);repeat=Math.max(count,repeat);
      const color=s.order[s.idx];
      const ev=bridge.tick(role[color],flush);
      if(ev.type==='pass'){terminal='blocked';break;}
      if(ev.stuck){plies++;terminal='animation-blocked';break;}
      if(plies<4)firstSame.push(color);
      plies++;
    }
    if(s.over)terminal=s.labWinner?'winner':'no-survivor';
    return JSON.parse(JSON.stringify({players,seat,policies,winner:s.labWinner||null,starter:order[seat],
      order,terminal,plies,repeat,firstSame,metrics:bridge.metrics()}));
  };
}
