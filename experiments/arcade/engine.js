/* IN-SECT arcade experiments. Pure rules; no browser, network or timer. */
(function (root) {
  'use strict';
  const W = 5, H = 5, N = W * H;
  const dirs = [[0, 1], [-1, 0], [1, 0], [0, -1]];
  const kinds = ['fusion', 'beetle', 'nest'];
  const coord = i => [i % W, Math.floor(i / W)];
  const grid = (x, y) => x >= 0 && x < W && y >= 0 && y < H ? y * W + x : -1;
  function adjacent(i) {
    const [x, y] = coord(i);
    return dirs.map(([dx, dy]) => grid(x + dx, y + dy)).filter(j => j !== -1);
  }
  function random(s, n) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(s.seed / 4294967296 * n);
  }
  function spawn(s, value) {
    const free = s.board.flatMap((v, i) => v === 0 &&
      (s.kind !== 'nest' || adjacent(i).every(j => s.board[j] !== 9)) ? [i] : []);
    if (!free.length) return false;
    s.board[free[random(s, free.length)]] = value;
    return true;
  }
  function draw(s) {
    const roll = random(s, 100);
    if (s.turn >= 25 && roll < 17) return 4;
    if (s.turn >= 8 && roll < 38) return 3;
    return roll < 66 ? 2 : 1;
  }
  function start(kind, seed = 20261207) {
    if (!kinds.includes(kind)) throw new Error('Prototype inconnu');
    const s = {kind, seed: seed >>> 0, board: Array(N).fill(0),
      turn: 0, score: 0, over: false, hit: [], trail: [], reveal: []};
    if (kind === 'fusion') {
      s.board[21] = 1; s.current = 1; s.next = draw(s);
    } else if (kind === 'beetle') {
      s.board[22] = 9;
      for (const i of [1, 8, 10, 11, 12, 17, 21, 23]) s.board[i] = -1;
    } else {
      s.board[12] = 9;
      for (const i of [7, 11, 13]) s.board[i] = 1;
    }
    return s;
  }
  function legal(s) {
    if (s.over) return [];
    if (s.kind === 'fusion') return Array.from({length: W}, (_, x) => x).filter(x => !s.board[x]);
    if (s.kind === 'nest') return s.board.flatMap((v, i) => v === 0 ? [i] : []);
    const [x, y] = coord(s.board.indexOf(9));
    return dirs.flatMap(([dx, dy]) => [1, 2, 3].map(n => grid(x + dx * n, y + dy * n))).filter(i => i !== -1);
  }
  function compact(board) {
    for (let x = 0; x < W; x++) {
      let write = H - 1;
      for (let y = H - 1; y >= 0; y--) {
        const v = board[y * W + x];
        if (v) board[write-- * W + x] = v;
      }
      while (write >= 0) board[write-- * W + x] = 0;
    }
  }
  function merge(board, hit) {
    let count = 0, score = 0;
    // Bottom row first; below, left, right, then above break ties.
    for (;;) {
      let joined = false;
      for (let i = N - 1; i >= 0; i--) {
        const v = board[i];
        if (!v || v === 6) continue;
        const j = adjacent(i).find(j => board[j] === v);
        if (j === undefined) continue;
        const k = Math.max(i, j);
        board[i] = board[j] = 0;
        board[k] = v + 1;
        hit.push(k, i, j);
        count++; score += 2 ** v;
        compact(board);
        joined = true; break;
      }
      if (!joined) return {count, score};
    }
  }
  function level(s) {
    return s.kind === 'beetle' ? 1 + Number(s.turn >= 6) + Number(s.turn >= 16) + Number(s.turn >= 30) :
      s.kind === 'nest' ? (s.turn < 10 ? 2 : 1) : 0;
  }
  function step(s, move) {
    if (!legal(s).includes(move)) return s;
    const out = {...s, board: s.board.slice(), turn: s.turn + 1, hit: [], trail: [], reveal: []};
    const b = out.board;
    if (out.kind === 'fusion') {
      let i = move;
      while (i + W < N && !b[i + W]) i += W;
      b[i] = out.current; out.reveal = [i];
      const result = merge(b, out.hit);
      out.score += 1 + result.score;
      out.current = out.next; out.next = draw(out);
      out.over = !legal(out).length;
    } else if (out.kind === 'beetle') {
      const from = b.indexOf(9), [x, y] = coord(from), [a, z] = coord(move);
      const stride = Math.sign(a - x) + W * Math.sign(z - y);
      b[from] = 0;
      for (let i = from + stride;; i += stride) {
        out.trail.push(i);
        if (b[i] === -1) {out.hit.push(i); b[i] = 0;}
        if (i === move) break;
      }
      b[move] = 9;
      out.score += out.hit.length ** 2;
      for (let j = 0; j < level(out); j++) {
        if (!spawn(out, -1)) {out.over = true; break;}
      }
    } else {
      b[move] = 1; out.reveal = [move];
      const captured = b.flatMap((v, i) => v === 9 && adjacent(i).every(j => b[j] === 1) ? [i] : []);
      for (const i of captured) {
        out.hit.push(i, ...adjacent(i));
        b[i] = 0;
        for (const j of adjacent(i)) b[j] = 0;
      }
      out.score += captured.length;
      // Never leave an empty puzzle after a capture, nor create
      // mutually uncatchable neighbors.
      const arrivals = out.turn % level(out) === 0 ? 1 + Number(out.turn >= 14) + Number(out.turn >= 26) : Number(!b.includes(9));
      for (let j = 0; j < arrivals; j++) {
        if (!spawn(out, 9)) {out.over = true; break;}
      }
      out.over ||= !legal(out).length;
    }
    return out;
  }
  const api = {W,H,kinds,adjacent,start,step,legal,level};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.InsectArcade = api;
})(globalThis);
