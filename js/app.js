// 모든 페이지가 함께 쓰는 도구.
import * as store from './store.js';
export { store };

export const esc = text => String(text ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const cache = new Map();
export function load(name) {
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

// 개발할 때만 http://localhost:3000/leaders?draft 처럼 열면 숨긴 항목까지 보입니다. (.html은 빼고 씁니다)
const draft = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('draft');
// 공개해도 되는 항목인지. 거짓이면 그리지 않습니다.
export const visible = item => draft || item.status === 'confirmed' || item.status === 'conflict';

const statusText = {
  conflict: ['확인 필요', '자료마다 내용이 다릅니다. 방문하기 전에 확인하세요.'],
  outdated: ['오래된 자료', '오래된 자료입니다. 지금은 다를 수 있습니다.'],
  unverified: ['확인 필요', '아직 공식 자료로 확인하지 못했습니다.'],
};
const statusOf = item => item.status === 'confirmed' ? null : statusText[item.status] ?? statusText.unverified;
// confirmed가 아닐 때 붙이는 짧은 표시와 설명. 확인된 내용이면 빈 문자열입니다.
export const flag = item => statusOf(item) ? `<span class="flag">${esc(item.statusFlag || statusOf(item)[0])}</span>` : '';
export const warn = item => statusOf(item) ? `<p class="warn">${esc(item.statusNote || statusOf(item)[1])}</p>` : '';

export const out = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
export const termLink = (term, label = term) => `<a class="term" href="church.html#${encodeURIComponent(term)}">${esc(label)}</a>`;
export const source = item => `<p class="src">${out(item.source, '출처')} ${esc(item.checkedAt)} 확인</p>`;

export const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

// 주소의 # 위치에 초점도 옮깁니다. 그래야 키보드와 화면 읽기 프로그램이 그 자리부터 이어 갑니다.
let landed = false;
function land(target) {
  target.scrollIntoView();
  if (landed || target.id === 'main') return;
  landed = true; // 홈에서 사용자 구분을 바꿔 다시 그릴 때는 초점을 뺏지 않습니다
  const stop = target.matches('details') ? target.querySelector('summary') : target;
  if (!stop.matches('summary')) stop.tabIndex = -1;
  stop.focus({ preventScroll: true });
}

// 내용을 그린 뒤, 주소의 # 위치로 옮깁니다.
export async function mount(render) {
  const el = document.getElementById('content');
  try {
    await render(el);
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id && document.getElementById(id);
    if (target) land(target);
  } catch (error) {
    console.error(error);
    el.innerHTML = `<div class="fail"><h2>내용을 불러오지 못했습니다</h2>
      <p>인터넷 연결을 확인하고 다시 열어 주세요.</p><p><button class="btn">다시 열기</button></p></div>`;
    el.querySelector('button').addEventListener('click', () => mount(render));
  }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(error => console.warn('오프라인 저장을 켜지 못했습니다', error));
}
