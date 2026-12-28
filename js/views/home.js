// 홈. 1단계에서는 사용자 전환과 내 공동체만 있습니다. 7주 과정과 리더 내용은 2단계에서 채웁니다.
export const title = '홈';

const text = {
  newcomer: { heading: '처음 오셨군요, 반갑습니다', next: '7주 새가족 과정' },
  leader: { heading: '새 리더를 위한 홈', next: '새가족 과정과 양육 과정' },
};

export async function render(el, app) {
  const { esc, store } = app;
  const { heading, next } = text[store.get('role')];
  const id = store.get('communityId');
  const mine = id && (await app.load('communities')).find(c => c.id === id && app.visible(c));

  el.innerHTML = `
    <header class="band top"><div class="in">
      ${app.roleSwitch()}
      <h1 tabindex="-1" style="margin-top:20px">${heading}</h1>
      ${mine ? '' : `<p class="lead">먼저 예배 시간과 장소를 찾아보세요.</p>
      <p style="margin-top:24px"><a class="btn" href="#/communities">내 공동체 찾기</a></p>`}
    </div></header>
    <div class="band"><div class="in">
      ${mine ? `<section><h2>내 공동체</h2>
        <div class="card" style="margin-top:14px"><h3>${esc(mine.name)} ${app.flag(mine)}</h3>
          <dl class="facts"><dt>시간</dt><dd>${mine.services.map(s => esc(`${s.day} ${s.time}`)).join(', ')}</dd>
            <dt>장소</dt><dd>${esc(mine.area)} ${esc(mine.place)}${mine.address ? `<br>${esc(mine.address)}` : ''}</dd></dl>
          ${app.warn(mine)}
          <div class="links"><a href="https://map.naver.com/p/search/${encodeURIComponent(mine.mapQuery)}" target="_blank" rel="noopener">네이버 지도</a><a href="#/communities">다른 공동체 보기</a></div>
        </div></section>` : ''}
      <section><h2>${next}</h2><p class="mute" style="margin-top:8px">준비 중입니다.</p></section>
    </div></div>`;
}
