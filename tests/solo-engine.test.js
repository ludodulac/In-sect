const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const pure=require('../js/rules-engine.js');
function runtime(){
  const m=new Map();
  const window={INSECT_SOLO_PREVIEW:true};
  const context=vm.createContext({window,document:{getElementById(){return null;}},
    localStorage:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)},
    setTimeout(){return 1},clearTimeout(){},console});
  for(const name of ['01-core','rules-engine','05-rules','06-ai','07-powers'])
    vm.runInContext(fs.readFileSync('js/'+name+'.js','utf8'),context);
  const run=s=>vm.runInContext(s,context);
  run(`
    function setup(){
      const queen={id:0,type:'chef',r:1,c:1,color:'yellow',dead:false};
      const fly={id:1,type:'reporter',r:2,c:1,color:'yellow',dead:false};
      const enemy={id:2,type:'chef',r:7,c:7,color:'red',dead:false};
      const corpse={id:3,type:'militant',r:2,c:2,color:'green',dead:true};
      const spare={id:4,type:'militant',r:4,c:2,color:'red',dead:false};
      G={order:['yellow','red'],idx:0,turn:5,board:Array.from({length:9},()=>Array(9).fill(null)),
         players:{yellow:{human:true,alive:true,pieces:[queen,fly]},red:{human:false,alive:true,pieces:[enemy,spare]},
             green:{human:false,alive:false,pieces:[corpse]}},phase:'select',over:false,human:'yellow',
         spPieces:{3:{type:'queen-move',turns:Infinity}}, ghostQueue:[{piece:corpse,reviveTurn:12}],
         labActive:null,labExtra:-1,spCells:{},queenMovHistory:{}};
      for(const player of Object.values(G.players))for(const p of player.pieces) G.board[p.r][p.c]=p;
      _uid=5;_gameTurns=5;
    }
    setup();
  `);
  return {run,m,window};
}

test('pure base moves skip empty Nid but stop at a corpse and do not mutate',()=>{
  const board=Array.from({length:9},()=>Array(9).fill(null));
  const ant={type:'militant',r:4,c:3,color:'red',dead:false};
  board[4][3]=ant;
  const before=JSON.stringify(board);
  let rows=pure.getActions(board,ant);
  assert(!rows.moves.some(p=>p.r===4&&p.c===4));
  assert(rows.moves.some(p=>p.r===4&&p.c===5));
  assert.equal(JSON.stringify(board),before);
  board[4][4]={dead:true,color:'yellow'};
  rows=pure.getActions(board,ant);
  assert(!rows.moves.some(p=>p.r===4&&p.c===5));
});

test('solo snapshot restores trapped-area blockers and canonical ghost references',()=>{
  const h=runtime();
  assert.equal(h.run('saveGame(true)'),true);
  assert(!JSON.parse(JSON.parse(h.m.get('insect_save')).G).board);
  h.run('G={};');
  assert.equal(h.run('loadSave()'),true);
  assert.equal(h.run('G.board[2][2]===G.players.green.pieces[0]&&G.board[2][2]===G.ghostQueue[0].piece'),true);
  assert.equal(h.run('G.spPieces[3].turns'),Infinity);
});

test('turn checkpoint follows counters, actor change and skips, not the original actor',()=>{
  const h=runtime();
  h.run(`
    checkStalemates=()=>{}; checkWin=()=>false;
    checkGhostResurrections=()=>{}; checkPactEnd=()=>{}; checkSPTrigger=()=>false;
    function renderBoard(){} function renderPlayers(){} function updateTurnUI(){}
    G.pendCorpse={piece:G.players.green.pieces[0]}; finishTurn();
  `);
  const snap=JSON.parse(h.m.get('insect_save'));
  assert.equal(JSON.parse(snap.G).idx,1);
  assert.equal(snap.turns,6);
  assert.equal(JSON.parse(snap.G).pendCorpse,null);
  assert.equal(h.run('loadSave()&&cur()==="red"'),true);
});

