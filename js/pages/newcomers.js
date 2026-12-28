import { mount, load, esc, out, source, termLink } from '../app.js';
import { guide, weeks, watch, courseList } from '../parts.js';

mount(async el => {
  const course = await load('newcomer-course');
  el.innerHTML = guide([
    ['steps', '오시는 순서', `<ol class="steps">${course.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="links"><a href="communities.html">예배 시간과 장소 찾기</a></p>`],
    ['course', '7주 동안 배우는 것', courseList(course) + source(course)],
    ['progress', '지금 몇 주차인가요?', weeks(course)],
    ['bring', '준비물', `<p>${esc(course.bring)}</p>`],
    ['after', '등록한 다음', course.after ? `<p>${esc(course.after).replace('순모임', termLink('순', '순모임'))}</p>` : ''],
    ['adult', '대학청년이 아니라면', `<p>성인 새가족 과정은 ${course.adultCourse.weeks}주이고 내용이 다릅니다. 공식 안내에서 확인하세요.</p>
      <p class="links">${out(course.adultCourse.url, '성인 새가족 안내')}</p>`],
  ]);
  if (!el.dataset.ready) { watch(el, course); el.dataset.ready = '1'; }
});
