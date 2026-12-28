# 온누리 첫걸음

온누리교회 대학청년부에 처음 온 새가족과 새 리더를 돕는 반응형 웹사이트입니다. 교회 공식 사이트가 아닙니다.

사이트: https://eun-sung.github.io/onnuri-first-steps/

## 내 컴퓨터에서 열기

```bash
node tests/serve.js
```

나온 주소를 브라우저에서 엽니다. 빌드 과정은 없습니다.

## 고치기

- 내용은 `data/*.json`에 있습니다. 근거는 `docs/sources.md`에 적습니다.
- 만드는 규칙은 `AGENTS.md`에 있습니다. Claude, Codex, Antigravity가 함께 읽습니다.
- 남은 일과 Orca에서 나눠 맡기는 방법은 `docs/orchestration.md`에 있습니다.
- `.claude/skills`의 스킬 네 개는 [google-gemini/demolab](https://github.com/google-gemini/demolab)에서 가져왔습니다(Apache 2.0).
