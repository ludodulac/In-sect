const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');

function runtime() {
  const values = new Map(), queue = [], nodes = new Map(), screens = [];
  const ctx=vm.createContext({
    localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},
    setTimeout:f=>queue.push(f),clearTimeout:()=>{},
    document:{getElementById(id) { return nodes.get(id)??null; }},
    stopBGM(){},sfxDefeat(){},sfxVictory(){},
    setText(){},showScreen:id=>screens.push(id),
  });
  const run=s=>vm.runInContext(s,ctx);
  for(const name of ['01-core','rules-engine','05-rules']) run(fs.readFileSync('js/'+name+'.js','utf8'));
  for(const id of ['s-game','etitle','ecrown','ewinner']) nodes.set(id,{style:{},classList:{contains:()=>false}});
  run(`
    function setup(){
      const q=(id,color,r,c)=>({id,color,type:'chef',r,c,dead:false});
      const yellow=q(0,'yellow',0,0), red=q(1,'red',8,8);
      G={board:Array.from({length:9},()=>Array(9).fill(null)),order:['yellow','red'],idx:1,human:'yellow',
        over:false,phase:'select',players:{yellow:{human:true,alive:true,pieces:[yellow]},red:{human:false,alive:true,pieces:[red]}}};
      G.board[0][0]=yellow;G.board[8][8]=red;
      _uid=2;
      saveGame(true);
    }
    function logMove(){}
    setup();
  `);
  return {run,values,queue,nodes,screens};
}

for (const [label,action] of [
  ['capture','elimPlayer("yellow","red")'],
  ['encirclement','eliminateTrapped("yellow","red")'],
  ['terminal resolution','endGame("red")'],
]) {
  test(label+' commits one defeat and deletes the snapshot before presenting the result',()=>{
    const r=runtime();
    assert.ok(r.values.has('insect_save'));
    r.run(action+'; endGame("red");');
    assert.equal(r.run('G.over'),true);
    assert.equal(r.values.has('insect_save'),false);
    assert.equal(r.values.get('insect_losses_1ia_1'),'1');
    assert.equal(r.queue.length,1);
    r.queue.shift()();
    assert.deepEqual(r.screens,['end']);
    assert.equal(r.values.get('insect_losses_1ia_1'),'1');
  });
}

test('a victorious result cannot overwrite the next match or its checkpoint after animation delay',()=>{
  const r=runtime();
  r.run('endGame("yellow"); setup();');
  assert.equal(r.values.get('insect_wins_1ia_1'),'1');
  assert.ok(r.values.has('insect_save'));
  r.queue.shift()();
  assert.ok(r.values.has('insect_save'));
  assert.deepEqual(r.screens,[]);
});

test('the result animation does not reopen a game the player already left',()=>{
  const r=runtime();
  r.run('endGame("red");');
  r.nodes.get('s-game').classList.contains=className=>className==='hidden';
  r.queue.shift()();
  assert.deepEqual(r.screens,[]);
  assert.equal(r.values.get('insect_losses_1ia_1'),'1');
});
