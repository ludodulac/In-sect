/* Assistance d'affichage : ne joue aucun coup et ne modifie pas l'état du moteur. */
const PLACEMENT_PHASES = new Set(['place-corpse','place-necro','place-dipl','place-resurrect']);
const lastMoveByGame = new WeakMap();

function isPlacementPhase(phase) { return PLACEMENT_PHASES.has(phase); }

function placementHint(phase, occupant, isNest) {
  // Garde les mêmes possibilités que humanClickCell. Une case grisée ne
  // constitue pas une nouvelle règle ; le moteur reste l'autorité de saisie.
  if (!isPlacementPhase(phase)) return false;
  if (phase === 'place-resurrect') return !occupant || occupant.dead;
  return !occupant && (!isNest || phase === 'place-dipl');
}

function rememberMove(state, fromR, fromC, toR, toC) {
  if (typeof isOnlineSession === 'function' && isOnlineSession()) return;
  lastMoveByGame.set(state,{fromR,fromC,toR,toC});
}

function lastMoveHint(state,r,c) {
  if (typeof isOnlineSession === 'function' && isOnlineSession()) return '';
  const m=lastMoveByGame.get(state);
  if (!m) return '';
  if (r===m.toR && c===m.toC) return 'last-arrival';
  if (r===m.fromR && c===m.fromC) return 'last-departure';
  return '';
}

function matchInstruction(state, player, actions) {
  if (state.over) return '';
  if (state.spPaused) return 'Un pouvoir se déclenche…';
  if (!player?.human) return 'L’adversaire joue…';
  if (state.phase !== 'select') {
    return ({
      'place-corpse':'Pose la dépouille hors du Nid.',
      'place-necro':'Déplace la dépouille hors du Nid.',
      'place-dipl':'Choisis une case vide pour la pièce.',
      'place-resurrect':'Choisis la case de résurrection.',
      'reporter-choose':'Choisis une attaque en croix ou en diagonale.',
      'nid-bonus':'Choisis une case pour quitter le Nid.',
    })[state.phase] || '';
  }
  if (!state.sel) return state.turn < 2 ? 'À toi : touche un de tes insectes.' : 'À toi de jouer.';
  if (!actions) return '';
  const lines=[];
  if (actions.moves.length) lines.push('● Déplacer');
  if (actions.kills.length) lines.push('✕ Capturer');
  if (actions.diplT.length || actions.necroT.length) lines.push('◇ Pouvoir');
  return lines.length ? lines.join('  ·  ') : 'Pas de coup avec cette pièce. Essaie un autre insecte.';
}

function matchGuideEnabled() { return lsGet('insect_match_guide') !== '0'; }

function updateMatchGuide(state,player) {
  const box=document.getElementById('match-guide');
  if (!box) return;
  const online=typeof isOnlineSession === 'function' && isOnlineSession();
  box.hidden=online || state.over === true;
  if (box.hidden) return;
  const enabled=matchGuideEnabled();
  const actions=enabled && player?.human && state.phase==='select' && state.sel
    ? getActionsWithSP(state.sel) : null;
  const text=enabled ? matchInstruction(state,player,actions) : '';
  const line=document.getElementById('match-instruction');
  if (line.textContent!==text) line.textContent=text;
  document.getElementById('match-guide-toggle').setAttribute('aria-pressed',String(enabled));
}

function toggleMatchGuide() {
  lsSet('insect_match_guide',lsGet('insect_match_guide') === '0' ? '1' : '0');
  updateTurnUI();
}
