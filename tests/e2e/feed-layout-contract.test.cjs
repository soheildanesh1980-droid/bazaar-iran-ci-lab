// Independent listing-feed contract: Divar-style rows, pagination, states, nav.
//
// Rule under test (generic web behaviour, no product code): a home feed that
// shows real listings must render image-left/text-right rows in RTL, load more
// pages without duplicates or duplicate in-flight requests, expose loading,
// empty and error states with retry, and keep the last row above the five-item
// owner bottom bar (آگهی‌ها، نشان‌ها، ثبت آگهی، چت و تماس، بازار من) on 360x640.
//
// This is a synthetic harness with fabricated data. It never touches the
// private product, its API, its database or its users.

const http = require('node:http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const PAGE_SIZE = 10;
const TOTAL = 25;

const PAGE = `<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8">
<title>feed-lab</title>
<style>
  body{margin:0;font-family:sans-serif;padding-bottom:72px}
  #feed{display:flex;flex-direction:column}
  .ad-row{display:flex;flex-direction:row;direction:rtl;gap:12px;padding:10px 0;border-bottom:1px solid #ddd;cursor:pointer}
  .ad-row .thumb{order:2;flex:0 0 96px;width:96px;height:96px;overflow:hidden;border-radius:8px;background:#eef}
  .ad-row .thumb img{width:100%;height:100%;object-fit:cover}
  .ad-row .body{order:1;flex:1 1 auto;min-width:0;text-align:right}
  .ad-row .title{overflow-wrap:anywhere}
  .ad-row .meta{color:#555;font-size:12px}
  #status{min-height:20px;text-align:center;font-size:12px}
  #status.error{color:#b3261e}
  .bottom-nav{position:fixed;inset-inline:0;bottom:0;height:56px;display:flex;background:#fff;border-top:1px solid #ccc}
  .bottom-nav a,.bottom-nav button{flex:1;display:grid;place-items:center;border:0;background:none;font-size:10px}
  #sentinel{height:1px}
</style>
<body>
<main id="feed" aria-label="آگهی‌ها"></main>
<div id="sentinel"></div>
<div id="status" role="status" aria-live="polite"></div>
<button id="retry" hidden>تلاش دوباره</button>
<nav class="bottom-nav" aria-label="ناوبری">
  <a href="#feed">آگهی‌ها</a>
  <button type="button">نشان‌ها</button>
  <button type="button">ثبت آگهی</button>
  <button type="button">چت و تماس</button>
  <button type="button">بازار من</button>
</nav>
<footer style="height:8px"></footer>
<script>
(function(){
  const feed=document.getElementById('feed'), status=document.getElementById('status'), retry=document.getElementById('retry');
  const state={offset:0,loading:false,done:false,seen:new Set(),seq:0,requests:[]};
  window.__feedState=state;
  function setStatus(text,kind){status.textContent=text||'';status.className=kind||'';}
  function row(item){
    const el=document.createElement('article');
    el.className='ad-row'; el.dataset.id=item.id; el.tabIndex=0; el.setAttribute('role','button');
    el.innerHTML='<div class="thumb"><img alt="" src="'+item.img+'"></div>'
      +'<div class="body"><div class="title">'+item.title+'</div>'
      +'<div class="price">'+item.price+'</div>'
      +'<div class="meta">'+item.condition+' · '+item.city+' · '+item.time+'</div></div>';
    const open=()=>{document.body.dataset.opened=item.id;};
    el.addEventListener('click',open);
    el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
    feed.appendChild(el);
  }
  async function load(reset){
    if(state.loading)return;
    if(reset){state.offset=0;state.done=false;state.seen=new Set();state.seq++;feed.replaceChildren();}
    if(state.done)return;
    state.loading=true; const seq=state.seq;
    state.requests.push(state.offset); state.requests.push('start:'+state.offset);
    setStatus('در حال دریافت…','loading'); retry.hidden=true;
    try{
      const r=await fetch('/api/ads?limit='+${PAGE_SIZE}+'&offset='+state.offset);
      if(seq!==state.seq)return;
      if(!r.ok)throw new Error('HTTP '+r.status);
      const data=await r.json(); const items=data.items||[];
      let added=0;
      for(const item of items){const id=String(item.id);if(state.seen.has(id))continue;state.seen.add(id);row(item);added++;}
      state.offset+=items.length; state.done=items.length<${PAGE_SIZE};
      state.requests.push('end:'+ (state.offset-items.length));
      if(!feed.children.length){setStatus('آگهی فعالی برای نمایش وجود ندارد.','empty');}
      else if(state.done){setStatus('همهٔ آگهی‌ها نمایش داده شد.','done');}
      else {setStatus('','');}
    }catch(e){
      if(seq!==state.seq)return;
      setStatus('دریافت آگهی‌ها ناموفق بود: '+e.message,'error'); retry.hidden=false;
    }finally{ if(seq===state.seq){state.loading=false;} }
  }
  retry.addEventListener('click',()=>load(true));
  window.__loadMore=()=>load(false);
  new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)load(false);}),{rootMargin:'200px'}).observe(document.getElementById('sentinel'));
  window.__feedReady=load(true);
})();
</script>
</html>`;

function makeItems(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: 1000 + i,
    title: i === 3 ? 'عنوان بسیار طولانی '.repeat(8) : `آگهی آزمایشی ${i}`,
    price: `${(i + 1) * 1000} تومان`,
    condition: i % 2 ? 'کارکرده' : 'نو',
    city: 'تهران',
    time: `${i + 1} ساعت پیش`,
    img: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  }));
}

