/* Original base movement rules. No DOM, timers, storage or runtime state. */
(function(root,factory){
  const rules=factory();
  if (typeof module==='object' && module.exports) module.exports=rules;
  else root.INSECT_RULES=rules;
})(globalThis,function(){
  'use strict';
  const LAB={r:4,c:4};
  const DIRS_ORTHO=[[0,1],[0,-1],[1,0],[-1,0]];
  const DIRS_DIAG=[[1,1],[1,-1],[-1,1],[-1,-1]];
  const DIRS8=[...DIRS_ORTHO,...DIRS_DIAG];
  const inB=(r,c)=>r>=0 && r<9 && c>=0 && c<9;
function getActions(board,piece) {
  if (piece.dead) return { moves:[], kills:[], diplT:[], necroT:[] };
  switch (piece.type) {
    case 'militant':    return getMilitant(board,piece);
    case 'diplomate':   return getDiplomate(board,piece);
    case 'necromobile': return getNecromobile(board,piece);
    case 'reporter':    return getReporter(board,piece);
    default:            return getLinear(board,piece);
  }
}

// Chef & Assassin — dame aux échecs
function getLinear(board,piece) {
  const {r,c,color,type} = piece;
  const moves = [], kills = [];
  for (const [dr,dc] of DIRS8) {
    let nr = r+dr, nc = c+dc;
    while (inB(nr,nc)) {
      const t = board[nr][nc];
      const isNid = (nr===LAB.r && nc===LAB.c);
      if (!t) {
        // Case vide : seule la Reine peut s'y arrêter librement sur le Nid
        if (isNid && type!=='chef') { nr+=dr; nc+=dc; continue; }
        moves.push({r:nr,c:nc});
      } else if (t.dead) { break; }
      else {
        // Pièce vivante ennemie : toutes les pièces peuvent tuer, même sur le Nid
        // (sauf les Fourmis → gérées dans getMilitant)
        if (t.color !== color) kills.push({r:nr,c:nc,p:t});
        break;
      }
      nr+=dr; nc+=dc;
    }
  }
  return { moves, kills, diplT:[], necroT:[] };
}

// Militant — portée max 2, ne peut pas attaquer la Reine sur le Nid
function getMilitant(board,piece) {
  const {r,c,color} = piece;
  const moves = [], kills = [];
  for (const [dr,dc] of DIRS8) {
    for (let s = 1; s <= 2; s++) {
      const nr = r+dr*s, nc = c+dc*s;
      if (!inB(nr,nc)) break;
      const t = board[nr][nc];
      if (!t) {
        const isNid = (nr===LAB.r && nc===LAB.c);
        if (isNid) {
          // Traverse le Nid si la portée le permet (s=1 → peut continuer à s=2)
          continue;
        }
        moves.push({r:nr,c:nc});
      } else if (t.dead) { break; }
      else {
        if (t.color !== color) {
          const onNid = (t.type==='chef' && nr===LAB.r && nc===LAB.c);
          if (!onNid) kills.push({r:nr,c:nc,p:t});
        }
        break;
      }
    }
  }
  return {moves,kills,diplT:[],necroT:[]};
}

// Reporter — se déplace sur case vide, puis nuée
function getReporter(board,piece) {
  const {r,c} = piece;
  const moves = [];
  for (const [dr,dc] of DIRS8) {
    let nr = r+dr, nc = c+dc;
    while (inB(nr,nc)) {
      const t = board[nr][nc];
      if (!t) {
        if (nr===LAB.r&&nc===LAB.c) { nr+=dr; nc+=dc; continue; }
        moves.push({r:nr,c:nc});
      }
      else break;
      nr+=dr; nc+=dc;
    }
  }
  return {moves,kills:[],diplT:[],necroT:[]};
}

// Diplomate — pousse une pièce ennemie vivante
function getDiplomate(board,piece) {
  const {r,c,color} = piece;
  const moves = [], diplT = [];
  for (const [dr,dc] of DIRS8) {
    let nr = r+dr, nc = c+dc;
    while (inB(nr,nc)) {
      const t = board[nr][nc];
      if (!t) {
        if (nr===LAB.r&&nc===LAB.c) { nr+=dr; nc+=dc; continue; }
        moves.push({r:nr,c:nc});
      }
      else if (t.dead) { break; }
      else { if (t.color !== color) diplT.push({r:nr,c:nc,p:t}); break; }
      nr+=dr; nc+=dc;
    }
  }
  return {moves,kills:[],diplT,necroT:[]};
}

// Necromobile — déplace les dépouilles
function getNecromobile(board,piece) {
  const {r,c} = piece;
  const moves = [], necroT = [];
  for (const [dr,dc] of DIRS8) {
    let nr = r+dr, nc = c+dc;
    while (inB(nr,nc)) {
      const t = board[nr][nc];
      if (!t) {
        // Le Nid Sacré est traversable (case vide spéciale) mais ne peut pas recevoir de dépouille
        if (nr===LAB.r&&nc===LAB.c) { nr+=dr; nc+=dc; continue; }
        moves.push({r:nr,c:nc});
      }
      else if (t.dead) { necroT.push({r:nr,c:nc,p:t}); break; }
      else { break; } // pièce vivante = bloque
      nr+=dr; nc+=dc;
    }
  }
  return {moves,kills:[],diplT:[],necroT};
}

// Cibles adjacentes du Reporter après déplacement
function getRepAdj(board,piece) {
  const res = [];
  for (const dirs of [DIRS_ORTHO, DIRS_DIAG]) {
    for (const [dr,dc] of dirs) {
      const nr = piece.r+dr, nc = piece.c+dc;
      if (!inB(nr,nc)) continue;
      const t = board[nr][nc];
      if (t&&!t.dead&&t.color!==piece.color) res.push({r:nr,c:nc,p:t,ortho:dirs===DIRS_ORTHO,dr,dc});
    }
  }
  return res;
}



return Object.freeze({getActions,getLinear,getMilitant,getReporter,getDiplomate,getNecromobile,getRepAdj});
});
