import { test } from 'node:test';
import assert from 'node:assert/strict';
import { game, runtime, VARIANTS } from '../lab/runtime.mjs';

function position(env, units) {
  const s=env.inspect();
  for (const row of s.board) row.fill(null);
  for (const p of Object.values(s.players)) p.pieces=[];
  for(const [color,type,r,c] of units) {
    const p={id:s.board.flat().filter(Boolean).length,color,type,r,c,dead:false};
    s.players[color].pieces.push(p);
    s.board[r][c]=p;
  }
}
test('replays are deterministic by seed and controls', () => {
  for (const variant of VARIANTS) {
    const options={variant,starter:'red',yellow:'hunter',red:'guardian'};
    assert.deepEqual(game(289,options),game(289,options));
  }
});
test('alternate starter changes turn, not opening layout or legality', () => {
  const a=runtime(1,{starter:'yellow'}), b=runtime(1,{starter:'red'});
  assert.equal(JSON.stringify(a.inspect().board),JSON.stringify(b.inspect().board));
  assert.equal(a.tick('random').color,'yellow');
  assert.equal(b.tick('random').color,'red');
});
test('queen arriving in the sacred nest doubles only in the browser-rule baseline', () => {
  for (const variant of VARIANTS) {
    const env=runtime(1,{variant});
    position(env,[['yellow','chef',4,3],['red','chef',8,8]]);
    assert.equal(env.tick('basic',m=>m.toR===4&&m.toC===4).extra,variant!=='no-nest-extra');
    assert.equal(env.inspect().labActive,'yellow');
  }
});
test('capturing a normal piece makes a board obstacle only when corpses are retained', () => {
  for (const variant of VARIANTS) {
    const env=runtime(1,{variant});
    position(env,[['yellow','chef',0,1],['yellow','assassin',2,2],['red','chef',8,7],['red','militant',2,4]]);
    const e=env.tick('basic',m=>m.piece.type==='assassin'&&m.type==='kill');
    assert.equal(e.captures,1);
    assert.equal(env.inspect().board.flat().filter(p=>p?.dead).length,variant==='no-corpses'?0:1);
  }
});
test('illegal external move descriptions cannot mutate the game', () => {
  const env=runtime(23);
  const old=JSON.stringify(env.inspect().board);
  assert.throws(()=>env.tick('basic',m=>m.toR===-1),/illegal/);
  assert.equal(JSON.stringify(env.inspect().board),old);
});
test('native queen capture decides the match', () => {
  const env=runtime(1);
  position(env,[['yellow','chef',0,1],['yellow','assassin',2,2],['red','chef',2,4]]);
  const e=env.tick('basic',m=>m.piece.type==='assassin'&&m.type==='kill');
  assert.equal(e.captures,1);
  assert.equal(env.inspect().over,true);
  assert.equal(env.inspect().labWinner,'yellow');
});
