// 이 휴대폰에만 저장합니다. 서버로 보내는 값은 없습니다.
const KEY = 'onnuri-first-steps';

// 저장된 값이 깨졌거나 모르는 값이면 기본값으로 돌아갑니다.
const fields = {
  role: { initial: null, ok: v => v === 'newcomer' || v === 'leader' },   // 사용자 구분
  communityId: { initial: null, ok: v => typeof v === 'string' && v !== '' }, // 내 공동체
  weeksDone: {                                                            // 마친 주차, 예: [1, 2]
    initial: [],
    ok: v => Array.isArray(v) && v.every(n => Number.isInteger(n) && n >= 1 && n <= 7),
  },
  communitiesView: { initial: {}, ok: v => v !== null && typeof v === 'object' && !Array.isArray(v) },
};

function read() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* 저장을 막아 둔 브라우저 */ }
  return Object.fromEntries(Object.entries(fields).map(([name, { initial, ok }]) =>
    [name, ok(saved[name]) ? saved[name] : initial]));
}

let state = read();
// 다른 탭에서 바꾼 값을 덮어쓰지 않도록 맞춥니다.
addEventListener('storage', e => { if (e.key === KEY || e.key === null) state = read(); });

export const get = name => structuredClone(state[name]);

// null을 넣으면 지웁니다.
export function set(name, value) {
  if (!(name in fields)) throw new Error(`store.js에 없는 값입니다: ${name}`);
  if (value === null) value = fields[name].initial;
  else if (!fields[name].ok(value)) throw new Error(`${name}에 넣을 수 없는 값입니다`);
  state = { ...state, [name]: structuredClone(value) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 이번에 여는 동안만 유지 */ }
}
