---
name: design-log
description: 화면 디자인 수정 과정을 단계별로 기록한다. 바뀐 화면 파일을 확인하고 375px 스크린샷을 찍어 docs/design-log/<화면번호-화면이름>.md 에 "무엇을·왜 바꿨나, 근거 문서, 스크린샷"을 추가한다. 화면 UI를 눈에 띄게 바꾼 작업을 마쳤을 때, 사용자가 /design-log 를 입력하거나 "이 단계 기록해줘"라고 할 때 사용.
argument-hint: "[화면번호] [바꾼 이유]"
---

# /design-log — 화면 디자인 수정 기록

화면을 바꿀 때마다 "무엇을, 왜 바꿨는지"와 그 시점의 스크린샷을 남겨, 나중에 수정 과정을 버전별로 볼 수 있게 한다.

인자: `$ARGUMENTS` (비어 있어도 된다)

## 지켜야 할 규칙

- **"왜 바꿨나"는 사용자가 말한 이유만 적는다.** 대화나 인자에 이유가 없으면 추측해서 채우지 말고, 기록하기 전에 먼저 묻는다.
- 이번 수정에서 DESIGN.md의 `[확인 필요]` 항목을 정했다면 기록에 `[확인 필요 결정]` 줄로 따로 표시한다.
- 스크린샷은 이 스킬을 실행할 때만 찍는다. 파일을 고칠 때마다 찍지 않는다.
- `docs/ai-log/` 는 건드리지 않는다 (훅이 따로 관리).

## 화면 번호와 이름 (PRD.md 7장 기준)

| 번호 | 기록 파일 | 주요 파일 | 스크린샷 조건 |
|---|---|---|---|
| 1 | `화면1-방만들기.md` | `app/page.tsx`, `app/create-room.tsx` | 주소 `/` |
| 2 | `화면2-링크로입장.md` | `app/r/[id]/room-view.tsx`(입장 폼), `participant-list`, `character-sheet`, `stage-indicator` | 참여 전 화면. 세션 없이 열림 |
| 3 | `화면3-가능한시간선택.md` | `availability-picker`, `stage-lock` | 시간 정하기 단계 |
| 4 | `화면4-겹치는시간확인.md` | `time-heatmap` | 시간 정하기 단계, 제안자 세션 |
| 5 | `화면5-코스칸.md` | `course-board` | 장소 정하기 단계 |
| 6 | `화면6-후보추가.md` | `propose-sheet`, `place-card` | 장소 정하기 단계 (첫 칸의 제안 시트를 열어 찍음) |
| 7 | `화면7-투표및칸별확정.md` | `place-card`, `course-board` | 장소 정하기 단계, 후보가 있을 때 |
| 8 | `화면8-타임라인지도.md` | `day-timeline`, `course-map` | 당일 코스 단계 |

공통 파일(`app/globals.css`, `button`, `bottom-bar`, `bottom-sheet`, `toast`, `character-sticker`, `app/layout.tsx`)이 바뀌면 어느 화면을 기록할지 사용자에게 묻는다.

## 진행 순서

### ① 바뀐 화면 파일 확인

```bash
git status --porcelain -uall -- app components
git diff -- app components
```

- `app/dev/`, `app/api/` 는 화면 파일이 아니다.
- 위 표로 화면 번호를 정한다. 여러 화면에 걸치거나 애매하면 사용자에게 묻는다.
- 바뀐 화면 파일이 없으면 "기록할 화면 변경이 없어요"라고 알리고 멈춘다. (사용자가 지금 상태를 기준 화면으로 남기고 싶다고 하면 진행한다)

### ② 바꾼 내용과 이유 정리

- **무엇을 바꿨나**: diff를 보고 사용자가 알아볼 말로 짧게 (예: "시간 chip 여백을 상하 8px·좌우 12px로")
- **왜 바꿨나**: 사용자가 말한 이유를 그대로 옮긴다. 없으면 여기서 묻고 답을 기다린다.
- **근거 문서**: 관련 PRD.md / DESIGN.md 장 번호 (예: DESIGN 7-2, PRD 7-2). 이번에 문서도 고쳤다면 그것도 적는다.
- **[확인 필요 결정]**: 이번 수정으로 DESIGN.md의 `[확인 필요]` 항목을 정했는지 `git diff -- DESIGN.md`로 확인한다.

### ③ 스크린샷 찍기

