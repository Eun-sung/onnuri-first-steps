// 실제 브라우저로 동작과 화면 크기를 점검합니다. 다른 주소를 보려면: node check-pages.js https://.../
// --shots를 붙이면 tests/shots/에 화면을 저장합니다.
// --webkit을 붙이면 사파리 계열 엔진으로 봅니다. 먼저 npx playwright install webkit이 필요합니다.
const fs = require('node:fs');
const path = require('node:path');
const playwright = require('playwright');
const { serve } = require('./serve.js');

const load = name => JSON.parse(fs.readFileSync(path.join(__dirname, '../data', `${name}.json`), 'utf8'));
const communities = load('communities').items ?? load('communities');
const slot = c => `${c.id}-${c.services[0].time.replace(':', '')}`;
const PAGES = ['', 'communities.html', 'newcomers.html', 'leaders.html', 'church.html', 'help.html'];

const args = process.argv.slice(2);
const shots = args.includes('--shots');
const remote = args.find(a => a.startsWith('http'));
const webkit = args.includes('--webkit');
const SHOTS = path.join(__dirname, 'shots');

let failed = 0;
const errors = [];
const ok = (pass, name) => { if (!pass) failed++; console.log(pass ? 'ok  ' : 'FAIL', name); };

async function main() {
  const local = remote ? null : await serve();
  const U = remote || local.url;
  const browser = await playwright[webkit ? 'webkit' : 'chromium'].launch();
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

  // 글자 대비(WCAG AA). 접힌 줄은 펼쳐서 봅니다.
  const lowContrast = page => page.evaluate(() => {
    document.querySelectorAll('details').forEach(d => d.open = true);
    const rgba = s => { const n = s.match(/[\d.]+/g).map(Number); return s.startsWith('color(') ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1] : [n[0], n[1], n[2], n[3] ?? 1]; };
    const light = c => [.2126, .7152, .0722].reduce((sum, k, i) => { const v = c[i] / 255; return sum + k * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0);
    const behind = e => {
      const layers = [];
      for (; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3]) layers.unshift(c); if (c[3] === 1) break; }
      return layers.reduce((under, c) => under.map((v, i) => c[i] * c[3] + v * (1 - c[3])), [255, 255, 255]);
    };
    return [...document.querySelectorAll('body *')].flatMap(e => {
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return [];
      if (!e.getBoundingClientRect().width || e.closest('noscript, .skip, :disabled')) return [];
      const s = getComputedStyle(e);
      const [a, b] = [light(rgba(s.color)), light(behind(e))].sort((x, y) => y - x);
      const ratio = (a + .05) / (b + .05);
      const size = parseFloat(s.fontSize);
      const need = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
      return ratio < need ? [`"${e.textContent.trim().slice(0, 12)}" 대비 ${ratio.toFixed(2)}`] : [];
    });
  });

  const tests = {
    async 초점표시() {
      const { context, page, go } = await open();
      const found = [];
      for (const to of PAGES) {
        await go(to);
        await page.keyboard.press('Tab'); // 이 뒤의 focus()는 키보드 초점처럼 테두리가 보입니다
        found.push(...await page.evaluate(() => [...document.querySelectorAll('a[href], button:not(:disabled), summary, input')].flatMap(e => {
          e.focus();
          if (document.activeElement !== e || e.matches('.skip')) return [];
          let back = e.parentElement;
          while (back.parentElement && getComputedStyle(back).backgroundColor === 'rgba(0, 0, 0, 0)') back = back.parentElement;
          const s = getComputedStyle(e);
          return s.outlineStyle === 'none' || s.outlineColor === getComputedStyle(back).backgroundColor ? [e.textContent.trim().slice(0, 12)] : [];
        })));
      }
      ok(!found.length, `초점 테두리가 바탕과 구분됩니다${found.length ? ` ${found.slice(0, 5).join(' / ')}` : ''}`);
      await context.close();
    },
    async 화면읽기() {
      const { context, page, go } = await open();
      await go('communities.html', '#list details');
      const list = await page.locator('#list').ariaSnapshot();
      // 예배 시간과 장소는 바뀔 수 있어 데이터에서 읽어 기대하는 문장을 만듭니다
      const sample = communities.find(c => c.id === 'joseph') ?? communities[0];
      const [first] = sample.services;
      const there = communities.filter(c => ['confirmed', 'conflict'].includes(c.status)
        && c.services.some(s => s.day === first.day && s.time === first.time)).length;
      const row = [sample.name, sample.nameKo, sample.services.length > 1 && '1부', sample.area, sample.place].filter(Boolean).join(' ');
      ok(list.includes(row) && list.includes(`${first.day} ${first.time} ${there}곳`), '이름과 장소를 띄어 읽습니다');
      if (!webkit) ok(!/상세|닫기/.test(list), '"상세", "닫기" 장식 글자는 읽지 않습니다');
      const unnamed = await page.$$eval('#rail button', all => all.filter(b => {
        const seen = (b.querySelector('b') ?? b.querySelector('.logo:not(.two)'))?.textContent;
        return b.matches('.time') && !b.getAttribute('aria-label').startsWith(seen);
      }).length);
      ok(!unnamed, '시간 버튼 이름이 보이는 글자로 시작합니다');

      await go('newcomers.html', '.weeks');
      await page.$eval('.now', e => e.dataset.same = '1');
      await page.click('#week-1');
      ok(await page.$eval('.now', e => e.dataset.same === '1' && e.textContent.includes('2주차')), '바뀐 주차를 알리는 영역이 유지됩니다');
      ok(await page.getAttribute('#week-2', 'aria-current') === 'step', '지금 주차 버튼을 알려 줍니다');

      await go(`communities.html#${sample.area}`, '#reset:not([hidden])');
      ok(!(await page.locator('#scope').ariaSnapshot()).includes('전체 보기'), '"전체 보기" 버튼은 제목에 섞이지 않습니다');
      await context.close();
    },
    async 문의() {
      const { context, page, text, go } = await open({ viewport: { width: 320, height: 640 } });
      const ids = load('contacts').items.flatMap(x => x.communities);
      const named = communities.filter(c => ids.includes(c.id)).map(c => [c.name, c.nameKo].filter(Boolean).join(' '));
      await go('newcomers.html', '.stairs');
      await page.click('a[href="help.html#contact"]');
      await page.waitForSelector('#contact .phones');
      ok(await settled(page, '#contact', 60, 500), '오시는 순서에서 문의 전화로 갑니다');
      const list = await text('.phones');
      ok(named.every(n => list.includes(n)), '문의 전화 목록에 한글 이름도 보입니다');
      await context.close();
    },
    async 주소초점() {
      const { context, page, go } = await open();
      const { term } = load('glossary').terms[0];
      await go(`church.html#${term}`, '.words');
      ok(await page.evaluate(() => document.activeElement.id) === term, '용어 주소로 들어오면 그 용어에 초점이 갑니다');
      const way = load('directions').items.find(d => ['confirmed', 'conflict'].includes(d.status));
      await go(`newcomers.html#${way.id}`, '.stairs');
      ok(await page.evaluate(id => document.activeElement.matches(`#${id} > summary`), way.id), '오시는 길 주소로 들어오면 그 줄에 초점이 갑니다');
      await context.close();
    },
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

  // 휴대폰이나 컴퓨터에서 기본 글자를 두 배(32px)로 골랐을 때. 크기를 바꾸는 방법이 Chromium에만 있습니다.
  async function bigText(width, height) {
    const { context, page, go } = await open({ viewport: { width, height } });
    const session = await context.newCDPSession(page);
    await session.send('Page.enable');
    await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    const found = [];
    for (const to of PAGES) {
      await go(to);
      await page.evaluate(() => document.fonts.ready);
      found.push(...await page.evaluate(name => {
        const size = parseFloat(getComputedStyle(document.body).fontSize);
        const head = document.querySelector('.site');
        const covers = getComputedStyle(head).position === 'sticky' ? head.offsetHeight / innerHeight : 0;
        const cut = [...document.querySelectorAll('h1, h2, h3, p, a, button, summary, dt, dd, b, span, small')]
          .filter(e => !e.closest('.skip') && e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .map(e => `${name}: "${e.textContent.trim().slice(0, 12)}" 잘림`);
        return [...(size < 34 ? [`${name}: 본문 ${size}px`] : []), ...(covers > .3 ? [`${name}: 머리말이 화면의 ${Math.round(covers * 100)}%`] : []), ...cut];
      }, to || '홈'));
    }
    ok(!found.length, `글자 200% ${width}px${found.length ? ` ${found.slice(0, 5).join(' / ')}` : ''}`);
    await context.close();
  }

  // 가로 넘침, 44px보다 작은 누르는 영역, 글자 대비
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
      found.push(...(await lowContrast(page)).map(x => `${to || '홈'}: ${x}`));
    }
    ok(!found.length, `크기 ${width}px ${colorScheme}${found.length ? ` ${found.slice(0, 5).join(' / ')}` : ''}`);
    await context.close();
  }

  const jobs = [
    // Windows의 Playwright WebKit은 오프라인 흉내와 글자 크기 설정을 그대로 따르지 않아 뺍니다
    ...Object.entries(tests).filter(([name]) => !(webkit && name === '오프라인')).map(([name, run]) => [name, run()]),
    ...(webkit ? [] : [[320, 640], [390, 844], [1200, 800]].map(([w, h]) => [`글자 200% ${w}`, bigText(w, h)])),
    ...[[320, 640, 'light'], [390, 844, 'light'], [390, 844, 'dark'], [820, 1180, 'light'], [1200, 800, 'light'], [1200, 800, 'dark']]
      .map(([w, h, scheme]) => [`크기 ${w}`, size(w, h, scheme)]),
  ];
  // 끝나지 않는 점검은 멈추지 않고 실패로 적습니다
  const limit = job => Promise.race([job, new Promise((_, reject) => setTimeout(reject, 40000, new Error('40초 안에 끝나지 않았습니다')).unref())]);
  await Promise.all(jobs.map(([name, job]) => limit(job).catch(e => ok(false, `${name}: ${e.message.split('\n')[0]}`))));

  // 오프라인과 다시 열기 점검에서 일부러 끊은 요청은 뺍니다
  const cut = webkit ? /ERR_FAILED|ERR_INTERNET|Failed to fetch|Load failed/ : /ERR_FAILED|ERR_INTERNET|Failed to fetch/; // WebKit은 끊긴 요청을 Load failed라고 적습니다
  const real = errors.filter(e => !cut.test(e));
  ok(!real.length, `콘솔 오류 없음${real.length ? ` ${JSON.stringify(real.slice(0, 4))}` : ''}`);
  await browser.close();
  local?.server.close();
  local?.server.closeAllConnections();
  console.log(failed ? `pages: ${failed} FAILED` : 'pages: ALL OK');
  process.exitCode = failed ? 1 : 0;
}

main().catch(e => { console.error(e); process.exit(1); });
