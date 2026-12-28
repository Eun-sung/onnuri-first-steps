import { mount, load, esc, visible, warn, source, out } from '../app.js';
import { guide } from '../parts.js';

mount(async el => {
  const [glossary, history] = await Promise.all([load('glossary'), load('history')]);
  const events = history.events.filter(visible);
  const vision = history.vision.filter(visible);
  const sources = items => `<p class="src">${[...new Set(items.map(i => i.source))].map((url, i, all) =>
    out(url, all.length > 1 ? `출처 ${i + 1}` : '출처')).join('')}${esc(history.checkedAt)} 확인</p>`;
  const terms = visible(glossary) ? glossary.terms : [];

  el.innerHTML = guide([
    ['history', '걸어온 길', events.length && `<ol class="timeline">${events.map(e =>
      `<li><b>${esc(e.date)}</b><div><h3>${esc(e.title)}</h3><p>${esc(e.text)}</p>${warn(e)}</div></li>`).join('')}</ol>${sources(events)}`],
    ['vision', '비전', vision.length && vision.map(v => `<h3>${esc(v.title)}</h3><p>${esc(v.text)}</p>${warn(v)}`).join('') + sources(vision)],
    ['campuses', '국내 캠퍼스 교회', visible(history.campuses) && `<p>${esc(history.campuses.text)}</p>
      <p>${history.campuses.items.map(esc).join(', ')}</p><p class="src">${out(history.campuses.source, '출처')}</p>`],
    ['words', '용어 사전', terms.length && `<label class="find">찾을 말<input class="search" type="search" autocomplete="off"></label>
      <p class="src" id="found" aria-live="polite"></p>
      <dl class="words">${terms.map(t => `<div id="${esc(t.term)}"><dt>${esc(t.term)}</dt><dd>${esc(t.meaning)}</dd></div>`).join('')}</dl>${source(glossary)}`],
  ]);

  const input = el.querySelector('.search');
  input?.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    let n = 0;
    for (const row of el.querySelectorAll('.words > div')) {
      row.hidden = !row.textContent.toLowerCase().includes(q);
      if (!row.hidden) n++;
    }
    el.querySelector('#found').textContent = !q ? '' : n ? `${n}개를 찾았습니다.` : '찾는 말이 없습니다. 다른 말로 찾아보세요.';
  });
});