const MODE = { value: 'ok', failNext: 0 };

let server;
let base;
let browser;

function serve() {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname === '/api/ads') {
        if (MODE.value === 'error' || MODE.failNext > 0) {
          if (MODE.failNext > 0) MODE.failNext -= 1;
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end('{"error":"synthetic failure"}');
          return;
        }
        const offset = Number(url.searchParams.get('offset') || 0);
        const limit = Number(url.searchParams.get('limit') || 0);
        const items = MODE.value === 'empty' ? [] : makeItems(TOTAL).slice(offset, offset + limit);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ items }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(PAGE);
    });
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

before(async () => {
  base = `http://127.0.0.1:${await serve()}`;
  browser = await chromium.launch({
    executablePath: process.env.LAB_CHROMIUM_PATH || undefined,
    args: ['--no-sandbox'],
  });
});

after(async () => {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
});

async function openFeed(viewport = { width: 1280, height: 900 }, waitForRows = true) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  if (waitForRows) await page.waitForFunction(() => document.querySelectorAll('.ad-row').length > 0);
  return { context, page, errors };
}

test('rows keep the image left, the text right and one uniform thumb size', async () => {
  const { context, page, errors } = await openFeed();
  try {
    assert.equal(await page.locator('.ad-row').count(), PAGE_SIZE);
    const boxes = await page.evaluate(() => Array.from(document.querySelectorAll('.ad-row')).map((row) => {
      const image = row.querySelector('.thumb').getBoundingClientRect();
      const body = row.querySelector('.body').getBoundingClientRect();
      const style = getComputedStyle(row.querySelector('.body'));
      return { imageRight: image.right, bodyLeft: body.left, align: style.textAlign, w: image.width, h: image.height };
    }));
    for (const box of boxes) {
      assert.ok(box.imageRight <= box.bodyLeft + 2, `image must sit left of the text: ${JSON.stringify(box)}`);
      assert.equal(box.align, 'right');
    }
    const sizes = new Set(boxes.map((b) => `${Math.round(b.w)}x${Math.round(b.h)}`));
    assert.equal(sizes.size, 1, `thumb sizes differ: ${[...sizes]}`);
  } finally { await context.close(); }
  assert.deepEqual(errors, []);
});

test('rows expose title, price, condition, city and time; long titles do not overflow', async () => {
  const { context, page } = await openFeed({ width: 360, height: 640 });
  try {
    const first = page.locator('.ad-row').first();
    for (const selector of ['.title', '.price', '.meta']) {
      assert.ok((await first.locator(selector).innerText()).trim().length > 0, selector);
    }
    const meta = await first.locator('.meta').innerText();
    for (const part of ['نو', 'تهران', 'پیش']) assert.ok(meta.includes(part), meta);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, `horizontal overflow: ${overflow}`);
  } finally { await context.close(); }
});

