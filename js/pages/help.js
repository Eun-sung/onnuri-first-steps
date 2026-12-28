import { mount, load, esc, visible, warn, out } from '../app.js';
import { guide, contactList, savedCommunity, communityFacts } from '../parts.js';

mount(async el => {
  const [faq, site, mine] = await Promise.all([load('faq'), load('site'), savedCommunity()]);
  const questions = faq.items.filter(visible);
  el.innerHTML = guide([
    ['mine', '내 공동체', mine && `<h3>${esc(mine.name)}</h3>${await communityFacts(mine)}`],
    ['contact', '공동체별 문의 전화', await contactList()],
    ['faq', '자주 묻는 질문', questions.length && questions.map(q => `<details class="fold"><summary>${esc(q.q)}<span class="more"></span></summary>
      <div class="body"><p>${esc(q.a)}</p>${warn(q)}<p class="src">${out(q.source, '출처')} ${esc(faq.checkedAt)} 확인</p></div></details>`).join('')],
    ['official', '공식 안내', `<ul class="list">${site.officialLinks.map(l => `<li>${out(l.url, l.label)}</li>`).join('')}</ul>`],
    ['sources', '출처와 확인 상태', `<p>교회 홈페이지와 각 공동체 채널에서 사실만 확인해 새로 썼습니다. ${esc(site.checkedAt)}에 정리했습니다. 자료마다 내용이 다르면 그 자리에 표시해 두었습니다.</p>`],
  ]);
});
