# 콕콕 (KOKKOK)

함께 정한 약속이 그대로 당일 코스가 되는 모바일 웹 서비스.
제안자가 방을 만들고 링크를 공유하면, 참여자들이 날짜·시간과 장소 후보를 고르고 "콕"(투표)하며, 결정이 끝나면 당일 타임라인 + 지도 루트가 자동으로 완성된다.

## 주요 기능

| 단계 | 화면 | 하는 일 |
|---|---|---|
| 방 만들기 | 화면 1 | 약속 이름·날짜 후보(달력 범위, 최대 14일)·닉네임 입력 → 공유 링크 복사 |
| 입장 | 화면 2 | 링크(`/r/{room_id}`)로 들어와 닉네임만 입력, 캐릭터 자동 배정 |
| 시간 정하기 | 화면 3~4 | 날짜별 `하루 종일`/`오전`/`오후`/`저녁` chip 선택 → 겹치는 시간 히트맵·추천 후보 → 제안자가 시작 시간 확정 |
| 장소 정하기 | 화면 5~7 | 시간대에 맞는 코스 칸 자동 표시 → 칸별 장소 후보 제안(장소 검색 / 링크) → 콕(칸별 복수 투표) → 제안자가 칸별 확정 |
| 당일 코스 | 화면 8 | 확정 시작 시간부터 계산한 타임라인, "지금 갈 곳" 강조, 번호 핀 + 순서 선 지도, 길찾기 링크 |

- 로그인 없이 닉네임만으로 참여 (뒤에서 Supabase 익명 계정 생성)
- 시간 확정·칸 확정·코스 편집은 제안자만 (화면 숨김 + DB RLS)

## 기술 스택

| 구분 | 사용 |
|---|---|
| 프레임워크 | Next.js 16 (App Router), React 19, TypeScript |
| 스타일 | Tailwind CSS 4 + 디자인 토큰(CSS 변수, `DESIGN.md` 11장) |
| DB · 인증 | Supabase (PostgreSQL, 익명 로그인, RLS, DB 함수) |
| 지도 · 장소 검색 | 카카오맵 JavaScript SDK(지도), 카카오 로컬 REST API(장소 검색, 서버 전용) |
| 아이콘 | lucide-react |
| 테스트 | Playwright (375px 화면 확인·스크린샷) |

## 시작하기

### 1. 설치

```bash
npm install
```

### 2. 환경 변수

`.env.example`을 `.env.local`로 복사해 값을 채운다. `.env.local`은 커밋하지 않는다.

| 이름 | 어디서 | 노출 |
|---|---|---|
| `NEXT_PUBLIC_KAKAO_JS_KEY` | 카카오 개발자 콘솔 > 앱 키 > JavaScript 키 | 브라우저 (지도 SDK) |
| `KAKAO_REST_API_KEY` | 카카오 개발자 콘솔 > 앱 키 > REST API 키 | 서버 전용 (장소 검색) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API | 브라우저 (공개용) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API | 브라우저 (공개용) |

함께 설정할 것:
- 카카오: [플랫폼 > Web]에 `http://localhost:3000`과 배포 주소 등록, [카카오맵 > 사용 설정] ON
- Supabase: Authentication > Sign In / Providers에서 **Anonymous Sign-Ins** 켜기

### 3. DB 준비

`supabase/migrations/`의 SQL 파일을 파일 이름 순서대로 Supabase 프로젝트에 적용한다 (Supabase CLI `supabase db push` 또는 SQL 편집기).

### 4. 실행

```bash
npm run dev     # 개발 서버 http://localhost:3000
npm run build   # 배포용 빌드
npm run lint    # 코드 검사
```

카카오맵 연결 확인용 테스트 페이지: `http://localhost:3000/dev/kakao`

## 폴더 구조

