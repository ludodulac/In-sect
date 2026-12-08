const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');

function runtime() {
  const elements = new Map();
  const classes = () => ({add(){},remove(){}});
  const context = vm.createContext({
    localStorage:{getItem(){return null;}},
    document:{
      getElementById:id=>elements.get(id)??null,
      createElement:()=>({classList:classes()}),
      body:{appendChild:node=>elements.set(node.id,node)},
    },
    setTimeout(){},
  });
  const run = script => vm.runInContext(script,context);
  for(const name of ['01-core','rules-engine','04-board','05-rules','06-ai','07-powers']) {
    run(fs.readFileSync('js/'+name+'.js','utf8'));
  }
  run(`
    let fighter, victim, finishes, captures;
    function setup(type='necromobile',dead=false){
      finishes=0; captures=0; _animating=false;
      fighter={id:1,type,color:'yellow',r:2,c:2,dead:false};
      victim={id:2,type:'diplomate',color:'red',r:2,c:3,dead};
      G={board:Array.from({length:9},()=>Array(9).fill(null)),over:false,order:['yellow','red'],idx:0,
        phase:'select',spCells:{'2,3':true},spPieces:{},human:'yellow',
        players:{yellow:{pieces:[fighter]},red:{pieces:[victim]}}};
      G.board[2][2]=fighter;G.board[2][3]=victim;
    }
    animMove=(piece,r,c)=>{
      movePiece(piece,r,c);_animating=false;
      return Promise.resolve();
    };
    executeKill=()=>{captures++;return false;};
    finishTurn=()=>{finishes++;};
    handleNid=()=>{};
    updateTurnUI=()=>{};
    getActionsWithSP=()=>({});
    pickFreeCell=()=>({r:4,c:4});
    function renderBoard(){}
    function logMove(){}
    function showInfoText(){}
  `);
  return run;
}

test('an aura acquired by an ordinary move completes the turn once and is not a spiral resume', async()=>{
  const run=runtime();
  run("setup(); G.board[2][3]=null; finishTurn=()=>{if(!G.spResuming)finishes++;}; doMove(fighter,2,3);");
  await Promise.resolve();
  assert.equal(run('G.spPaused && finishes===0'),true);
  run('closeSPResult(); closeSPResult();');
  assert.equal(run('!G.spPaused && !_animating && finishes===1'),true);
});

test('a scheduled spiral is an already-counted turn',()=>{
  const run=runtime();
  run("setup(); finishTurn=()=>{if(G.spResuming)finishes++;}; showSPResult(fighter,'free-move-corpse'); closeSPResult(); closeSPResult();");
  assert.equal(run('finishes===1 && !G.spResuming'),true);
});

test('AI capture on an aura is neither applied early nor completed twice',async()=>{
  const run=runtime();
  run("setup('chef'); execAIMove({piece:fighter,type:'kill',target:victim,toR:2,toC:3},'yellow',()=>finishes++);");
  await Promise.resolve();
  assert.equal(run('G.spPaused && captures===0 && finishes===0'),true);
  run('closeSPResult(); closeSPResult();');
  assert.equal(run('G.spPieces[fighter.id].turns===4 && captures===1 && finishes===1'),true);
});

for (const [label,setup,action] of [
  ['diplomat',"setup('diplomate')","doDipl(fighter,victim,2,3)"],
  ['necromobile',"setup('necromobile',true)","doNecro(fighter,victim,2,3)"],
]) {
  const phase=label==='diplomat'?'place-dipl':'place-necro';
  test(label+' retains its displaced piece while waiting for aura confirmation',async()=>{
    const run=runtime();
    run(setup+';'+action);
    await Promise.resolve();
    assert.equal(run('G.spPaused && !G.pendDisp && finishes===0'),true);
    run('closeSPResult();');
    assert.equal(run(`G.phase==='${phase}' && G.pendDisp===victim && finishes===0`),true);
  });
}

test('AI resurrection does not leave the animation lock active',()=>{
  const run=runtime();
  run("setup('diplomate',true); getActionsWithSP=()=>({resurrectMode:true}); execAIMove({piece:fighter,type:'necro',target:victim,toR:2,toC:3},'yellow',()=>finishes++);");
  assert.equal(run('!_animating && !victim.dead && G.players.yellow.pieces.includes(victim) && G.board[4][4]===victim && finishes===1'),true);
});

test('dismissing an old power result cannot advance another match',()=>{
  const run=runtime();
  run("setup(); showSPResult(fighter,'free-move-corpse'); setup(); closeSPResult();");
  assert.equal(run('finishes===0 && !G.spPaused'),true);
});
