// 교회 알기. 1단계에서는 용어 링크로 들어왔을 때 그 뜻만 보여줍니다. 역사, 비전, 용어 검색은 2단계에서 채웁니다.
export const title = '교회 알기';

export async function render(el, app) {
  const { esc, params } = app;
  const glossary = params.has('term') && await app.load('glossary');
  const found = glossary && app.visible(glossary) && glossary.terms.find(t => t.term === params.get('term'));

  el.innerHTML = `
    <header class="band top"><div class="in"><h1 tabindex="-1">교회 알기</h1></div></header>
    <div class="band"><div class="in">
      ${found ? `<section class="card"><h2>${esc(found.term)}</h2><p style="margin-top:8px">${esc(found.meaning)}</p>
        <div class="links"><a href="${esc(glossary.source)}" target="_blank" rel="noopener">출처 보기</a></div></section>` : ''}
      <section><h2>역사, 비전, 용어 사전</h2><p class="mute" style="margin-top:8px">준비 중입니다.</p></section>
    </div></div>`;
}
