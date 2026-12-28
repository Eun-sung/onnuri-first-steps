// 화면 전환과 공용 도구.
// 화면 파일은 title과 render(el, app)를 내보냅니다. el을 채우면 app.js가 화면에 붙입니다.
// app에 들어 있는 것:
//   params            주소의 ? 뒤 값 (URLSearchParams)
//   load(name)        data/{name}.json
//   store             get(name), set(name, value)
//   esc(text)         데이터를 HTML에 넣을 때 항상 사용
//   visible(item)     공개해도 되는 항목인지. 거짓이면 그리지 않습니다
//   flag(item), warn(item)  confirmed가 아닐 때 붙이는 짧은 표시와 설명. 맞는 내용이면 빈 문자열
//   termLink(term, label)   용어 사전으로 가는 링크
//   roleSwitch()      홈 상단의 새가족/리더 전환. 클릭은 app.js가 처리합니다
//   refresh()         지금 화면 다시 그리기
import * as store from './store.js';
import * as home from './views/home.js';
import * as communities from './views/communities.js';
import * as church from './views/church.js';
import * as help from './views/help.js';

const views = { home, communities, church, help };
const roles = { newcomer: '새가족', leader: '리더' };
const main = document.getElementById('view');
const tabs = document.querySelector('.tabs');

const esc = text => String(text ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const cache = new Map();
function load(name) {
  if (!cache.has(name)) {
    const request = fetch(`data/${name}.json`).then(r => {
      if (!r.ok) throw new Error(`data/${name}.json: ${r.status}`);
      return r.json();
    });
    request.catch(() => cache.delete(name)); // 다음에 다시 시도할 수 있게
    cache.set(name, request);
  }
  return cache.get(name);
}

// 개발할 때만 http://localhost:3000/?draft 로 열면 숨긴 항목까지 보입니다.
const draft = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('draft');
const visible = item => draft || item.status === 'confirmed' || item.status === 'conflict';

const statusText = {
  conflict: ['확인 필요', '자료마다 내용이 다릅니다. 방문하기 전에 확인하세요.'],
  outdated: ['오래된 자료', '오래된 자료입니다. 지금은 다를 수 있습니다.'],
  unverified: ['확인 필요', '아직 공식 자료로 확인하지 못했습니다.'],
};
const statusOf = item => item.status === 'confirmed' ? null : statusText[item.status] ?? statusText.unverified;
const flag = item => statusOf(item) ? `<span class="flag">${esc(item.statusFlag || statusOf(item)[0])}</span>` : '';
const warn = item => statusOf(item) ? `<p class="warn">${esc(item.statusNote || statusOf(item)[1])}</p>` : '';

const termLink = (term, label = term) =>
  `<a class="term" href="#/church?term=${encodeURIComponent(term)}">${esc(label)}</a>`;

const roleSwitch = () => `<div class="seg" role="group" aria-label="누구를 위한 홈인지 고르기">${
  Object.entries(roles).map(([id, label]) =>
    `<button data-role="${id}" id="role-${id}" aria-pressed="${store.get('role') === id}">${label}</button>`).join('')}</div>`;

function route() {
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  return { name: Object.hasOwn(views, path) ? path : 'home', params: new URLSearchParams(query) };
}

function welcome() {
  main.innerHTML = `<div class="band welcome"><div class="in">
    <h1 tabindex="-1">온누리 첫걸음</h1>
    <p class="lead">온누리교회 대학청년부를 알아가도록 돕습니다. 어떻게 오셨나요?</p>
    <div class="choices">
      <button data-role="newcomer"><b>처음 왔어요</b>예배 시간과 장소, 새가족 과정을 봅니다.</button>
      <button data-role="leader"><b>리더를 맡았어요</b>새가족 과정과 양육 과정, 문의처를 봅니다.</button>
    </div>
    <p class="mute" style="margin-top:20px">나중에 홈에서 바꿀 수 있습니다. 교회 공식 앱이 아닙니다.</p>
  </div></div>`;
}

let turn = 0;
async function draw({ moveFocus = false, keepScroll = false } = {}) {
  const mine = ++turn;
  const first = !store.get('role');
  tabs.hidden = first;
  document.body.classList.toggle('first', first);
  if (first) { document.title = '온누리 첫걸음'; return welcome(); }

  const { name, params } = route();
  for (const a of tabs.querySelectorAll('a')) {
    if (a.hash === `#/${name}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const el = document.createElement('div');
  const app = { params, load, store, esc, visible, flag, warn, termLink, roleSwitch, refresh: () => draw({ keepScroll: true }) };
  try {
    await views[name].render(el, app);
  } catch (error) {
    console.error(error);
    el.innerHTML = `<div class="band"><div class="in"><h1 tabindex="-1">화면을 열지 못했습니다</h1>
      <p class="lead" style="margin-top:12px">인터넷 연결을 확인하고 다시 열어 주세요.</p>
      <p style="margin-top:20px"><button class="btn" data-retry>다시 열기</button></p></div></div>`;
  }
  if (mine !== turn) return; // 그사이 다른 화면으로 옮겼습니다
  const focused = document.activeElement?.id;
  main.replaceChildren(el);
  document.title = `${views[name].title} | 온누리 첫걸음`;
  if (!keepScroll) scrollTo(0, 0);
  if (moveFocus) el.querySelector('h1')?.focus({ preventScroll: true });
  else if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

main.addEventListener('click', e => {
  const role = e.target.closest('[data-role]')?.dataset.role;
  if (role) {
    const first = !store.get('role');
    store.set('role', role);
    draw({ moveFocus: first, keepScroll: !first });
  } else if (e.target.closest('[data-retry]')) draw({ moveFocus: true });
});
addEventListener('hashchange', () => draw({ moveFocus: true }));
draw();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(error => console.warn('오프라인 저장을 켜지 못했습니다', error));
}