test('infinite scroll appends unique pages and never repeats an in-flight offset', async () => {
  const { context, page } = await openFeed();
  try {
    await page.evaluate(async (total) => {
      while (!window.__feedState.done && document.querySelectorAll('.ad-row').length < total) {
        window.scrollTo(0, document.documentElement.scrollHeight);
        await window.__loadMore();
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }, TOTAL);
    await page.waitForFunction((total) => document.querySelectorAll('.ad-row').length === total, TOTAL, { timeout: 10000 });
    const ids = await page.$$eval('.ad-row', (els) => els.map((el) => el.dataset.id));
    assert.equal(ids.length, TOTAL);
    assert.equal(new Set(ids).size, TOTAL, 'duplicate rows rendered');
    const { requests } = await page.evaluate(() => ({ requests: window.__feedState.requests }));
    const offsets = requests.filter((entry) => !String(entry).startsWith('start:') && !String(entry).startsWith('end:'));
    assert.deepEqual(offsets, [0, 10, 20], `unexpected offsets: ${offsets}`);
    const starts = requests.filter((entry) => String(entry).startsWith('start:'));
    assert.equal(starts.length, new Set(starts).size, 'duplicate concurrent request for one offset');
  } finally { await context.close(); }
});

test('network error shows the error state and retry recovers', async () => {
  MODE.value = 'error';
  const { context, page } = await openFeed({ width: 900, height: 800 }, false);
  try {
    await page.waitForFunction(() => document.querySelector('#status').classList.contains('error'));
    assert.equal(await page.locator('.ad-row').count(), 0);
    assert.equal(await page.locator('#retry').isVisible(), true);
    MODE.value = 'ok';
    await page.locator('#retry').click();
    await page.waitForFunction(() => document.querySelectorAll('.ad-row').length > 0);
  } finally { MODE.value = 'ok'; await context.close(); }
});

test('empty response shows an explicit empty state', async () => {
  MODE.value = 'empty';
  const context = await browser.newContext({ viewport: { width: 900, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#status').classList.contains('empty'));
    assert.match(await page.locator('#status').innerText(), /آگهی فعالی/);
    assert.equal(await page.locator('.ad-row').count(), 0);
  } finally { MODE.value = 'ok'; await context.close(); }
});

test('bottom bar keeps the five owner entries and never covers the last row on mobile', async () => {
  const { context, page } = await openFeed({ width: 360, height: 640 });
  try {
    const labels = (await page.locator('.bottom-nav > *').allInnerTexts()).map((text) => text.trim()).filter(Boolean);
    assert.deepEqual(labels, ['آگهی‌ها', 'نشان‌ها', 'ثبت آگهی', 'چت و تماس', 'بازار من']);
    await page.evaluate(async (total) => {
      while (!window.__feedState.done) {
        window.scrollTo(0, document.documentElement.scrollHeight);
        await window.__loadMore();
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      window.scrollTo(0, document.documentElement.scrollHeight);
    }, 25);
    await page.waitForTimeout(400);
    const last = await page.locator('.ad-row').last().boundingBox();
    const nav = await page.locator('.bottom-nav').boundingBox();
    assert.ok(last && nav, 'boxes missing');
    assert.ok(last.y + last.height <= nav.y + 1, `last row hidden by nav: ${last.y + last.height} > ${nav.y}`);
  } finally { await context.close(); }
});

test('rows are keyboard reachable and open on Enter; no banners sit between rows', async () => {
  const { context, page } = await openFeed();
  try {
    const kinds = await page.evaluate(() => Array.from(document.querySelectorAll('#feed > *')).map((el) => el.className));
    assert.deepEqual([...new Set(kinds)], ['ad-row']);
    await page.locator('.ad-row').first().focus();
    await page.keyboard.press('Enter');
    const opened = await page.evaluate(() => document.body.dataset.opened);
    assert.equal(opened, await page.locator('.ad-row').first().getAttribute('data-id'));
  } finally { await context.close(); }
});
