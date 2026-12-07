/* IN-SECT arcade experiments. DOM is ready: the scripts are deferred. */
(() => {
  'use strict';
  const E = globalThis.InsectArcade;
  const $ = id => document.getElementById(id);
  const pages = {
    fusion:{title:'Fusion d’insectes',rule:'Touche une colonne. Deux insectes identiques qui se touchent fusionnent.',end:'Toutes les colonnes sont pleines.',prompt:'Essaie la colonne de la fourmi.'},
    beetle:{title:'Scarabée nettoyeur',rule:'Touche une case claire pour ramasser les dépouilles sur la ligne.',end:'Il ne reste plus de place pour les dépouilles.',prompt:'Plusieurs dépouilles = combo !'},
    nest:{title:'Ferme le nid',rule:'Pose une fourmi. Entoure un insecte sur ses quatre côtés pour le capturer.',end:'Plus de place pour les prochains insectes.',prompt:'Le bord compte comme un côté.'}
  };
  const names = ['Vide','Fourmi','Mouche','Coccinelle','Scarabée','Araignée','Reine'];
  const files = ['','fourmi_512','mouche_512','coccinelle_512','scarabee_512','araignee_512','reine_guepe_512'];
  const sprites = n => '../../' + files[n] + '.webp';
  function art(n) {
    const img = document.createElement('img');
    img.src = sprites(n); img.alt = ''; img.className = 'art'; img.draggable = false;
    return img;
  }
  const pills = [...document.querySelectorAll('nav button')], cells = [];
  let s, best, flashTimer;
  const board = $('board');
  for (let i=0; i<E.W*E.H; i++) {
    const cell = document.createElement('button');
    cell.type='button'; cell.className='cell';
    cell.addEventListener('click', () => move(s.kind === 'fusion' ? i % E.W : i));
    board.append(cell); cells.push(cell);
  }
  const bestKey = kind => 'insect.arcade.v1.best.' + kind;
  function readBest(kind) {
    try {return Number(localStorage.getItem(bestKey(kind))) || 0;} catch {return 0;}
  }
  function saveBest() {
    try {localStorage.setItem(bestKey(s.kind), String(best));} catch { /* local browser may deny storage */ }
  }
  function begin(kind, focusBoard = false) {
    s = E.start(kind, Math.random() * 4294967296);
    best = readBest(kind);
    render(pages[kind].prompt);
    if (focusBoard) cells[s.kind === 'nest' ? 17 : s.kind === 'fusion' ? 1 : 21].focus();
  }
  function move(i) {
    const old = s;
    s = E.step(s,i);
    if (old === s) return;
    if (s.score > best) {best = s.score; saveBest();}
    let status;
    if (s.kind === 'fusion') status = s.hit.length > 3 ? 'Chaîne !' : s.hit.length ? 'Fusion !' : 'Insecte posé';
    else if (s.kind === 'beetle') status = s.hit.length ? s.hit.length + (s.hit.length === 1 ? ' dépouille ramassée' : ' dépouilles ramassées') : 'Aucune dépouille sur ce trajet';
    else status = s.hit.length ? 'Capture ! La place se libère.' : 'Fourmi posée';
    render(status + (s.score > old.score ? '  +' + (s.score - old.score) : ''));
    if (s.over) $('again').focus();
  }
  function render(status) {
    clearTimeout(flashTimer);
    pills.forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === s.kind));
    $('title').textContent = pages[s.kind].title;
    $('rule').textContent = pages[s.kind].rule;
    $('score').textContent = s.score; $('best').textContent = best;
    const queue = $('queue');
    queue.replaceChildren();
    const label = document.createElement('small'), info = document.createElement('span');
    if (s.kind === 'fusion') {
      label.textContent = 'À POSER → ENSUITE';
      info.append(art(s.current), document.createTextNode('→'), art(s.next));
      info.setAttribute('aria-label', names[s.current] + ' puis ' + names[s.next]);
    } else {
      label.textContent = s.kind === 'beetle' ? 'PROCHAINE ARRIVÉE' : 'ARRIVÉE HABITUELLE';
      const next = E.level({...s,turn:s.turn+1});
      const nestArrivals = 1 + Number(s.turn + 1 >= 14) + Number(s.turn + 1 >= 26);
      info.textContent = s.kind === 'beetle' ? '+' + next + (next === 1 ? ' dépouille' : ' dépouilles') :
        next === 1 || (s.turn+1) % next === 0 ? 'Ce tour : +' + nestArrivals : 'Dans 2 tours';
    }
    queue.append(label,info);
    const moves = E.legal(s);
    cells.forEach((cell,i) => {
      const v = s.board[i]; cell.dataset.value = v;
      const ok = moves.includes(s.kind === 'fusion' ? i % E.W : i);
      cell.setAttribute('aria-disabled', !ok);
      cell.tabIndex = ok && (s.kind !== 'fusion' || i < E.W) ? 0 : -1;
      cell.className = 'cell' + (s.kind === 'fusion' ? ' ranked' : '');
      cell.replaceChildren();
      let name = names[v];
      if (v === 9) {cell.append(art(s.kind === 'beetle' ? 4 : 3)); name = s.kind === 'beetle' ? 'Scarabée' : 'Insecte à encercler';}
      else if (v === -1) {cell.textContent = '✕'; name = 'Dépouille';}
      else if (v > 0) {
        cell.append(art(v));
        if (s.kind === 'fusion') {
          const rank = document.createElement('span'); rank.className = 'rank'; rank.textContent = v; cell.append(rank);
        }
      }
      cell.setAttribute('aria-label', (s.kind === 'fusion' ? 'Colonne ' + (1 + i % E.W) + ' : ' : 'Case ' + (i+1) + ' : ') + name);
      if (ok && s.kind === 'beetle') cell.classList.add('target');
      if (!s.turn && ((s.kind === 'nest' && i === 17) || (s.kind === 'fusion' && i === 21))) cell.classList.add('hint');
      if (s.reveal.includes(i) || s.hit.includes(i)) cell.classList.add('pop');
      if (s.trail.includes(i)) cell.classList.add('trace');
      if (s.hit.includes(i)) {
        const spark = document.createElement('span');
        spark.setAttribute('aria-hidden','true'); spark.className = 'spark'; spark.textContent='✦'; cell.append(spark);
      }
    });
    flashTimer = setTimeout(() => {
      for (const cell of cells) {cell.querySelector('.spark')?.remove(); cell.classList.remove('pop','trace');}
    },480);
    $('event').textContent = status;
    $('reason').textContent = pages[s.kind].end + ' Score : ' + s.score + '.';
    $('end').hidden = !s.over;
  }
  pills.forEach(p => p.addEventListener('click', () => {
    if (p.dataset.kind !== s.kind) begin(p.dataset.kind);
  }));
  $('restart').addEventListener('click', () => begin(s.kind));
  $('again').addEventListener('click', () => begin(s.kind,true));
  begin('fusion');
})();