test('half-completed moves preserve the last checkpoint and corrupt old bytes are not erased',()=>{
  const h=runtime();
  h.run('saveGame(true)');
  const prior=h.m.get('insect_save');
  h.run('G.phase="place-corpse"; saveGame(); saveGame(true)');
  assert.equal(h.m.get('insect_save'),prior);
  h.m.set('insect_save','{bad');
  assert.equal(h.run('loadSave()'),false);
  assert.equal(h.m.get('insect_save'),'{bad');
});
test('existing stable legacy save is preserved before migration',()=>{
  const h=runtime();
  h.run('saveGame(true)');
  const snap=JSON.parse(h.m.get('insect_save')); delete snap.version;
  const legacy=JSON.stringify(snap); h.m.set('insect_save',legacy);
  assert.equal(h.run('loadSave() && saveGame(true)'),true);
  assert.equal(h.m.get('insect_save_legacy_backup'),legacy);
});
test('expert clones keep blockers including eliminated owners and do not leak branches',()=>{
  const h=runtime();
  assert.equal(h.run(`(()=>{const a=cloneState(),b=cloneState(a);
      b.board[2][2].dead=false;
      return a.board[2][2].dead && b.board[2][2]===b.players.green.pieces[0] && G.board[2][2].dead;
    })()`),true);
});
test('expert simulates the chosen fly swarm without erasing its corpses or touching live state',()=>{
  const h=runtime();
  h.run('function isInvincible(){return false;}');
  assert.equal(h.run(`(()=>{const a=cloneState();
      applyMoveToState(a,{type:'reporter-kill',piece:G.board[2][1],target:G.board[4][2],toR:3,toC:2,isOrtho:true});
      return a.board[4][2].dead && !G.board[4][2].dead && a.board[3][2].id===1;
    })()`),true);
});

test('expert treats a fly reply as lethal even without a direct-line capture',()=>{
  const h=runtime();
  h.run(`
    function isInvincible(){return false;}
    const vulnerable=G.players.yellow.pieces[0], attacker=G.players.red.pieces[1];
    attacker.type='reporter'; G.board[attacker.r][attacker.c]=null;
    attacker.r=0;attacker.c=5;G.board[0][5]=attacker;
    _aiDeadline=Infinity;
  `);
  assert.equal(h.run('isQueenThreatened("yellow")'),false);
  assert.equal(h.run(`minimaxScore({piece:G.players.yellow.pieces[1],type:'move',toR:3,toC:1},'yellow')`),-1000000);
});

test('expert simulation applies the same default fly swarm as live AI',()=>{
  const h=runtime();
  h.run('function isInvincible(){return false;}');
  assert.equal(h.run(`(()=>{const a=cloneState();
      applyMoveToState(a,{type:'move',piece:G.board[2][1],toR:3,toC:2});
      return a.board[4][2].dead && !G.board[4][2].dead;
    })()`),true);
});

test('expert recognizes a sole Nid extra reply in duel, not the existing second move or a third colony',()=>{
  const h=runtime();
  assert.equal(h.run(`(()=>{const state=cloneState(), q=state.players.yellow.pieces[0];
    state.board[q.r][q.c]=null; q.r=4;q.c=4;state.board[4][4]=q;
    if(!hasNidFollowUp(state,'yellow')) return false;
    G.labActive='yellow'; G.labExtra=1;
    if(hasNidFollowUp(state,'yellow')) return false;
    G.labExtra=-1;
    if(!hasNidFollowUp(state,'yellow')) return false;
    G.order.push('green');
    return !hasNidFollowUp(state,'yellow');
  })()`),true);
});

test('expert never compares quick fallback scores with examined position scores',()=>{
  const h=runtime();
  assert.equal(h.run(`(()=>{
    const p=G.players.yellow.pieces[0], a={piece:p,type:'move',toR:1,toC:3}, b={piece:p,type:'move',toR:1,toC:4};
    const now=Date.now;
    try {
      let ticks=0;
      Date.now=()=>[0,1,1200][Math.min(ticks++,2)];
      getAllMoves=()=>[a,b];
      scoreAIMove=m=>m===a?200:10;
      minimaxScore=()=>-500;
      return aiLevel3('yellow')===a;
    } finally { Date.now=now; }
  })()`),true);
});

test('expert restores the live board even when generating a simulated reply throws',()=>{
  const h=runtime();
  assert.equal(h.run(`(()=>{
    const board=G.board, players=G.players;
    getAllMoves=()=>{throw new Error('test');};
    try { getMovesFromState(cloneState(),'red'); } catch (e) {
      return e.message==='test' && G.board===board && G.players===players;
    }
    return false;
  })()`),true);
});
