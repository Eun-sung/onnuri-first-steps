// 도움. 1단계에서는 비공식 안내와 공식 홈페이지 링크만 있습니다. 문의 전화와 질문은 2단계에서 채웁니다.
export const title = '도움';

export async function render(el, app) {
  const { esc } = app;
  const site = await app.load('site');
  el.innerHTML = `
    <header class="band top"><div class="in"><h1 tabindex="-1">도움</h1>
      <p class="lead">${esc(site.disclaimer)}</p></div></header>
    <div class="band"><div class="in">
      <section><h2>공식 안내</h2><div class="links"><a href="${esc(site.officialUrl)}" target="_blank" rel="noopener">온누리교회 홈페이지</a></div></section>
      <section><h2>문의 전화와 자주 묻는 질문</h2><p class="mute" style="margin-top:8px">준비 중입니다.</p></section>
    </div></div>`;
}
