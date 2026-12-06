/* A tiny opt-in exercise backed by the same movement engine as the real board. */
let drillState;
let drillReturnFocus;
function openSoloDrill() {
  drillReturnFocus=document.activeElement;
  showModal('solo-drill');
  resetSoloDrill();
  document.querySelector('#modal-solo-drill .modal-close').focus();
}
function closeSoloDrill() {
  hideModal('solo-drill');
  drillReturnFocus?.focus();
}
function resetSoloDrill() {
  const board=Array.from({length:9},()=>Array(9).fill(null));
  const ant={r:3,c:3,type:'militant',color:'yellow',dead:false};
  board[3][3]=ant;
  board[3][4]={dead:true,color:'red'};
  drillState={board,ant,attempts:0,done:false};
  setText('solo-drill-result','La dépouille est juste à droite de la Fourmi.');
  drawSoloDrill();
}
function drawSoloDrill() {
  const grid=document.getElementById('solo-drill-grid');
  const {board,ant,attempts,done}=drillState;
  const possible=globalThis.INSECT_RULES.getActions(board,ant).moves;
  grid.replaceChildren();
  for(let r=1;r<=5;r++) for(let c=1;c<=5;c++){
    const cell=document.createElement('button');
    cell.type='button';
    const coord=`${'ABCDEFGHI'[c]}${r+1}`;
    cell.setAttribute('aria-label',coord);
    if(board[r][c]===ant){
      cell.textContent='🐜';cell.dataset.drillPiece='1';
      cell.setAttribute('aria-label',`${coord} : Fourmi`);
    } else if(board[r][c]?.dead) {
      cell.textContent='💀';cell.setAttribute('aria-label',`${coord} : dépouille`);
    } else if(attempts>=2 && !done && possible.some(p=>p.r===r&&p.c===c)) {
      cell.textContent='•';cell.dataset.drillHint='1';
      cell.setAttribute('aria-label',`${coord} : destination possible`);
    }
    cell.addEventListener('click',()=>chooseSoloDrill(r,c));
    grid.appendChild(cell);
  }
}
function chooseSoloDrill(r,c) {
  const {board,ant,done}=drillState;
  if(done)return;
  const available=globalThis.INSECT_RULES.getActions(board,ant).moves;
  if(!available.some(p=>p.r===r&&p.c===c)){
    drillState.attempts++;
    setText('solo-drill-result',drillState.attempts>=2?'Les points te montrent les destinations possibles.':
      'Ce coup ne passe pas : vérifie la portée et l’obstacle.');
    if(drillState.attempts===2){
      const idx=(r-1)*5+c-1;
      drawSoloDrill();
      document.getElementById('solo-drill-grid').children[idx].focus();
    }
    return;
  }
  board[ant.r][ant.c]=null;ant.r=r;ant.c=c;board[r][c]=ant;
  drillState.done=true;
  drawSoloDrill();
  document.querySelector('#modal-solo-drill .solo-learn').focus();
  setText('solo-drill-result','Bien joué. Essaie maintenant une partie, ou recommence avec une autre case.');
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !document.getElementById('modal-solo-drill').classList.contains('hidden')) closeSoloDrill();
});
