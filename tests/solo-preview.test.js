const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const html = fs.readFileSync('index.html', 'utf8');
const profile = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const nav = fs.readFileSync('js/03-nav-menu.js', 'utf8');

test('only exact solo-preview query suppresses third-party resources', () => {
  for (const [search, expected] of [['?mode=solo-preview', true], ['', false], ['?mode=other', false]]) {
    const resources = [];
    const window = {};
    const document = { documentElement: { dataset: {} }, head: {
      appendChild: x => resources.push(x.src || x.href),
    }, createElement: () => ({}) };
    vm.runInNewContext(profile, { window, document, location: { search }, URLSearchParams });
    assert.equal(window.INSECT_SOLO_PREVIEW, expected);
    assert.equal(resources.length, expected ? 0 : 2);
    assert.equal(typeof window.gtag, expected ? 'undefined' : 'function');
  }
});

test('preview new-game affordance only replaces an existing save after confirmation', () => {
  const window = { INSECT_SOLO_PREVIEW:true, confirm: () => false };
  let played = 0;
  const ctx=vm.createContext({ window, hasSave: () => true, tryStartGame: () => played++ });
  vm.runInContext(nav, ctx);
  vm.runInContext('startPreviewGame()', ctx);
  assert.equal(played, 0);
  window.confirm = () => true;
  vm.runInContext('startPreviewGame()', ctx);
  assert.equal(played, 1);
});

const browserPath = process.env.INSECT_CHROMIUM;
test('browser preview: local resources only, tutorial, play and resumable turn', { skip: !browserPath }, async () => {
  const { chromium } = require('playwright');
  const root = path.resolve('.');
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const filename = path.resolve(root, pathname === '/' ? 'index.html' : '.' + pathname);
    if (!filename.startsWith(root + path.sep)) return res.writeHead(404).end();
    const mime = { '.js':'application/javascript','.css':'text/css','.html':'text/html',
      '.webp':'image/webp','.json':'application/json','.mp3':'audio/mpeg' };
    fs.readFile(filename, (err, body) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type':mime[path.extname(filename)] || 'application/octet-stream' });
      res.end(err ? '' : body);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({executablePath:browserPath, headless:true, args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await browser.newPage({viewport:{width:320,height:590}, reducedMotion:'reduce', hasTouch:true});
    const blocked=[], mp=[], errors=[], audio=[];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', request => {if (/multiplayer/.test(request.url())) mp.push(request.url()); if (/insect\.mp3/.test(request.url())) audio.push(request.url());});
    await page.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(origin+'/')) return route.continue();
      blocked.push(url); return route.abort();
    });
    await page.goto(origin+'/?mode=solo-preview');
    if(process.env.INSECT_SCREENSHOT_DIR)
      await page.screenshot({path:process.env.INSECT_SCREENSHOT_DIR+'/IN-SECT-menu-solo.png'});

    await page.getByText('Options de la partie',{exact:true}).click();
    await page.getByRole('button',{name:'Apprendre à jouer'}).click();
    assert.equal(await page.locator('#modal-tuto').evaluate(e=>e.classList.contains('hidden')),false);
    await page.locator('#modal-tuto .modal-close').click();
    await page.getByRole('button',{name:'Essayer un coup'}).click();
    const drill=page.locator('#solo-drill-grid');
    await drill.getByRole('button',{name:'E4 : dépouille'}).tap();
    assert.match(await page.locator('#solo-drill-result').textContent(),/ne passe pas/);
    await drill.getByRole('button',{name:'F4',exact:true}).tap();
    const hint=drill.getByRole('button',{name:/C4 : destination/});
    assert.equal(await hint.count(),1);
    assert.ok((await hint.boundingBox()).height>=44);
    const restart=await page.getByRole('button',{name:'Recommencer'}).boundingBox();
    const dlg=await page.locator('#modal-solo-drill .modal-box').boundingBox();
    assert.ok(restart.y+restart.height<=dlg.y+dlg.height);
    if(process.env.INSECT_SCREENSHOT_DIR)
      await page.screenshot({path:process.env.INSECT_SCREENSHOT_DIR+'/IN-SECT-exercice.png'});
    await hint.tap();
    assert.match(await page.locator('#solo-drill-result').textContent(),/Bien joué/);
    await page.getByRole('button',{name:'Fermer l’exercice'}).click();
    assert.deepEqual(audio,[]);

    await page.getByRole('button',{name:'Nouvelle partie'}).click();
    assert.equal(await page.locator('#s-game').evaluate(e=>e.classList.contains('hidden')),false);
    await page.evaluate(() => {
      const p=G.players[G.human].pieces.find(q=>getActions(q).moves.length);
      const dst=getActions(p).moves[0];
      humanClickCell(p.r,p.c);
      humanClickCell(dst.r,dst.c);
    });
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('insect_save')).turns>=1);
    await page.reload();
    await page.getByRole('button',{name:'Reprendre la partie'}).click();
    assert.equal(await page.locator('#s-game').evaluate(e=>e.classList.contains('hidden')),false);
    assert.deepEqual(blocked,[]);
    assert.deepEqual(mp,[]);
    assert.deepEqual(errors,[]);
  } finally { if(browser) await browser.close(); await new Promise(resolve=>server.close(resolve)); }
});
