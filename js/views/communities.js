// 공동체 찾기. reference/onnuri-communities.html의 동작을 옮겼습니다.
export const title = '공동체';

const kinds = ['전체', '대학부', '청년부', '캠퍼스'];
const sorts = ['시간순', '장소순'];
const days = ['토요일', '일요일'];

const keyOf = s => `${s.day} ${s.time}`;
const byTime = (a, b) => days.indexOf(a.day) - days.indexOf(b.day) || a.time.localeCompare(b.time);
const idOf = (c, slot) => `${c.id}-${slot.replace(/\D/g, '')}`;

// 다른 탭에 다녀와도 고른 시간과 펼친 줄을 유지합니다.
const st = { slot: '', open: '' };

export async function render(el, app) {
  const { esc, store, flag, warn } = app;
  const [all, site] = await Promise.all([app.load('communities'), app.load('site')]);
  const list = all.filter(app.visible);
  const slots = [...new Map(list.flatMap(c => c.services).sort(byTime).map(s => [keyOf(s), s])).keys()];
  const at = slot => list.filter(c => c.services.some(s => keyOf(s) === slot));
  const busiest = slots.reduce((a, b) => at(b).length > at(a).length ? b : a);
  const areas = [...new Set([...site.areaOrder, ...list.map(c => c.area)])];

  const saved = store.get('communitiesView');
  st.kind = kinds.includes(saved.kind) ? saved.kind : kinds[0];
  st.sort = sorts.includes(saved.sort) ? saved.sort : sorts[0];

  el.innerHTML = `
    <header class="band top"><div class="in">
      <h1 tabindex="-1">온누리교회 대학청년 공동체 ${list.length}곳</h1>
      <p class="lead">${esc(busiest)}에 ${at(busiest).length}곳으로 가장 많습니다. 시간이나 이름을 눌러 찾아보세요.</p>
      <div class="seg" id="kinds" role="group" aria-label="구분"></div>
      <div class="rail" id="rail" style="--slots:${slots.length}"></div>
    </div></header>
    <div class="band"><div class="in">
      <div class="bar">
        <h2 id="scope" tabindex="-1"><span id="count" aria-live="polite"></span><button class="reset" id="reset" hidden>전체 보기</button></h2>
        <div class="seg" id="sorts" role="group" aria-label="목록 순서"></div>
      </div>
      <div id="list" style="padding-top:8px"></div>
    </div></div>
    <footer class="band end"><div class="in">
      <p>${esc(site.communitiesNote)}</p>
      <p>출처: ${esc(site.communitiesSource.text)} <a href="${esc(site.communitiesSource.url)}" target="_blank" rel="noopener">홈페이지 보기</a></p>
      <p>${esc(site.checkedAt)} 확인. ${esc(site.disclaimer)}</p>
    </div></footer>`;
  const $ = id => el.querySelector(`#${CSS.escape(id)}`);
  const inKind = c => st.kind === '전체' || c.group === st.kind;

  // 로고 사용 허락을 받으면 데이터에 "logo": "그림 경로"를 넣습니다. 없으면 이름 글자를 씁니다.
  const logo = c => c.logo
    ? `<i class="logo" aria-hidden="true" style="background-image:url('${esc(encodeURI(c.logo))}')"></i>`
    : `<i class="logo${/^[가-힣]{3,}$/.test(c.mark) ? ' two' : ''}" aria-hidden="true">${esc(c.mark)}</i>`;

  const segment = (id, items, current) => items.map((x, i) =>
    `<button id="${id}-${i}" data-v="${x}" aria-pressed="${x === current}">${x}${
      id === 'kinds' ? ` ${list.filter(c => x === '전체' || c.group === x).length}` : ''}</button>`).join('');

  const rail = () => slots.map(slot => {
    const [day, time] = slot.split(' ');
    const here = at(slot);
    return `<div class="col"><div class="stack">${here.map(c =>
      `<button data-c="${esc(c.id)}" data-s="${slot}" id="g-${idOf(c, slot)}" title="${esc(c.name)}" aria-label="${esc(c.name)}, ${slot}, 상세 열기" aria-expanded="${st.open === idOf(c, slot)}"${inKind(c) ? '' : ' disabled'}>${logo(c)}</button>`).join('')}</div>
      <button class="time" data-slot="${slot}" id="t-${slots.indexOf(slot)}" aria-pressed="${st.slot === slot}" aria-label="${slot} 예배 ${here.filter(inKind).length}곳만 보기"><b>${day[0]} ${time}</b><span>${here.filter(inKind).length}곳</span></button></div>`;
  }).join('');

  function row(c, slot) {
    const timed = st.sort === '시간순';
    const id = idOf(c, slot);
    const mine = store.get('communityId') === c.id;
    const nth = c.services.length > 1 && timed ? `<span class="part">${c.services.findIndex(s => keyOf(s) === slot) + 1}부</span>` : '';
    const when = c.services.map((s, i, a) => i && a[i - 1].day === s.day ? s.time : `${s.day[0]} ${s.time}`).join(', ');
    const lead = timed ? c.area : st.slot ? `${st.slot[0]} ${st.slot.split(' ')[1]}` : when;
    const about = esc(c.about).replace('순모임', app.termLink('순', '순모임'));
    return `<details class="fold place" data-id="${id}" id="r-${id}"${st.open === id ? ' open' : ''}>
      <summary>${logo(c)}<span class="name"><b>${esc(c.name)}</b>${c.nameKo ? `<span class="ko">${esc(c.nameKo)}</span>` : ''}${nth}${mine ? '<span class="mine">내 공동체</span>' : ''}</span>
        <span class="val"><b>${esc(lead)}</b>${esc(c.place)}</span><span class="act">${flag(c)}<span class="more"></span></span></summary>
      <div class="body"><p>${about}</p>
        <dl class="facts"><dt>시간</dt><dd>${c.services.map(keyOf).map(esc).join(', ')}</dd>
          <dt>장소</dt><dd>${esc(c.area)} ${esc(c.place)}${c.address ? `<br>${esc(c.address)}` : ''}</dd>
          ${c.whoCanJoin ? `<dt>참여</dt><dd>${esc(c.whoCanJoin)}</dd>` : ''}</dl>
        ${warn(c)}
        <div class="links"><a href="https://map.naver.com/p/search/${encodeURIComponent(c.mapQuery)}" target="_blank" rel="noopener">네이버 지도</a>${
          c.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('')}</div>
        <button class="btn quiet" data-save="${esc(c.id)}" id="s-${id}">${mine ? '내 공동체에서 빼기' : '내 공동체로 저장'}</button>
      </div></details>`;
  }

  function rows() {
    const shown = list.filter(c => inKind(c) && (!st.slot || c.services.some(s => keyOf(s) === st.slot)));
    const groups = st.sort === '시간순'
      ? slots.filter(s => !st.slot || s === st.slot).map(s => [s, shown.filter(c => at(s).includes(c)).map(c => row(c, s))])
      : areas.map(a => [a, shown.filter(c => c.area === a).sort((x, y) => byTime(x.services[0], y.services[0]))
        .map(c => row(c, st.slot || keyOf(c.services[0])))]);
    $('list').innerHTML = groups.filter(([, x]) => x.length).map(([name, x]) =>
      `<section class="group"><h3>${esc(name)}<small>${x.length}곳</small></h3><div>${x.join('')}</div></section>`).join('')
      || '<p style="margin-top:28px">이 시간에는 해당 구분의 예배가 없습니다. 전체 보기를 눌러 다시 고르세요.</p>';
    const scope = [st.slot, st.kind !== '전체' && st.kind].filter(Boolean).join(', ') || '전체';
    $('count').textContent = `${scope} ${shown.length}곳`;
    $('reset').hidden = scope === '전체';
  }

  function update() {
    const focused = document.activeElement?.id;
    $('kinds').innerHTML = segment('kinds', kinds, st.kind);
    $('sorts').innerHTML = segment('sorts', sorts, st.sort);
    $('rail').innerHTML = rail();
    rows();
    if (focused && el.contains(document.activeElement) === false) $(focused)?.focus({ preventScroll: true });
    store.set('communitiesView', { kind: st.kind, sort: st.sort });
  }

  const scroll = (target, block) => target?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block });
  const pick = (id, name) => $(id).addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button) { st[name] = button.dataset.v; st.open = ''; update(); }
  });
  pick('kinds', 'kind');
  pick('sorts', 'sort');

  $('reset').addEventListener('click', () => {
    st.kind = '전체'; st.slot = ''; st.open = '';
    update();
    $('scope').focus({ preventScroll: true });
  });

  $('rail').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const { slot, c: id, s } = button.dataset;
    if (slot) {
      st.slot = st.slot === slot ? '' : slot;
      st.open = '';
      update();
      if (st.slot) scroll($('scope'), 'nearest');
      return;
    }
    const c = list.find(x => x.id === id);
    if (st.slot !== s) st.slot = '';
    st.open = idOf(c, st.sort === '시간순' ? s : st.slot || keyOf(c.services[0]));
    update();
    const opened = $('list').querySelector('details[open]');
    opened?.querySelector('summary').focus({ preventScroll: true });
    scroll(opened, 'center');
  });

  $('list').addEventListener('click', e => {
    const id = e.target.closest('[data-save]')?.dataset.save;
    if (!id) return;
    store.set('communityId', store.get('communityId') === id ? null : id);
    update();
  });

  // 한 번에 한 줄만 펼칩니다. toggle은 위로 전달되지 않아 capture로 받습니다.
  $('list').addEventListener('toggle', e => {
    const d = e.target;
    if (d.open) {
      st.open = d.dataset.id;
      for (const other of $('list').querySelectorAll('details[open]')) if (other !== d) other.open = false;
    } else if (st.open === d.dataset.id) st.open = '';
    for (const b of $('rail').querySelectorAll('[data-c]')) b.setAttribute('aria-expanded', `g-${st.open}` === b.id);
  }, true);

  update();
}
