import { mount, load, esc, visible, flag, warn, source, termLink } from '../app.js';
import { guide, courseList, contactList } from '../parts.js';

mount(async el => {
  const [course, leader] = await Promise.all([load('newcomer-course'), load('leader')]);
  const { coreCourses: core, youngAdultTraining: training, meetingChecklist: checklist } = leader;

  el.innerHTML = guide([
    ['course', '새가족이 배우는 7주', courseList(course) + source(course)],
    ['training', '리더가 밟는 양육 과정', visible(core) && `<p>온누리교회의 양육 필수과정입니다. 신청 방법과 일정은 아래 번호로 확인하세요.</p>
      <ul class="course">${core.items.map(i =>
        `<li><b>${i.term ? termLink(i.term, i.name) : esc(i.name)}</b><span>${esc(i.about)}</span></li>`).join('')}</ul>${source({ ...leader, ...core })}`],
    ['cdc', '대학청년 순장 훈련', visible(training) && `<p><b>${esc(training.name)}</b> ${flag(training)}</p>${warn({ ...training, statusNote: training.note })}`],
    ['meeting', '순모임 준비', visible(checklist) && (checklist.items.length
      ? `<ul class="steps">${checklist.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : warn({ ...checklist, statusNote: checklist.note }))],
    ['contact', '물어볼 곳', await contactList()],
  ]);
});