개발 서버(`npm run dev`, http://localhost:3000)가 켜져 있어야 한다. 방법은 두 가지이고 **기본은 A**다.

#### A. 스크립트 (기본)

매번 같은 조건으로 찍혀 단계끼리 비교하기 좋다.

```bash
node scripts/screenshot.mjs --screen <번호> [--url /r/<방id>]
```

- 화면 1은 `--url` 없이 된다. 화면 2~8은 그 단계에 있는 방 주소가 필요하다. 모르면 사용자에게 묻는다.
- "개발 서버를 켜주세요"가 나오면 사용자에게 `npm run dev`를 부탁하고 기다린다.
- "저장된 세션이 없어요"가 나오면 사용자에게 다음을 직접 실행해 달라고 안내한다 (브라우저 창이 열린다):
  `! node scripts/screenshot.mjs --login --url /r/<방id>`
- 출력된 마지막 줄이 저장된 파일 경로다 (예: `docs/design-log/shots/화면4_20261201_01.png`).

#### B. playwright 플러그인 (보조)

다음 중 하나일 때만 쓴다.
- 스크립트가 가지 못하는 화면 상태다 (오류 문구, 캐릭터 시트, 확정 시트, 투표자 시트, 특정 칸·후보를 펼친 상태 등). 스크립트가 가는 상태는 화면 4 `겹치는 시간` 탭, 화면 6 첫 칸 제안 시트, 화면 8 지도뿐이다.
- 사용자가 "이 상태로 찍어줘"처럼 특정 상태를 요청했다.
- 스크립트가 실패했고 원인이 화면 상태 진입이다 (서버 꺼짐·세션 없음은 B로 우회하지 말고 A의 안내를 따른다).

순서 (도구 이름은 `mcp__plugin_playwright_playwright__*`):
1. 파일 이름을 먼저 받는다. 이름 규칙을 A와 같게 맞추기 위해서다.
   `node scripts/screenshot.mjs --screen <번호> --next-name` → 예: `docs/design-log/shots/화면7_20261201_02.png`
2. 화면 크기를 스크립트와 같게 맞춘다 — 375 × 812, **2배 해상도**. 플러그인 브라우저는 기본 배율이 1이라 `browser_resize`만 쓰면 375px 이미지가 되므로, `browser_run_code_unsafe`로 배율까지 바꾼다:
   ```js
   async (page) => {
     const cdp = await page.context().newCDPSession(page);
     await cdp.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
   }
   ```
   (같은 코드 안에서 `page.goto`와 조작까지 이어서 해도 된다. 결과 이미지는 750px 폭이어야 한다)
3. `browser_navigate` 로 화면 주소를 연다. `browser_snapshot` 으로 화면을 읽고 `browser_click` / `browser_type` 등으로 원하는 상태까지 조작한다.
   - 플러그인 브라우저는 `.playwright-profile` 세션을 쓰지 않는다. 제안자 화면이 필요하면 플러그인 브라우저에서 방을 만들거나 들어가 둔다. 이때 생기는 데이터는 사용자의 개발 DB에 남으니, 새 방·참여자를 만들기 전에 사용자에게 알린다.
   - 입력이 필요한 상태(빈칸 오류 등)는 화면 동작만 하고, 실제로 방을 만들거나 콕하는 등 데이터를 바꾸는 버튼은 사용자가 원할 때만 누른다.
4. 개발 모드 "N" 버튼을 숨긴다 — `browser_evaluate`:
   `() => { const s = document.createElement('style'); s.textContent = 'nextjs-portal{display:none!important}'; document.head.appendChild(s); }`
5. `browser_take_screenshot` — `filename`: 1번에서 받은 경로, `fullPage`: true, `scale`: "device" (스크립트와 같은 2배 해상도)
   - 시트처럼 화면에 떠 있는 요소가 있으면 `fullPage` 대신 화면 그대로(`fullPage` 생략) 찍는다.
6. 저장된 파일을 Read로 열어 의도한 상태가 찍혔는지 확인한다. 아니면 지우고 다시 찍는다.
7. 다 쓰면 `browser_close`.

B로 찍었으면 ④의 기록에 **찍은 방법** 줄을 꼭 남긴다.

### ④ 기록 파일에 단계 추가

`docs/design-log/<화면번호-화면이름>.md` 에 추가한다. 파일이 없으면 `# 화면N · 화면이름 디자인 기록` 제목과 함께 만든다.
단계 번호 N은 그 파일의 마지막 `## 단계` 번호 + 1. 날짜는 한국 시간(YYYY-MM-DD).

```markdown
## 단계 N · YYYY-MM-DD

- **무엇을 바꿨나**: …
- **왜 바꿨나**: (사용자가 말한 이유)
- **근거 문서**: DESIGN 7-2, PRD 7-2
- **[확인 필요 결정]**: DESIGN 12장 #6 `하루 종일` chip 처리 → 전체 선택 바로가기   ← 해당할 때만
- **바뀐 파일**: `components/availability-picker.tsx`
- **찍은 방법**: playwright 플러그인 — 빈칸으로 "약속 만들기"를 누른 오류 상태   ← B로 찍었을 때만
- **스크린샷**: ![화면4 단계 N](shots/화면4_20261201_01.png)
```

스크린샷 링크는 기록 파일 기준 상대 경로(`shots/...`)로 쓴다.

### ⑤ 마무리 보고

기록한 파일 경로, 단계 번호, 스크린샷 경로를 알려준다. 커밋은 사용자가 요청할 때만 한다.
