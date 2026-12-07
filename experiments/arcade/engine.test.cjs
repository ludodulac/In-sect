const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('./engine.js');
test('fusion gives a one-touch reward on the obvious column', () => {
  const s = E.start('fusion',12), n = E.step(s,1);
  assert.equal(s.board[21],1);
  assert.equal(n.board[21],2);
  assert.equal(n.score,3);
  assert.equal(n.current,s.next);
  assert.equal(n.turn,1);
  assert.deepEqual(E.step(E.start('fusion',12),1),n);
});
test('fusion clears paired pieces and settles a second chain', () => {
  const s=E.start('fusion');
  s.board[22]=2;
  const n=E.step(s,1);
  assert.equal(n.score,7);
  assert.equal(n.board.filter(Boolean).length,1);
  assert.ok(n.board.includes(3));
});
test('fusion rejects a filled column and ends when all columns fill', () => {
  const s=E.start('fusion');
  s.board=s.board.map((_,i)=>i===0?0:3+(i%2));
  assert.equal(E.step(s,1),s);
  const n=E.step(s,0);
  assert.equal(n.over,true);
  assert.deepEqual(E.legal(n),[]);
});
test('beetle sweeps a line and rewards a combo, but invalid moves do not spawn', () => {
  const s=E.start('beetle',21);
  assert.equal(E.step(s,16),s);
  const n=E.step(s,7);
  assert.equal(n.board[7],9);
  assert.equal(n.board.filter(v=>v===9).length,1);
  assert.deepEqual(n.trail,[17,12,7]);
  assert.deepEqual(n.hit,[17,12]);
  assert.equal(n.score,4);
  assert.equal(n.board.filter(v=>v===-1).length,7);
});
test('beetle ramps arrivals and ends on overflow, not merely a full board', () => {
  const s=E.start('beetle');
  const arrivals = [0,5,6,16,30,31].map(turn=>E.level({...s,turn}));
  assert.deepEqual(arrivals,[1,1,2,3,4,4]);
  s.board=s.board.map((_,i)=>i===22?9:-1);
  assert.equal(E.step(s,21).over,false);
  s.turn=30;
  const n=E.step(s,21);
  assert.equal(n.over,true);
  assert.equal(E.step(n,22),n);
});
test('nest frees the four ants and one captured insect', () => {
  const s=E.start('nest',23);
  assert.equal(E.step(s,12),s);
  const n=E.step(s,17);
  assert.equal(n.score,1);
  assert.equal(n.board.filter(v=>v===1).length,0);
  assert.equal(n.board.filter(v=>v===9).length,1);
  const target = n.board.indexOf(9);
  const safe = E.legal(n).find(i=>!E.adjacent(target).includes(i));
  const later = E.step(n,safe);
  for (const [i,v] of later.board.entries()) if (v===9) {
    assert.ok(E.adjacent(i).every(j=>later.board[j]!==9));
  }
});
test('nest corners use the existing boundaries without diagonal capture', () => {
  const s=E.start('nest');
  s.board.fill(0); s.board[0]=9; s.board[1]=1;
  assert.equal(E.step(s,6).score,0);
  assert.equal(E.step(s,5).score,1);
});
test('all rules preserve deterministic valid board states across many games', () => {
  for (const kind of E.kinds) for (let seed=1;seed<=24;seed++){
    let s=E.start(kind,seed);
    for(let i=0;i<200 && !s.over;i++){
      const legal=E.legal(s), move=legal[(s.seed+i)%legal.length], old=s;
      s=E.step(s,move);
      assert.notEqual(s,old);
      assert.ok(s.score>=old.score);
      assert.equal(s.turn,old.turn+1);
      assert.ok(s.board.every(n=>Number.isInteger(n) && n>=-1&&n<=9));
      assert.equal(s.board.length,25);
    }
  }
});