```
app/
  page.tsx, create-room.tsx   화면 1 방 만들기
  r/[id]/                     화면 2~8 (방 하나의 모든 단계)
  api/places/search/          카카오 장소 검색 (서버)
  dev/kakao/                  카카오맵 연결 테스트 페이지
components/                   화면 컴포넌트 (히트맵, 코스 칸, 타임라인, 지도, 바텀시트 등)
lib/                          고정 기준값(constants.ts), 타임라인·코스 계산, Supabase·카카오 연결
supabase/migrations/          DB 스키마·RLS·DB 함수
kokkok-characters/            캐릭터 SVG 12종
scripts/screenshot.mjs        375px 스크린샷 스크립트
prompts/                      AI에게 보낸 프롬프트 기록 (v1·v2·v3)
docs/
  ai-log/                     AI 작업 자동 기록 (훅)
  design-log/                 화면 디자인 수정 기록과 스크린샷
  위임로그/                    화면 단위 위임 로그
```

## 기획 문서

| 문서 | 내용 |
|---|---|
| [PRD.md](PRD.md) | 기능, 사용자 흐름, 화면 1~8, MVP 범위 |
| [DESIGN.md](DESIGN.md) | 디자인 토큰, 컴포넌트, 화면 규칙, 문구, 접근성 |
| [DB.md](DB.md) | 테이블, enum, RLS, DB 함수, 계산값 |
| [CLAUDE.md](CLAUDE.md) | AI 작업 방식 (개발 순서, 보고 형식, 언어) |

## 고른 메뉴

| 메뉴 | 어디에 썼나 | 맡은 사람 |
|---|---|---|
| Supabase DB | 방·참여자·시간·코스 칸·장소·콕 저장, 익명 로그인, RLS로 제안자만 확정 | 김은빈 |
| Next.js | 화면 1~8 (App Router), 서버에서 카카오 장소 검색 API 호출 | 김은빈 |
| 서브에이전트 · 훅 · 스킬 | 카카오 공식 문서 조사(서브에이전트), AI 작업 자동 기록(훅), 회고 요약 `/ai-retro`·디자인 수정 기록 `/design-log`(스킬) | 김은빈 |
| Claude Design | 화면 디자인 시안과 디자인 기준(`DESIGN.md`) | 김은빈 |
| Playwright QA | 375px 화면 테스트와 수정 단계별 스크린샷 (`docs/design-log/shots`) | 김은빈 |

## AI 사용 지도

| 부분 | 만든 도구 | 쓴 프롬프트 · 스킬 | 사람이 결정한 것 |
|---|---|---|---|
| 카카오맵 연결 테스트 | Claude Code + 서브에이전트 | `prompts/prompt.md` P-03~P-05 | 서버 검색 방식, 링크 후보에 장소명 함께 입력 |
| 화면 1~8 구현 | Claude Code | `/frontend-design`, `CLAUDE.md` 작업 규칙 | 화면별 테스트 후 진행, 히트맵 분모·닉네임 중복 같은 문서 결정 |
| DB · 권한 | Claude Code + Supabase | `CLAUDE.md` DB 규칙, `DB.md` | 테이블 6개, 확정은 제안자만, 칸 편집은 시간 확정 뒤 |
| 화면 디자인 수정 | Claude Code | `/frontend-design`, `prompts/prompt_v2.md`·`prompt_v3.md` | 버튼 위치·크기, 정보 위계, 문구 ("참여자" 등) |
| 새 기능 (추천 카드 · 후보 지도) | Claude Code | `prompts/prompt.md` P-18·P-21 → `prompt_v2.md` v2 | 계획을 먼저 받고 추천 조합 승인 |
| 테스트 · 기록 | Playwright 플러그인 + 훅 | `/design-log`, `/ai-retro` | 바꾼 이유는 사람이 말한 것만 기록 |

## MVP 제외 · 알려진 제약

- 제외: 정산, 채팅, 자유 시간 범위 입력, 코스 칸 기준표 사용자 설정, 장소 간 이동 시간 계산, 다크 모드, 데스크톱 전용 레이아웃
- 익명 계정은 브라우저마다 따로 생긴다. 제안자가 다른 기기·브라우저로 들어오면 일반 참여자로 인식되어 확정 권한이 없다.
