// 실제 브라우저로 동작과 화면 크기를 점검합니다. 다른 주소를 보려면: node check-pages.js https://.../
// --shots를 붙이면 tests/shots/에 화면을 저장합니다.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./serve.js');

const load = name => JSON.parse(fs.readFileSync(path.join(__dirname, '../data', `${name}.json`), 'utf8'));
const communities = load('communities').items ?? load('communities');
const slot = c => `${c.id}-${c.services[0].time.replace(':', '')}`;
const PAGES = ['', 'communities.html', 'newcomers.html', 'leaders.html', 'church.html', 'help.html'];

const args = process.argv.slice(2);
const shots = args.includes('--shots');
const remote = args.find(a => a.startsWith('http'));
const SHOTS = path.join(__dirname, 'shots');

let failed = 0;
const errors = [];
const ok = (pass, name) => { if (!pass) failed++; console.log(pass ? 'ok  ' : 'FAIL', name); };

async function main() {
  const local = remote ? null : await serve();
  const U = remote || local.url;
  const browser = await chromium.launch();
  if (shots) fs.mkdirSync(SHOTS, { recursive: true });

  async function open(options = {}) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...options });
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    return { context, page, text: s => page.textContent(s), go: async (to, wait = '#content > *') => { await page.goto(U + to); await page.waitForSelector(wait); } };
  }
  // 부드러운 스크롤이 끝난 뒤의 위치를 봅니다
  const settled = (page, selector, low, high) => page.waitForFunction(([s, a, b]) => {
    const top = document.querySelector(s)?.getBoundingClientRect().top;
    return top > a && top < b;
  }, [selector, low, high], { timeout: 4000 }).then(() => true, () => false);

  const tests = {
    async 공동체() {
      const { context, page, text, go } = await open();
      const inYangjae = communities.filter(c => c.area === '양재').length;
      const college = communities.filter(c => c.group === '대학부').length;
      await go('', '.areas');
      await page.click('.areas a:has-text("양재")');
      await page.waitForSelector('#list details');
      ok(await text('#count') === `양재 ${inYangjae}곳`, '홈에서 한 번 눌러 지역의 공동체를 봅니다');
      ok(await settled(page, '#scope', 60, 500), '고른 지역이 화면에 보입니다');
      await page.click('#reset');
      ok(await text('#count') === `전체 ${communities.length}곳` && !page.url().includes('#'), '전체로 되돌립니다');
      await page.click('#kinds-1');
      ok(await text('#count') === `대학부 ${college}곳`, '대학부만 봅니다');
      await page.click('#reset');

      const target = communities.find(c => c.status === 'conflict') ?? communities[0];
      await page.click(`#g-${slot(target)}`);
      ok(await settled(page, `#r-${slot(target)}[open]`, 90, 700), '시간표에서 누르면 상세가 펼쳐집니다');
      await page.click(`#s-${slot(target)}`);
      await go('', '.facts');
      const saved = await text('#content');
      ok(saved.includes(target.services[0].time) && (target.status !== 'conflict' || saved.includes(target.statusNote.slice(0, 15))), '내 공동체와 확인 필요 안내가 홈에 남습니다');

      await go('communities.html');
      await page.click('#r-hub-1400 summary');
      await page.click('#r-hub-1400 a:has-text("오시는 길")');
      await page.waitForSelector('#yangjae[open]');
      ok(await settled(page, '#yangjae', 90, 700), '공동체에서 오시는 길로 갑니다');
      await context.close();
    },
    async 진행과역할() {
      const { context, page, text, go } = await open();
      await go('', '.weeks');
      await page.click('#week-1');
      await page.click('#week-2');
      ok((await text('.now')).includes('3주차'), '마친 주차를 표시합니다');
      ok(await page.evaluate(() => document.activeElement.id) === 'week-2', '누른 뒤에도 초점이 남습니다');
      await go('newcomers.html', '.weeks');
      ok((await text('.now')).includes('3주차'), '새가족 페이지와 진행이 같습니다');
      await go('', '.weeks');
      await page.click('[data-role=leader]');
      await page.waitForSelector('.phones');
      await page.reload();
      await page.waitForSelector('.phones');
      ok(await page.getAttribute('[data-role=leader]', 'aria-pressed') === 'true', '새로고침해도 리더 화면이 남습니다');
      await page.evaluate(() => localStorage.setItem('onnuri-first-steps', '{"role":"x","weeksDone":[99],"communityId":"gone"}'));
      await page.reload();
      ok(await page.waitForSelector('.areas').then(() => true, () => false), '저장값이 깨져도 열립니다');
      await context.close();
    },
    async 리더와용어() {
      const { context, page, text, go } = await open();
      const hidden = load('leader').youngAdultTraining;
      await go('leaders.html', '.course');
      if (hidden.status === 'outdated') {
        ok(!(await text('#content')).includes(hidden.name), '오래된 내용을 숨깁니다');
        await go('leaders?draft', '.course');
        ok((await text('#content')).includes(hidden.name) === !remote, remote ? '공개 주소에서는 ?draft로도 안 보입니다' : '?draft로 숨긴 내용을 봅니다');
        await go('leaders.html', '.course');
      }
      await page.click('.course .term >> nth=0');
      await page.waitForSelector('.words');
      const id = decodeURIComponent(new URL(page.url()).hash.slice(1));
      ok(id && await settled(page, `[id="${id}"]`, 90, 800), `용어 링크가 뜻으로 갑니다 (${id})`);
      await page.fill('.search', '선교');
      ok(await page.$$eval('.words > div:not([hidden])', x => x.length) >= 2, '용어를 찾습니다');
      await page.fill('.search', 'ㅁㄴ');
      ok((await text('#found')).includes('없습니다'), '없는 말은 없다고 알려 줍니다');
      await go('help.html');
      await page.click('.fold summary >> nth=1');
      ok((await text('.fold[open]')).length > 30, '자주 묻는 질문이 펼쳐집니다');
      await context.close();
    },
    async 오프라인() {
      const { context, page, go } = await open({ serviceWorkers: 'allow' });
      await go('');
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller);
      await context.setOffline(true);
      for (const to of [...PAGES, 'index.html', 'church.html#순']) {
        await go(to);
        ok(!await page.$('.fail'), `오프라인 ${to || '홈'}`);
      }
      await context.close();
    },
    async 다시열기() {
      const { context, page } = await open();
      let broken = true;
      await page.route('**/communities.json', r => broken ? r.abort() : r.continue());
      await page.goto(`${U}communities.html`);
      await page.waitForSelector('.fail');
      broken = false;
      await page.click('.fail .btn');
      ok(await page.waitForSelector('#list details').then(() => true, () => false), '불러오지 못하면 다시 열 수 있습니다');
      await context.close();
    },
  };

  // 가로 넘침과 44px보다 작은 누르는 영역
  async function size(width, height, colorScheme) {
    const { context, page, go } = await open({ viewport: { width, height }, colorScheme });
    const found = [];
    for (const to of PAGES) {
      await go(to);
      await page.evaluate(() => document.fonts.ready);
      found.push(...await page.evaluate(name => {
        const root = document.documentElement;
        const over = root.scrollWidth - root.clientWidth;
        const small = [...document.querySelectorAll('button, summary, nav a, .links a, .btn, .src a, .areas a')]
          .map(e => [e.textContent.trim().slice(0, 12), e.getBoundingClientRect()])
          .filter(([, r]) => r.width && (r.width < 43.9 || r.height < 43.9))
          .map(([t, r]) => `${name}: "${t}" ${Math.round(r.width)}x${Math.round(r.height)}`);
        return [...(over > 0 ? [`${name}: 가로로 ${over}px 넘침`] : []), ...small];
      }, to || '홈'));
      if (shots) await page.screenshot({ path: path.join(SHOTS, `${width}-${colorScheme}-${to.replace('.html', '') || 'home'}.png`), fullPage: true });
    }
    ok(!found.length, `크기 ${width}px ${colorScheme}${found.length ? ` ${found.slice(0, 5).join(' / ')}` : ''}`);
    await context.close();
  }

  const jobs = [
    ...Object.entries(tests).map(([name, run]) => [name, run()]),
    ...[[320, 640, 'light'], [390, 844, 'light'], [390, 844, 'dark'], [820, 1180, 'light'], [1200, 800, 'light'], [1200, 800, 'dark']]
      .map(([w, h, scheme]) => [`크기 ${w}`, size(w, h, scheme)]),
  ];
  // 끝나지 않는 점검은 멈추지 않고 실패로 적습니다
  const limit = job => Promise.race([job, new Promise((_, reject) => setTimeout(reject, 40000, new Error('40초 안에 끝나지 않았습니다')).unref())]);
  await Promise.all(jobs.map(([name, job]) => limit(job).catch(e => ok(false, `${name}: ${e.message.split('\n')[0]}`))));

  // 오프라인과 다시 열기 점검에서 일부러 끊은 요청은 뺍니다
  const real = errors.filter(e => !/ERR_FAILED|ERR_INTERNET|Failed to fetch/.test(e));
  ok(!real.length, `콘솔 오류 없음${real.length ? ` ${JSON.stringify(real.slice(0, 4))}` : ''}`);
  await browser.close();
  local?.server.close();
  local?.server.closeAllConnections();
  console.log(failed ? `pages: ${failed} FAILED` : 'pages: ALL OK');
  process.exitCode = failed ? 1 : 0;
}

main().catch(e => { console.error(e); process.exit(1); });
