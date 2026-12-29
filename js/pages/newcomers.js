import { mount, load, esc, visible, warn, out, source, termLink } from '../app.js';
import { guide, weeks, watch, courseList, tel, mapUrl, openTarget } from '../parts.js';

mount(async el => {
  const [course, directions] = await Promise.all([load('newcomer-course'), load('directions')]);
  const linked = text => esc(text).replace('순모임', termLink('순', '순모임'));
  const places = directions.items.filter(visible);
  el.innerHTML = guide([
    ['steps', '오시는 순서', `<ol class="stairs">${course.steps.map(s => `<li><h3>${esc(s.title)}</h3><p>${linked(s.text)}</p></li>`).join('')}</ol>
      <p class="links"><a href="communities.html">예배 시간과 장소 찾기</a><a href="help.html#contact">공동체별 문의 전화</a></p>`],
    ['course', '7주 동안 배우는 것', courseList(course) + source(course)],
    ['progress', '지금 몇 주차인가요?', weeks(course)],
    ['bring', '준비물', `<p>${esc(course.bring)}</p>`],
    ['after', '7주를 마친 다음', `<p>${linked(course.after)}</p>`],
    ['directions', '오시는 길', places.map(p => `<details class="fold" id="${esc(p.id)}"><summary>${esc(p.name)}<span class="more"></span></summary>
      <div class="body"><dl class="facts wide"><dt>주소</dt><dd>${esc(p.address)}</dd>${p.ways.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}
        ${p.phone ? `<dt>전화</dt><dd>${tel(p.phone)}</dd>` : ''}</dl>${warn(p)}
        <p class="links">${out(mapUrl({ mapQuery: p.address }), '네이버 지도')}${out(p.source, '출처')}</p></div></details>`).join('')],
    ['adult', '대학청년이 아니라면', `<p>성인 새가족 과정은 ${course.adultCourse.weeks}주이고 내용이 다릅니다. 공식 안내에서 확인하세요.</p>
      <p class="links">${out(course.adultCourse.url, '성인 새가족 안내')}</p>`],
  ]);
  openTarget();
  if (!el.dataset.ready) { watch(el, course); el.dataset.ready = '1'; }
});
