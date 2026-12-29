// Run after build.sh. Serve only the local resources used by the hero.
// Support byte ranges so WebKit runs its normal media pipeline.
const {chromium, webkit} = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const assert = require('node:assert/strict');

const files = new Map([
  ['/', ['public/index.html', 'text/html; charset=utf-8']],
  ['/images/zuhoeren.webp', ['public/images/zuhoeren.webp', 'image/webp']],
  ['/images/arbeit.mp4', ['public/images/arbeit.mp4', 'video/mp4']],
  ['/images/terrasse.webp', ['public/images/terrasse.webp', 'image/webp']]
]);
const server = http.createServer((req, res) => {
  const item = files.get(req.url);
  if (!item || req.method !== 'GET') return res.writeHead(404).end();
  const [file, type] = item;
  const size = fs.statSync(file).size;
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const start = Number(range?.[1] || 0);
  const end = Math.min(Number(range?.[2] || size - 1), size - 1);
  if (start > end) return res.writeHead(416).end();
  if (range) res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  res.writeHead(range ? 206 : 200, {'Content-Type':type, 'Accept-Ranges':'bytes', 'Content-Length':end-start+1});
  fs.createReadStream(file, {start,end}).pipe(res);
});

async function check(engine) {
  const b = await engine.launch(engine === webkit ? {} : {executablePath:process.env.CHROME_BIN});
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const p = await b.newPage({viewport:engine === webkit ? {width:390,height:844} : {width:1440,height:900}});
    p.setDefaultTimeout(7000);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    let requests = 0;
    p.on('request', r => { if (r.url().endsWith('.mp4')) requests++; });
    const control = p.locator('.film-toggle');
    const playing = () => p.waitForFunction(() => {
      const v = document.querySelector('video');
      return v.muted && v.loop && v.playsInline && !v.paused && v.currentTime > .1 && v.classList.contains('ready');
    });
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.goto(url);
    await p.waitForTimeout(300);
    assert.equal(requests,0);
    assert.equal(await p.locator('video').getAttribute('src'),null);
    await control.click();
    await playing();
    await control.press('Space');
    await p.waitForFunction(() => document.querySelector('video').paused);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.reload();
    await playing();
    await p.locator('video').evaluate(v => { v.currentTime = v.duration - .22; });
    await p.waitForFunction(() => document.querySelector('video').currentTime < 2);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.waitForFunction(() => document.querySelector('video').paused);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.route('**/*.mp4', r => r.abort());
    await p.reload();
    await control.waitFor({state:'hidden'});
    assert.ok(await p.locator('.photo').evaluate(i => i.complete && i.naturalWidth > 0));
    await p.locator('.jump').click();
    assert.equal(new URL(p.url()).hash,'#check');
    await p.locator('.case').first().click();
    await p.locator('#lesson1 a').click();
    assert.equal(new URL(p.url()).hash,'#warteliste');
    assert.deepEqual(errors,[]);
    console.log(engine.name(), 'OK · reduced motion, play, pause, loop, fallback, CTA');
  } finally { await b.close(); }
}
server.listen(0,'127.0.0.1',async () => {
  try { for (const engine of [chromium,webkit]) await check(engine); }
  catch (e) { console.error(e); process.exitCode=1; }
  finally { server.close(); }
});
