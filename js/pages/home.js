import { mount, store, load, esc, visible, termLink } from '../app.js';
import { savedCommunity, communityFacts, weeks, watch, courseList, contactList } from '../parts.js';

const words = {
  newcomer: { headline: '첫 주일, 어디로 갈지 찾아보세요', next: '예배 시간과 장소 보기', href: 'communities.html' },
  leader: { headline: '새가족이 무엇을 배우는지 먼저 보세요', next: '새 리더 안내 보기', href: 'leaders.html' },
};

const section = (title, html, cls = '') => `<section class="band ${cls}"><div class="in"><h2>${title}</h2>${html}</div></section>`;

async function render(el) {
  const role = store.get('role') ?? 'newcomer';
  const { headline, next, href } = words[role];
  document.getElementById('headline').textContent = headline;
  const button = document.getElementById('next');
  button.textContent = next;
  button.href = href;
  for (const b of document.querySelectorAll('[data-role]')) b.setAttribute('aria-pressed', b.dataset.role === role);

  const [all, site, course, glossary, mine] = await Promise.all(
    [load('communities'), load('site'), load('newcomer-course'), load('glossary'), savedCommunity()]);
  const open = all.filter(visible);

  const place = mine
    ? section(`내 공동체, ${esc(mine.name)}`, await communityFacts(mine))
    : section('어느 지역이 가까우세요?', `<ul class="areas">${site.areaOrder.map(a => [a, open.filter(c => c.area === a).length])
      .filter(([, n]) => n).map(([a, n]) => `<li><a href="communities.html#${encodeURIComponent(a)}">${esc(a)}<span>${n}곳</span></a></li>`).join('')}</ul>`);
  const dictionary = section('처음 들으면 낯선 말', `<dl class="words">${site.firstWords.map(w => glossary.terms.find(t => t.term === w)).filter(Boolean)
    .map(t => `<div><dt>${termLink(t.term)}</dt><dd>${esc(t.meaning)}</dd></div>`).join('')}</dl>`, 'tint');

  el.innerHTML = role === 'newcomer'
    ? place + section('7주 새가족 과정', `${weeks(course)}<p class="links"><a href="newcomers.html">과정 자세히 보기</a></p>`, 'deep') + dictionary
    : section('새가족이 배우는 7주', courseList(course), 'deep') + place + section('문의 전화', await contactList(), 'tint');
}

const content = document.getElementById('content');
document.getElementById('roles').addEventListener('click', e => {
  const role = e.target.closest('[data-role]')?.dataset.role;
  if (role) { store.set('role', role); mount(render); }
});
load('newcomer-course').then(course => watch(content, course), () => {});
mount(render);
