// 여러 페이지에 나오는 조각.
import { store, load, esc, visible, flag, warn, out, termLink } from './app.js';

export const mapUrl = c => `https://map.naver.com/p/search/${encodeURIComponent(c.mapQuery)}`;
export const timesOf = c => c.services.map(s => `${s.day} ${s.time}`).join(', ');

export async function savedCommunity() {
  const id = store.get('communityId');
  return id ? (await load('communities')).find(c => c.id === id && visible(c)) : undefined;
}

export const contactOf = (contacts, c) => contacts.items.find(x => x.communities.includes(c.id));
export const tel = phone => `<a class="tel" href="tel:${phone.replace(/\D/g, '')}">${esc(phone)}</a>`;

export async function communityFacts(c) {
  const contacts = await load('contacts');
  const phone = visible(contacts) && contactOf(contacts, c)?.phone;
  return `<dl class="facts"><dt>시간</dt><dd>${esc(timesOf(c))} ${flag(c)}</dd>
    <dt>장소</dt><dd>${esc(c.area)} ${esc(c.place)}${c.address ? `<br>${esc(c.address)}` : ''}</dd>
    ${phone ? `<dt>문의</dt><dd>${tel(phone)}</dd>` : ''}</dl>
    ${warn(c)}
    <p class="links">${out(mapUrl(c), '네이버 지도')}<a href="communities.html">다른 공동체 보기</a></p>`;
}

// 주차 주제에 나오는 교회 용어를 사전으로 연결합니다.
export const topic = text => esc(text).replace('큐티', () => termLink('큐티(QT)', '큐티'))
  .replace('일대일', () => termLink('일대일')).replace('Acts29', () => termLink('Acts29'));

// 마친 주차를 누르며 표시하는 7주 과정. 그린 뒤 watch()를 불러야 눌립니다.
const current = (course, done) => course.weeks.find(w => !done.includes(w.week));
const nowText = now => now ? `<b>${now.week}주차</b> ${topic(now.topic)}` : '<b>7주를 모두 마치셨습니다.</b> 등록을 마치면 만남의 잔치에 초대됩니다.';

export function weeks(course) {
  const done = store.get('weeksDone');
  const now = current(course, done);
  return `<div class="tracker">
    <p class="now" aria-live="polite">${nowText(now)}</p>
    <ol class="weeks">${course.weeks.map(w => `<li><button${w === now ? ' aria-current="step"' : ''} id="week-${w.week}" data-week="${w.week}" aria-pressed="${done.includes(w.week)}" aria-label="${w.week}주차 마침">${w.week}</button></li>`).join('')}</ol>
    <p class="src">마친 주차를 누르면 표시됩니다. 이 기기에만 저장합니다.</p></div>`;
}
export function watch(el, course) {
  el.addEventListener('click', e => {
    const button = e.target.closest('[data-week]');
    if (!button) return;
    const n = Number(button.dataset.week);
    const done = store.get('weeksDone');
    store.set('weeksDone', done.includes(n) ? done.filter(x => x !== n) : [...done, n].sort((a, b) => a - b));
    // 통째로 다시 그리면 화면 읽기 프로그램이 바뀐 주차를 읽지 못해서 바뀐 곳만 고칩니다
    const tracker = button.closest('.tracker');
    const after = store.get('weeksDone');
    const now = current(course, after);
    tracker.querySelector('.now').innerHTML = nowText(now);
    for (const b of tracker.querySelectorAll('[data-week]')) {
      const week = Number(b.dataset.week);
      b.setAttribute('aria-pressed', after.includes(week));
      if (week === now?.week) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    }
    button.focus({ preventScroll: true }); // 사파리는 눌러도 초점을 주지 않습니다
  });
}

export const courseList = course => `<ol class="course">${course.weeks.map(w =>
  `<li><b>${w.week}주차</b><span>${topic(w.topic)}</span></li>`).join('')}</ol>`;

export async function contactList() {
  const [contacts, communities] = await Promise.all([load('contacts'), load('communities')]);
  if (!visible(contacts)) return '<p>확인된 번호가 아직 없습니다.</p>';
  // 공동체 페이지처럼 영어 이름 뒤에 한글 이름을 붙입니다
  const name = id => {
    const c = communities.find(x => x.id === id);
    return c?.nameKo ? `${esc(c.name)} <span class="ko">${esc(c.nameKo)}</span>` : esc(c?.name ?? id);
  };
  return `<ul class="phones">${contacts.items.map(x =>
    `<li>${tel(x.phone)}<span>${x.communities.map(name).join(', ')}</span></li>`).join('')}</ul>
    <p>${esc(contacts.campusNote)}</p><p class="links">${contacts.campuses.map(c => out(c.url, c.label)).join('')}</p>${warn(contacts)}`;
}

// 접힌 줄로 바로 들어오면 펼쳐 줍니다.
export function openTarget() {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target?.matches('details')) target.open = true;
}

// 긴 페이지의 목차와 본문. sections: [id, 제목, HTML]. HTML이 비면 빼고 그립니다.
export function guide(sections) {
  const shown = sections.filter(([, , html]) => html);
  return `<div class="guide"><nav class="toc${shown.length < 3 ? ' few' : ''}" aria-label="이 페이지 목차"><ul>${shown.map(([id, title]) =>
    `<li><a href="#${id}">${title}</a></li>`).join('')}</ul></nav>
    <div>${shown.map(([id, title, html]) => `<section id="${id}"><h2>${title}</h2>${html}</section>`).join('')}</div></div>`;
}
