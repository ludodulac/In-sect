const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source=fs.readFileSync('js/match-guide.js','utf8');
test('placement cues exclude occupied squares and Sacred Nest only in applicable phases',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(source,ctx);
  const check=(phase,occupant,isNest)=>ctx.placementHint(phase,occupant,isNest);
  for (const phase of ['place-corpse','place-necro','place-dipl','place-resurrect']) {
    assert.equal(check(phase,{dead:false},false),false);
    assert.equal(check(phase,null,false),true);
    assert.equal(check(phase,{dead:true},false),phase==='place-resurrect');
    assert.equal(check(phase,null,true),['place-dipl','place-resurrect'].includes(phase));
  }
  assert.equal(check('select',null,false),false);
});

test('instructions reflect real options and special phases; do not mark a previous match',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(source,ctx);
  const g={phase:'select',turn:0,sel:{}};
  const empty={moves:[],kills:[],diplT:[],necroT:[]};
  assert.match(ctx.matchInstruction(g,{human:true},empty),/Pas de coup/);
  assert.match(ctx.matchInstruction(g,{human:true},{...empty,moves:[{}]}),/Déplacer/);
  assert.equal(ctx.matchInstruction({...g,phase:'place-corpse'},{human:true},empty),'Pose la dépouille hors du Nid.');
  assert.match(ctx.matchInstruction(g,{human:false},null),/adversaire/);
  assert.equal(ctx.matchInstruction({...g,over:true},{human:false},null),'');
  ctx.rememberMove(g,0,1,2,3);
  assert.equal(ctx.lastMoveHint(g,0,1),'last-departure');
  assert.equal(ctx.lastMoveHint(g,2,3),'last-arrival');
  assert.equal(ctx.lastMoveHint({...g},2,3),'');
});

test('real game: touch entry, guidance, capture with corpse, sound preference and same-match replay',
  {skip:!process.env.INSECT_CHROMIUM},async()=>{
  const {chromium}=require('playwright');
  const root=path.resolve('.');
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.mp3':'audio/mpeg','.json':'application/json'};
  const server=http.createServer((req,res)=>{
    const u=new URL(req.url,'http://localhost');
    const f=path.resolve(root,u.pathname==='/'?'index.html':'.'+u.pathname);
    if (!f.startsWith(root+path.sep)) return res.writeHead(404).end();
    fs.readFile(f,(err,b)=>err?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.INSECT_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
    for (const mobile of [true,false]) {
      const viewport=mobile?{width:320,height:590}:{width:1280,height:800};
      const page=await browser.newPage({viewport,hasTouch:mobile,reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
      await page.goto(origin+'/?mode=solo-preview');
      const start=page.getByRole('button',{name:'Nouvelle partie'});
      const rect=await start.boundingBox();
      assert.ok(rect.height>=44 && rect.y+rect.height<viewport.height);
      assert.equal(await page.locator('.match-options').getAttribute('open'),null);
      const audio=await page.getByRole('button',{name:'Réglages audio'}).first().boundingBox();
      assert.ok(audio.x>=0 && audio.x+audio.width<=viewport.width);
      if (mobile && process.env.INSECT_SCREENSHOT_DIR) await page.screenshot({path:process.env.INSECT_SCREENSHOT_DIR+'/IN-SECT-entree.png'});
      await page.getByRole('button',{name:'Réglages audio'}).first().click();
      await page.locator('.sound-toggle-row').nth(1).click();
      await page.locator('#modal-sound .modal-close').click();
      await page.reload();
      assert.equal(await page.evaluate(()=>_sfxMuted),true);
      await start[mobile?'tap':'click']();
      assert.match(await page.locator('#match-instruction').textContent(),/touche un de tes insectes/);
      const pick=await page.evaluate(()=>G.players[G.human].pieces.find(q=>getActions(q).moves.length).id);
      await page.locator('#p'+pick)[mobile?'tap':'click']();
      assert.match(await page.locator('#match-instruction').textContent(),/Déplacer/);
      if (mobile && process.env.INSECT_SCREENSHOT_DIR) await page.screenshot({path:process.env.INSECT_SCREENSHOT_DIR+'/IN-SECT-premier-coup.png'});
      await page.locator('.cell.vm').first()[mobile?'tap':'click']();
      await page.waitForFunction(()=>G.turn>=1);
      assert.equal(await page.locator('.last-departure').count(),1);
      assert.equal(await page.locator('.last-arrival').count(),1);
      // Deterministic tactical position in the live game, not a tutorial or a fake click target.
      await page.evaluate(()=>{
        clearTimeout(_aiTimer); G.idx=0; G.sel=null;
        const ant=G.players.yellow.pieces.find(p=>p.type==='militant');
        const target=G.players.red.pieces.find(p=>p.type==='militant');
        movePiece(ant,3,3);movePiece(target,3,4);
        renderBoard();
      });
      const ant=await page.evaluate(()=>G.board[3][3].id);
      const target=await page.evaluate(()=>G.board[3][4].id);
      await page.locator('#p'+ant)[mobile?'tap':'click']();
      assert.match(await page.locator('#match-instruction').textContent(),/Capturer/);
      await page.locator('#p'+target)[mobile?'tap':'click']();
      await page.waitForFunction(()=>G.phase==='place-corpse');
      assert.match(await page.locator('#match-instruction').textContent(),/hors du Nid/);
      assert.equal(await page.locator('#cell-4-4').evaluate(e=>e.classList.contains('vplace')),false);
      await page.locator('#cell-4-4')[mobile?'tap':'click']();
      assert.equal(await page.evaluate(()=>G.phase),'place-corpse');
      await page.locator('.cell.vplace').first()[mobile?'tap':'click']();
      await page.waitForFunction(()=>G.phase==='select'&&G.board.flat().some(p=>p?.dead));
      await page.locator('#match-guide-toggle').click();
      assert.equal(await page.locator('#match-guide-toggle').getAttribute('aria-pressed'),'false');
      await page.evaluate(()=>endGame('red')); // triggers real end-screen behavior and same-config restart
      await page.getByRole('button',{name:/rejouer/i}).click();
      assert.equal(await page.evaluate(()=>G.mode1&&G.turn===0&&G.human==='yellow'),true);
      assert.equal(await page.locator('#match-guide-toggle').getAttribute('aria-pressed'),'false');
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally { if(browser) await browser.close(); await new Promise(r=>server.close(r)); }
});
