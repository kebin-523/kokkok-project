# DESIGN.md — 콕콕 (KOKKOK)

> 이 문서는 AI 코딩 도구가 콕콕의 화면을 만들 때 따라야 하는 디자인 규칙이다.
> 기능 정의는 `PRD.md`를 따르고, 화면의 모양과 문구는 이 문서를 따른다.
> 두 문서가 충돌하면 기능은 PRD.md, 시각 규칙은 DESIGN.md를 우선한다.
> `[확인 필요]` 표시는 아직 검증되지 않은 항목이다. 임의로 값을 추측해 채우지 말고 그대로 두거나 사용자에게 묻는다.

| 항목 | 내용 |
|---|---|
| 문서 버전 | v0.5 (체크 뱃지 크기를 기존 규칙에 맞춤) |
| 작성일 | 2026-11-30 |
| 기준 문서 | PRD.md v0.5 |
| 대상 | AI 코딩 도구 (Claude Code 등) |
| 기술 스택 | Next.js, Supabase |

---

## 0. 반드시 지킬 규칙 (요약)

1. 색상·간격·모서리·그림자 값은 코드에 직접 쓰지 않는다. 반드시 1~5장의 CSS 변수(토큰)를 참조한다.
2. 모바일 웹 우선. 콘텐츠 최대 폭 480px, 데스크톱에서는 화면 가운데 정렬.
3. 글꼴은 SUIT 하나만 쓴다.
4. 아이콘은 Lucide만 쓴다. 다른 아이콘 세트를 섞거나 SVG 아이콘을 직접 그리지 않는다.
5. 라이트 모드만 만든다. 다크 모드 스타일은 작성하지 않는다.
6. 화면 문구는 친근한 해요체. 버튼만 짧은 명사형/동사형("확정하기")을 쓴다.
7. 상태(선택됨, 비활성, 지금 갈 곳 등)를 색만으로 구분하지 않는다. 아이콘·텍스트·굵기 중 하나를 함께 쓴다.
8. 터치 영역은 최소 44×44px.
9. 이 문서에 없는 새 컴포넌트가 필요하면 기존 토큰만 조합해서 만들고, 새 색상이나 새 크기 값을 만들지 않는다.
10. 사용자 캐릭터는 지정된 SVG 세트(12개)만 쓴다. 캐릭터를 새로 그리거나, 변형하거나, 다른 일러스트로 대체하지 않는다. (2-5장, 7-9장)

---

## 1. 브랜드

| 항목 | 내용 |
|---|---|
| 서비스명 | 콕콕 (KOKKOK) |
| 슬로건 | 콕콕 찍으면, 그날의 코스가 완성돼요 |
| 무드 | 밝고 경쾌한 · 친근한 |
| 핵심 장면 | 함께 고른 장소가 지도 위에 핀으로 "콕콕" 찍히며 코스가 완성되는 순간 |
| UI 컨셉 | **콕 스티커** — 참여자마다 캐릭터 스티커가 있고, 장소를 제안하거나 투표할 때 내 캐릭터가 카드 위에 "콕" 찍힌다 |

무드 적용 원칙
- 흰 배경 위에 퍼플 메인 컬러를 포인트로 쓴다. 화면 전체를 퍼플로 덮지 않는다.
- 둥근 모서리, 넉넉한 여백으로 가볍고 부드러운 인상을 만든다.
- 장식용 일러스트·그라데이션은 MVP에서 쓰지 않는다. **예외: 사용자 캐릭터 스티커(7-9장)** 만 일러스트로 허용한다.
- 역할 분리: UI(버튼, 선택 상태, 핀, 히트맵)는 퍼플, 사람(캐릭터)은 캐릭터 6색. 두 팔레트를 섞어 쓰지 않는다.

---

## 2. 색상

### 2-1. 메인 컬러 (Purple)

| 토큰 | 값 | 주요 용도 |
|---|---|---|
| `--purple-50` | `#F5F3FF` | 선택된 chip 배경, 강조 영역 옅은 배경 |
| `--purple-100` | `#EBE5FF` | 히트맵 1단계 |
| `--purple-200` | `#D6CBFF` | 히트맵 2단계, 선택 테두리 |
| `--purple-300` | `#B9A6FF` | 히트맵 3단계 |
| `--purple-400` | `#9B7FFF` | 히트맵 4단계 |
| `--purple-500` | `#7C5CFA` | 브랜드 대표색. 지도 핀, 경로선, 포커스 테두리, 아이콘 포인트 |
| `--purple-600` | `#6A45F0` | 메인 버튼 배경, "지금 갈 곳" 카드 배경, 히트맵 최대 단계 |
| `--purple-700` | `#5B35D9` | 메인 버튼 눌림(pressed) 상태 |

> `--purple-500` 위에는 흰 글자(4.4:1)도 진한 글자(3.76:1)도 본문 기준(4.5:1)에 미달한다. 그래서 `--purple-500`은 글자가 올라가지 않는 곳(핀, 선, 테두리, 아이콘)에만 쓴다.
> 흰 글자를 올리는 배경은 반드시 `--purple-600` 이상을 쓴다. (`#6A45F0` + 흰 글자 = 5.64:1)
> 진한 글자(`--gray-900`)는 `--purple-400` 이하 배경에만 올린다. (`#9B7FFF` + `#191F28` = 5.42:1)

### 2-2. 중립 컬러 (Gray)

| 토큰 | 값 | 용도 |
|---|---|---|
| `--gray-900` | `#191F28` | 기본 텍스트, 제목 |
| `--gray-700` | `#4E5968` | 보조 텍스트 |
| `--gray-500` | `#6B7684` | 캡션, 안내 문구 (흰 배경 대비 4.62:1) |
| `--gray-300` | `#B0B8C1` | 비활성 텍스트·아이콘 |
| `--gray-200` | `#E5E8EB` | 테두리, 구분선 |
| `--gray-100` | `#F2F4F6` | 비활성 배경, 히트맵 0명 |
| `--gray-50` | `#F9FAFB` | 페이지 배경 |
| `--white` | `#FFFFFF` | 카드·시트 배경 |

### 2-3. 의미 컬러 (Semantic)

| 토큰 | 값 | 용도 |
|---|---|---|
| `--color-success` | `#16804A` | 확정 완료 표시 |
| `--color-error` | `#D93A3F` | 오류 메시지, 입력 오류 테두리 |

### 2-4. 역할 토큰 (컴포넌트에서는 이 이름을 우선 사용)

| 토큰 | 참조 값 |
|---|---|
| `--color-bg-page` | `--gray-50` |
| `--color-bg-surface` | `--white` |
| `--color-bg-disabled` | `--gray-100` |
| `--color-text-primary` | `--gray-900` |
| `--color-text-secondary` | `--gray-700` |
| `--color-text-tertiary` | `--gray-500` |
| `--color-text-disabled` | `--gray-300` |
| `--color-text-on-primary` | `--white` |
| `--color-border` | `--gray-200` |
| `--color-primary` | `--purple-600` |
| `--color-primary-pressed` | `--purple-700` |
| `--color-primary-subtle` | `--purple-50` |
| `--color-brand` | `--purple-500` |

### 2-5. 캐릭터 컬러 (사용자 캐릭터 전용)

캐릭터 도형에만 쓴다. 버튼·배경·텍스트 등 UI에는 쓰지 않는다. UI 퍼플과 헷갈리지 않도록 퍼플 계열은 넣지 않았다.

| 토큰 | 값 | 색 이름 |
|---|---|---|
| `--char-red` | `#F25C54` | 빨강 |
| `--char-orange` | `#FF9F43` | 주황 |
| `--char-yellow` | `#FFD23F` | 노랑 |
| `--char-green` | `#3DBE6E` | 초록 |
| `--char-sky` | `#4CB8F5` | 하늘 |
| `--char-pink` | `#FF8FC0` | 핑크 |
| `--char-bg` | `--gray-900` | 원형 틀 배경 |
| `--char-face` | `--gray-900` | 눈 |
| `--char-highlight` | `--white` | 눈 하이라이트 점 |

> 눈(`#191F28`)과 캐릭터 6색의 대비는 모두 5:1 이상이다. (가장 낮은 빨강 5.07:1)
> 6색 모두 흰 글자를 올리면 대비가 부족하다. 캐릭터 색 위에는 글자를 올리지 않는다.

---

## 3. 타이포그래피

- 글꼴: **SUIT** (단일 사용)
- 대체 글꼴: `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`
- 웹 폰트 불러오는 주소: `[확인 필요]` SUIT 공식 배포처에서 최신 CDN 주소를 확인해 넣는다. AI가 주소를 추측해 넣지 않는다.
- 시간·인원 숫자: `font-variant-numeric: tabular-nums;` 적용 (숫자 폭을 일정하게 맞춰 시간이 흔들리지 않게). SUIT의 지원 여부는 `[확인 필요]`.

| 토큰 | 크기 / 줄높이 | 굵기 | 용도 |
|---|---|---|---|
| `--text-display` | 28px / 36px | 700 | 방 이름(약속 이름) |
| `--text-title1` | 22px / 30px | 700 | 화면 제목 |
| `--text-title2` | 18px / 26px | 600 | 섹션 제목, 코스 칸 이름 |
| `--text-body1` | 16px / 24px | 400 | 기본 본문, 입력창, 버튼 (버튼은 600) |
| `--text-body2` | 14px / 20px | 400 | 장소 주소, 보조 설명, chip |
| `--text-caption` | 12px / 16px | 500 | 제안자 닉네임, 투표 수, 뱃지 |

- 입력창(input) 글자 크기는 16px 미만으로 줄이지 않는다. (iOS Safari에서 16px 미만이면 입력 시 화면이 자동 확대됨)
- 한 화면에 쓰는 크기 단계는 4개 이하로 유지한다.

---

## 4. 간격 · 레이아웃

### 4-1. 간격 토큰 (4px 단위)

| 토큰 | 값 |
|---|---|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 20px |
| `--space-6` | 24px |
| `--space-8` | 32px |
| `--space-10` | 40px |

### 4-2. 레이아웃

| 항목 | 값 |
|---|---|
| 디자인 기준 폭 | 375px |
| 콘텐츠 최대 폭 | 480px (`margin: 0 auto`로 가운데 정렬) |
| 좌우 여백 | `--space-5` (20px) |
| 섹션 간격 | `--space-8` (32px) |
| 카드 사이 간격 | `--space-3` (12px) |
| 카드 내부 여백 | `--space-4` (16px) |
| 하단 고정 버튼 영역 | 높이 52px 버튼 + 위아래 `--space-3`, iOS 홈 바 영역(`env(safe-area-inset-bottom)`) 추가 |

- 데스크톱(481px 이상)에서는 480px 폭 영역 바깥을 `--color-bg-page`로 채운다. 별도의 데스크톱 전용 레이아웃은 만들지 않는다.

---

## 5. 모서리 · 그림자 · 모션

### 5-1. 모서리

| 토큰 | 값 | 용도 |
|---|---|---|
| `--radius-sm` | 8px | 입력창 내부 요소, 작은 뱃지 |
| `--radius-md` | 12px | 버튼, 입력창 |
| `--radius-lg` | 16px | 카드, 코스 칸, 바텀시트 상단 |
| `--radius-full` | 9999px | chip, 뱃지, 아바타 (알약형) |

### 5-2. 그림자

| 토큰 | 값 | 용도 |
|---|---|---|
| `--shadow-card` | `0 1px 3px rgba(25, 31, 40, 0.08)` | 카드 기본 |
| `--shadow-float` | `0 4px 16px rgba(25, 31, 40, 0.12)` | 하단 고정 버튼 영역, 토스트, 바텀시트 |

### 5-3. 모션

| 토큰 | 값 | 용도 |
|---|---|---|
| `--duration-fast` | 120ms | 버튼 눌림, chip 선택 |
| `--duration-base` | 200ms | 접어둔 칸 펼치기, 토스트 등장 |
| `--duration-stamp` | 280ms | 캐릭터 "콕" 찍힘 (7-11장) |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | 공통 |
| `--ease-stamp` | `cubic-bezier(0.3, 0, 0.2, 1.3)` | "콕" 찍힘 (끝에서 살짝 눌렸다 돌아오는 느낌) |

- `prefers-reduced-motion: reduce` 환경에서는 애니메이션을 끈다.

---

## 6. 아이콘

- 세트: **Lucide** (`lucide-react`)
- 기본 크기 20px, 선 굵기 2, 색은 `currentColor`(주변 글자색을 따름)
- 작은 위치(캡션 옆)는 16px

| 의미 | Lucide 아이콘 |
|---|---|
| 장소 / 지도 핀 | `MapPin` |
| 시간 | `Clock` |
| 날짜 | `Calendar` |
| 링크 복사 · 공유 | `Link`, `Share2` |
| 참여자 | `Users` |
| 확정됨 | `CircleCheck` |
| 잠긴 단계 | `Lock` |
| 칸 추가 / 삭제 | `Plus`, `Trash2` |
| 순서 변경 | `GripVertical` (순서 바꾸기 모드 열기), `ArrowUp`·`ArrowDown` (한 칸 위·아래로 · 2026-12-01 추가) |
| 펼치기 / 접기 | `ChevronDown`, `ChevronUp` |
| 길찾기 | `Navigation` |
| 검색 | `Search` |

> 투표는 아이콘 대신 "콕" 버튼과 캐릭터 스티커로 표현한다. (7-10장) 하트 아이콘은 쓰지 않는다.
> 캐릭터는 아이콘이 아니므로 Lucide 규칙과 별개로 7-9장을 따른다.

---

## 7. 컴포넌트

### 7-1. Button

| 변형 | 배경 | 글자 | 용도 |
|---|---|---|---|
| Primary | `--color-primary` | `--color-text-on-primary` | 화면의 핵심 행동 1개 (만들기, 확정하기) |
| Secondary | `--color-primary-subtle` | `--color-primary` | 보조 행동 (링크 복사) |
| Ghost | 투명 | `--color-text-secondary` | 덜 중요한 행동 (취소, 칸 추가) |

| 크기 | 높이 | 글자 |
|---|---|---|
| L | 52px | `--text-body1` 600 |
| M | 44px | `--text-body2` 600 |

| 상태 | 표현 |
|---|---|
| Pressed | Primary는 `--color-primary-pressed`, 그 외는 배경 한 단계 진하게 |
| Disabled | 배경 `--color-bg-disabled`, 글자 `--color-text-disabled`, 클릭 불가 |
| Loading | 글자 대신 작은 로딩 표시, 클릭 불가, 버튼 폭 유지 |

- 모서리 `--radius-md`. 한 화면에 Primary 버튼은 1개만.
- 화면 하단 고정 버튼은 L 크기, 좌우 꽉 채움.

### 7-2. Chip (시간 선택 · 화면 3)

- 모양: 알약형 `--radius-full`, 여백 상하 `--space-2`·좌우 `--space-3`(보이는 높이 약 38px, 누르는 영역은 44px로 넓힘), chip 사이 간격 `--space-1`, 글자 `--text-body2` 500 (2026-12-01 변경: 375px 폭에서 4개가 모두 선택돼도 한 줄에 들어가게)
- 복수 선택 가능 (토글)

| 상태 | 배경 | 테두리 | 글자 | 추가 표시 |
|---|---|---|---|---|
| 기본 | `--white` | `--color-border` | `--color-text-secondary` | 없음 |
| 선택됨 | `--color-primary-subtle` | `--purple-500` | `--color-primary` (600) | 앞에 `Check` 아이콘 16px |
| 비활성 | `--color-bg-disabled` | 없음 | `--color-text-disabled` | 없음 |

- 순서 고정: `하루 종일` `오전` `오후` `저녁`
- chip 아래 캡션으로 시간 범위 표시: 오전 10–13시 / 오후 13–18시 / 저녁 18–22시
- `하루 종일`은 오전·오후·저녁 **전체 선택 바로가기**다. 누르면 셋 다 선택(이미 셋 다면 셋 다 해제)되고, 셋을 따로 다 고르면 `하루 종일`도 선택 표시된다 (2026-12-01 결정)

### 7-3. Input / 장소 검색 (화면 1, 2, 6)

- 높이 52px, `--radius-md`, 테두리 `--color-border`, 글자 `--text-body1`
- 포커스: 테두리 `--purple-500` 2px
- 오류: 테두리 `--color-error`, 아래에 `--text-caption` 오류 문구
- 장소 검색창은 왼쪽에 `Search` 아이콘. 결과는 입력창 아래 목록으로 표시하고 각 항목에 장소명(`--text-body1` 600) + 주소(`--text-body2`, `--color-text-tertiary`)
- 결과 항목 주소는 도로명 주소(`road_address_name`)를 우선 쓰고, 없으면 지번 주소(`address_name`)를 쓴다 (결정 · 2026-12-01 API 확인)

### 7-4. PlaceCard (장소 후보 카드 · 화면 6, 7)

```
┌──────────────────────────────────┐
│ (●) 장소명 (title2)               │  ← (●) 제안자 캐릭터 M
│     주소 (body2, tertiary)         │
│                                  │
│ (●)(●)(●)(●) +2   5명      [ 콕 ] │  ← 투표자 스티커 S + 인원 + 콕 버튼
└──────────────────────────────────┘
```

- 배경 `--color-bg-surface`, `--radius-lg`, `--shadow-card`, 내부 여백 `--space-4`
- 왼쪽 위: 제안자 캐릭터(M 32px). 닉네임 텍스트는 표시하지 않는다. 캐릭터를 누르면 닉네임 말풍선 표시 (7-9장)
- 하단 왼쪽: 투표자 스티커 줄(7-9장 "겹쳐 놓기") + 투표 인원 숫자(`--text-caption`, tabular-nums). 0명이면 "아직 콕한 사람이 없어요" (`--text-caption`, `--color-text-tertiary`)
- 하단 오른쪽: "콕" 버튼 (7-10장)

| 상태 | 표현 |
|---|---|
| 기본 | 테두리 없음 |
| 내가 투표함 | 테두리 `--purple-200` 1.5px, 콕 버튼 "찍음" 상태, 내 스티커가 투표자 줄 맨 앞에 표시 |
| 칸에서 확정됨 | 테두리 `--color-primary` 2px, 왼쪽 위 `CircleCheck` + "확정" 뱃지 |
| 확정되지 않은 나머지 | 투명도 0.5, 투표 버튼 비활성 |
| 링크로 추가(서브) 카드 | 장소명은 사용자가 입력한 이름, 주소 자리에 `Link` 아이콘 + 링크 도메인, 아래에 "링크로 추가한 곳은 지도에 표시되지 않아요" 캡션 (2026-12-01 결정) |

### 7-5. CourseSlot (코스 칸 · 화면 5, 7)

- 칸 헤더: 칸 이름(`--text-title2`) + 후보 수 캡션 + 오른쪽 메뉴(순서 변경 `GripVertical`, 삭제 `Trash2`)
- 칸 안에 PlaceCard를 세로로 나열, 맨 아래 "+ 장소 제안하기" Ghost 버튼
- 칸 사이 간격 `--space-6`
- 제안자에게만 칸 헤더에 "이 칸 확정하기" 버튼(Secondary M) 표시. 칸 이름 줄 아래 둘째 줄에 둔다(이름 줄에는 순서·삭제 아이콘). 누르면 바텀시트에서 콕 많은 순으로 후보를 보여주고 1등을 미리 골라 둔다. 동점이면 "콕 수가 같은 곳이 있어요. 한 곳을 골라 주세요." 안내 (2026-12-01)
- 확정된 칸: 이름 옆에 `CircleCheck` + "확정", 확정 장소 카드를 맨 위로, "장소 제안하기" 숨김. 제안자에게는 "확정 취소"(Ghost M) (2026-12-01 결정)
- 장소 단계 상단에 "확정한 칸 N/M" 캡션으로 진행을 보여준다
- 칸 편집(추가·삭제·순서·접기)은 제안자만, 시간 확정 뒤에만 보인다. `GripVertical`을 누르면 순서 바꾸기 모드가 되어 칸마다 `ArrowUp`·`ArrowDown`·"접기" 버튼이 나오고, 상단 안내 박스의 "다 했어요"로 끝낸다 (2026-12-01 결정)
- 칸 삭제는 바텀시트로 한 번 더 묻는다: "'카페' 칸을 지울까요? / 이 칸의 장소 후보와 콕도 함께 지워져요."

**접어둔 칸 영역**
- 표시 칸 목록 아래에 접힌 상태로 배치
- 헤더 문구: "시간대에 맞지 않는 칸 · 펼치기" + `ChevronDown`
- 펼쳐도 칸 헤더 글자는 `--color-text-tertiary`로 표시해 기본 칸과 구분
- 접어둔 칸에는 장소를 제안할 수 없다. 제안자에게만 "코스에 넣기"(Secondary M)가 보이고, 누르면 표시 칸 맨 뒤로 옮겨진다 (2026-12-01 결정)

### 7-6. StageLock (단계 잠금 · 화면 5~7)

- 시간 확정 전 장소 단계는 숨기지 않고 보여주되 비활성 처리
- 영역 전체 투명도 0.4, 클릭 불가
- 영역 위에 안내 박스: 배경 `--color-bg-surface`, `--radius-lg`, `Lock` 아이콘 + 문구
  - 제목: "약속 날짜를 정하고 있어요"
  - 설명: "날짜가 확정되면 장소를 제안할 수 있어요"

### 7-7. StageIndicator (현재 단계 표시 · 화면 2 이후 상단)

- 단계: `시간 정하기` → `장소 정하기` → `당일 코스`
- 현재 단계: `--color-primary` 글자 600 + 아래 2px 막대
- 완료 단계: `CircleCheck` 아이콘 + `--color-text-secondary`
- 남은 단계: `--color-text-disabled`

### 7-8. Toast

- 화면 하단(고정 버튼 위) 중앙, 배경 `--gray-900`, 글자 `--white` `--text-body2`, `--radius-md`, `--shadow-float`
- 2.5초 후 사라짐
- 예: "링크를 복사했어요"

### 7-9. CharacterSticker (사용자 캐릭터 스티커)

**구성 (단색 도형 + 눈 2개)**
- 원형 틀(배경 `--char-bg`) 안에 단색 도형 캐릭터가 있고, 도형 위에 눈 2개만 둔다. **입은 그리지 않는다.** (작은 크기에서 입이 보이지 않아 뺐다. 표정 변화도 두지 않는다)
- 눈: 세로로 긴 타원(`--char-face`) + 눈마다 흰 하이라이트 점 1개(`--char-highlight`)
- 도형은 6색 중 한 색의 단색이다. 그라데이션·윤곽선·장식을 넣지 않는다. 그림자는 스티커 전체에 `--shadow-card` 하나만 쓴다
- 원형 바깥에 흰 테두리(`--white`)를 둘러 "붙인 스티커"처럼 보이게 한다 + `--shadow-card`
- 원형 틀 바깥으로 도형이 삐져나오지 않는다 (틀에 맞춰 잘림)

**세트 규칙**
- 12개 = 캐릭터 6색 × 색마다 도형 2종. 도형은 원·마름모·사각형처럼 단순한 기하 도형만 쓴다
- 같은 색을 쓰는 두 캐릭터는 도형 실루엣이 확실히 달라야 한다 (아래 표: 둥근 도형 vs 각진 도형 등). 색만으로 사람을 구분하지 않기 위함
- 24px에서도 실루엣이 구분되도록 디테일(머리카락, 장식 선, 입, 뺨 등)을 넣지 않는다
- 아래 12개는 확정본이다. 도형 데이터를 그대로 쓰고, 새로 그리거나 변형·대체하지 않는다

| id | 이름 | 색 토큰 | 도형 |
|---|---|---|---|
| `red-circle` | 동글 | `--char-red` | 원 |
| `red-diamond` | 다이아 | `--char-red` | 둥근 마름모 |
| `orange-squircle` | 말랑 | `--char-orange` | 둥근 사각형 |
| `orange-triangle` | 세모 | `--char-orange` | 둥근 삼각형 |
| `yellow-hex` | 육각 | `--char-yellow` | 둥근 육각형 |
| `yellow-drop` | 방울 | `--char-yellow` | 물방울 |
| `green-arch` | 아치 | `--char-green` | 아치 |
| `green-trapezoid` | 사다리 | `--char-green` | 둥근 사다리꼴 |
| `sky-octagon` | 팔각 | `--char-sky` | 둥근 팔각형 |
| `sky-capsule` | 알약 | `--char-sky` | 알약 (도형과 눈을 함께 30° 회전) |
| `pink-clover` | 클로버 | `--char-pink` | 네잎 클로버 |
| `pink-leaf` | 잎새 | `--char-pink` | 잎 (두 모서리만 둥글고 두 모서리는 뾰족) |

- 이름은 내부 구분용이다. 화면에는 이름 대신 참여자의 닉네임을 쓴다

**도형 데이터 (SVG 만드는 법)**
- `viewBox="0 0 100 100"`. 원형 틀에 맞춰 잘리도록 감싸는 요소에 `border-radius: 50%; overflow: hidden`
- 도형 `<path>`: `fill`과 `stroke`를 모두 캐릭터 색으로, `stroke-linejoin`·`stroke-linecap`은 `round`, `stroke-width`는 아래 `stroke` 값 (모서리를 둥글게 하려는 값이며 0이면 윤곽선 없음)
- 눈: 타원 `rx="5.2" ry="7.8"`, 중심은 `(fx − g, fy)`와 `(fx + g, fy)`. 하이라이트는 반지름 2.1인 원이고, 눈 중심에서 오른쪽 2, 위로 3 옮긴 위치
- 눈 두 개와 하이라이트는 `<g>`로 묶어 도형과 같은 `transform`을 적용
- `face`는 `[fx, fy, g]` 순서

```json
{
  "red-circle":      {"d":"M14 50 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0Z","stroke":0,"transform":"","face":[50,52,10]},
  "red-diamond":     {"d":"M50 14 L86 50 L50 86 L14 50Z","stroke":10,"transform":"","face":[50,50,9.5]},
  "orange-squircle": {"d":"M41 17 H59 A24 24 0 0 1 83 41 V59 A24 24 0 0 1 59 83 H41 A24 24 0 0 1 17 59 V41 A24 24 0 0 1 41 17Z","stroke":0,"transform":"","face":[50,50,10.5]},
  "orange-triangle": {"d":"M50 20 L80 74 L20 74Z","stroke":12,"transform":"","face":[50,60,9]},
  "yellow-hex":      {"d":"M86 50 L68 81.2 L32 81.2 L14 50 L32 18.8 L68 18.8Z","stroke":10,"transform":"","face":[50,50,10.5]},
  "yellow-drop":     {"d":"M50 12 C50 12 22 44 22 62 A28 28 0 0 0 78 62 C78 44 50 12 50 12Z","stroke":0,"transform":"","face":[50,62,9.5]},
  "green-arch":      {"d":"M22 86 V52 A28 28 0 0 1 78 52 V86Z","stroke":0,"transform":"","face":[50,56,10.5]},
  "green-trapezoid": {"d":"M36 24 L64 24 L82 76 L18 76Z","stroke":10,"transform":"","face":[50,50,10]},
  "sky-octagon":     {"d":"M83.3 36.2 L83.3 63.8 L63.8 83.3 L36.2 83.3 L16.7 63.8 L16.7 36.2 L36.2 16.7 L63.8 16.7Z","stroke":8,"transform":"","face":[50,50,11]},
  "sky-capsule":     {"d":"M31 33 A19 19 0 0 1 69 33 V67 A19 19 0 0 1 31 67Z","stroke":0,"transform":"rotate(30 50 50)","face":[50,50,9.5]},
  "pink-clover":     {"d":"M14 36 a22 22 0 1 1 44 0 a22 22 0 1 1 -44 0Z M42 36 a22 22 0 1 1 44 0 a22 22 0 1 1 -44 0Z M14 64 a22 22 0 1 1 44 0 a22 22 0 1 1 -44 0Z M42 64 a22 22 0 1 1 44 0 a22 22 0 1 1 -44 0Z","stroke":0,"transform":"","face":[50,50,9.5]},
  "pink-leaf":       {"d":"M50 20 H80 V50 A30 30 0 0 1 50 80 H20 V50 A30 30 0 0 1 50 20Z","stroke":0,"transform":"","face":[50,50,10.5]}
}
```

**크기**

| 크기 | 지름 | 흰 테두리 | 쓰는 곳 |
|---|---|---|---|
| S | 24px | 2px | 장소 카드 투표자 줄, 콕 버튼 안 |
| M | 32px | 2px | 장소 카드 제안자, 참여자 목록 |
| L | 56px | 3px | 캐릭터 바꾸기 시트, 입장 직후 "내 캐릭터" 안내 |

- 지름은 흰 테두리를 포함한 바깥 지름이다 (S는 안쪽 그림이 20px)
- S 크기는 시각 크기가 24px이어도 누를 수 있는 곳이면 터치 영역을 44×44px로 넓힌다

**기울기**
- 스티커마다 -6°~6° 사이로 살짝 기울여 손으로 붙인 느낌을 준다
- 각도는 사용자별로 고정한다 (참여자 id로 계산). 새로고침할 때마다 각도가 바뀌면 안 된다
- 디자인 시안에 쓴 각도는 예시값이다. 알약의 30° 회전은 도형 자체의 일부이고 스티커 기울기와 별개다

**겹쳐 놓기 (투표자 줄)**
- 스티커끼리 -8px 겹침, 먼저 투표한 사람이 아래, 단 내 스티커는 항상 맨 앞(왼쪽)
- 최대 4개 표시, 나머지는 "+N" 원(지름 24px, 배경 `--gray-100`, 글자 `--text-caption` `--color-text-secondary`, 스티커와 같은 흰 테두리 2px)
- 투표자 줄을 누르면 바텀시트로 전체 투표자 목록(캐릭터 M + 닉네임) 표시

**닉네임 확인**
- 캐릭터 단독으로 표시되는 곳에서는 캐릭터를 누르면 위쪽에 닉네임 말풍선(배경 `--gray-900`, 글자 `--white` `--text-caption`, `--radius-sm`)을 1.5초 표시
- 모든 스티커에 `aria-label="{닉네임}"` (예: `aria-label="민지"`)

**배정 규칙**
- 입장 시 자동 배정, 같은 방에서 이미 쓰고 있는 캐릭터는 제외하고 무작위로 고른다
- 캐릭터는 닉네임과 함께 브라우저에 기억한다 (PRD 7-1 참여자 식별 방식과 동일)
- 참여자가 12명을 넘으면 중복을 허용한다 `[확인 필요]` 중복 시 구분 방법

### 7-10. KokButton ("콕" 투표 버튼 · 화면 7)

- 높이 44px, 최소 폭 64px, `--radius-full`, 글자 `--text-body2` 600
- 칸이 확정된 뒤에는 비활성 (PlaceCard "확정되지 않은 나머지" 상태와 동일)

| 상태 | 배경 | 테두리 | 내용 | aria |
|---|---|---|---|---|
| 안 찍음 | `--white` | `--color-border` | "콕" (`--color-text-secondary`) | `aria-pressed="false"`, `aria-label="이 장소 콕 찍기"` |
| 찍음 | `--color-primary-subtle` | `--purple-500` | 내 캐릭터 S + "콕" (`--color-primary`) | `aria-pressed="true"`, `aria-label="콕 취소하기"` |
| 비활성 | `--color-bg-disabled` | 없음 | "콕" (`--color-text-disabled`) | `disabled` |

- 누르면 찍음/안 찍음 토글. 찍는 순간 투표자 줄 맨 앞에 내 스티커가 7-11장 모션으로 등장
- 상태는 배경색만이 아니라 버튼 안 캐릭터 유무로도 구분된다

### 7-11. 콕 찍힘 모션

- 대상: 콕 버튼으로 투표할 때 투표자 줄에 붙는 내 스티커, 장소를 제안했을 때 카드의 제안자 스티커
- 순서: 크게 나타남(scale 1.4, 투명도 0) → 눌림(scale 0.9) → 제자리(scale 1, 사용자별 고정 기울기)
- 길이 `--duration-stamp`, 곡선 `--ease-stamp`
- 다른 사람이 투표해서 실시간으로 스티커가 추가될 때도 같은 모션을 쓴다 `[확인 필요]` 실시간 반영 여부는 개발 범위에 따라 결정
- `prefers-reduced-motion: reduce`에서는 모션 없이 바로 표시

```css
@keyframes kok-stamp {
  0%   { transform: scale(1.4) rotate(var(--sticker-tilt)); opacity: 0; }
  60%  { transform: scale(0.9) rotate(var(--sticker-tilt)); opacity: 1; }
  100% { transform: scale(1)   rotate(var(--sticker-tilt)); opacity: 1; }
}
.sticker--stamp { animation: kok-stamp var(--duration-stamp) var(--ease-stamp) both; }
@media (prefers-reduced-motion: reduce) {
  .sticker--stamp { animation: none; }
}
```

### 7-12. ParticipantList (참여자 목록 · 화면 2 이후 상단)

- 참여자 캐릭터 M을 가로로 나열, 각 캐릭터 아래 닉네임(`--text-caption`, 한 줄, 넘치면 말줄임)
- 참여자 목록에서는 닉네임을 항상 함께 보여준다 (다른 화면에서 캐릭터만 보고 누구인지 알 수 있게 하는 "범례" 역할)
- 내 캐릭터에는 아래에 "나" 뱃지(배경 `--color-primary-subtle`, 글자 `--color-primary`, `--text-caption`)
- 내 캐릭터를 누르면 "캐릭터 바꾸기" 바텀시트: 12개를 L 크기로 4열 격자 배치
  - 다른 참여자가 쓰는 캐릭터는 스티커만 투명도 0.4(캡션은 그대로) + 아래에 사용 중인 사람 닉네임 캡션, 선택 불가(`disabled`)
  - 현재 내 캐릭터는 스티커 바깥에 `--color-primary` 3px 링 + 오른쪽 아래 체크 뱃지(24px 원, 배경 `--color-primary`, 흰 테두리 2px, 안에 `Check` 아이콘 16px · 흰색) + 아래 캡션 "내 캐릭터"(`--color-primary` 600)
  - 하단 Primary 버튼 "이 캐릭터로 하기"
- 입장 직후 1회: "내 캐릭터예요" 안내와 함께 캐릭터 L + "바꾸기" Ghost 버튼 표시

---

## 8. 화면별 핵심 UI 규칙

### 화면 4. 겹치는 시간 히트맵 (제안자)

- 행: 날짜 / 열: chip (하루 종일, 오전, 오후, 저녁)
- 셀 크기 최소 44×44px, `--radius-sm`, 셀 간격 `--space-1`
- 셀 색은 "가능 인원 ÷ 전체 참여자" 비율로 정한다

| 비율 | 배경 | 글자 |
|---|---|---|
| 0명 | `--gray-100` | `--color-text-disabled` |
| 1~25% | `--purple-100` | `--gray-900` |
| 26~50% | `--purple-200` | `--gray-900` |
| 51~75% | `--purple-300` | `--gray-900` |
| 76~99% | `--purple-400` | `--gray-900` |
| 100% (전원) | `--purple-600` | `--white` + 600 굵기 |

- 모든 셀 안에 숫자로 인원 표시 (예: `3/5`). 색만으로 인원을 전달하지 않는다.
- 제안자가 셀을 선택하면 셀 테두리 `--gray-900` 2px + 하단 시트에서 시작 시간 세부 조정 (chip 범위 안 30분 단위, 되는 사람·안 되는 사람 표시, 시트 하단 Primary "확정하기")
- 제안자는 시간 정하기 단계에서 상단 탭으로 `내 시간`(화면 3) ↔ `겹치는 시간`(화면 4)을 오간다. 처음 열 때 내 시간을 냈으면 `겹치는 시간`, 아니면 `내 시간` 탭 (2026-12-01 결정)
- 셀 분모는 전체 참여자, 아직 시간을 안 낸 사람은 표 위에 닉네임으로 알린다

### 화면 8. 타임라인 + 지도

**레이아웃**
- 위: 지도 (화면 높이의 약 40%), 아래: 타임라인 목록 (스크롤)

**타임라인 항목 상태 (현재 시각 기준 자동 판정)**

| 상태 | 표현 |
|---|---|
| 지금 갈 곳 | 카드 배경 `--color-primary`, 글자 `--white`, 왼쪽 위 "지금" 뱃지(배경 `--white`, 글자 `--color-primary`), "길찾기" 버튼(배경 `--white`, 글자 `--color-primary`, `Navigation` 아이콘) 표시 |
| 지난 칸 | 투명도 0.45, 시간 옆 `CircleCheck` 아이콘 |
| 다가올 칸 | 기본 카드 스타일 (`--color-bg-surface`, `--shadow-card`) |

- "지금" 뱃지는 색과 함께 글자로도 상태를 알린다.
- 첫 칸 시작 전 / 마지막 칸 종료 후 표시 방식: `[확인 필요]` (PRD에서 화면 설계 시 결정하기로 함)
- 각 항목 구성: 시작–종료 시간(`--text-body2`, tabular-nums) · 칸 이름(`--text-caption`) · 장소명(`--text-title2`)
- 항목 사이를 세로선(`--color-border` 2px)으로 연결, 지금 갈 곳까지의 선은 `--purple-500`

**지도 핀**
- 핀 색 `--color-primary`, 핀 안에 순서 번호(흰 글자). 흰 숫자가 올라가므로 `--color-brand`(500)가 아닌 600을 쓴다.
- 지금 갈 곳 핀은 한 단계 크게, 지난 장소 핀은 `--gray-300` 배경에 `--gray-900` 숫자 (흰 숫자는 대비가 낮아 쓰지 않는다 · 2026-12-01 결정)
- 핀 사이를 순서대로 잇는 선 `--purple-500`
- 카카오맵에서 위 핀 모양·선 스타일로 그릴 수 있음을 확인했다 (2026-12-01 테스트). 핀은 커스텀 오버레이(HTML 요소), 선은 Polyline으로 그린다.

---

## 9. UX 라이팅

### 톤
- 친근한 해요체. 사용자를 재촉하거나 명령하지 않는다.
- 짧게 쓴다. 한 문장은 되도록 25자 이내.
- 전문 용어 대신 일상어를 쓴다. ("확정" O / "Commit" X)

### 위치별 규칙

| 위치 | 규칙 | 예시 |
|---|---|---|
| 버튼 | 짧은 동사형 "~하기" 또는 명사 | 약속 만들기 · 링크 복사 · 확정하기 · 길찾기 |
| 화면 제목 | 해요체 질문 또는 안내 | 언제 만날 수 있어요? |
| 안내 / 빈 화면 | 상황 + 다음 행동 | 아직 후보가 없어요. 가고 싶은 곳을 제안해 보세요 |
| 단계 잠금 | 지금 상태 + 풀리는 조건 | 날짜가 확정되면 장소를 제안할 수 있어요 |
| 성공 토스트 | 완료 사실만 | 링크를 복사했어요 |
| 오류 | 무엇이 문제인지 + 어떻게 하면 되는지 | 닉네임을 입력해 주세요 |
| 캐릭터 · 투표 | "투표" 대신 "콕"을 쓴다 | 콕 · 아직 콕한 사람이 없어요 · 캐릭터를 바꿨어요 |

### 쓰지 않는 표현
- 느낌표 남용, 반말, "~하십시오" 같은 합쇼체
- 사용자 탓으로 들리는 문구 ("잘못 입력하셨습니다")
- 기술 오류 코드 노출

---

## 10. 접근성 기준

- 텍스트 대비: 본문 4.5:1 이상 (이 문서의 텍스트 색 조합은 계산으로 확인함)
- 터치 영역 최소 44×44px
- 상태는 색 + 아이콘/텍스트로 함께 표현
- 아이콘만 있는 버튼에는 `aria-label` 필수 (예: 투표 버튼 `aria-label="이 장소에 투표하기"`)
- chip은 토글 버튼으로 구현하고 `aria-pressed`로 선택 상태 전달
- 접어둔 칸 영역은 `aria-expanded`로 펼침 상태 전달
- 캐릭터 스티커에는 `aria-label`로 닉네임 전달. 투표자 줄 전체에는 `aria-label="5명이 콕했어요: 민지, 서준, …"` 형식으로 요약

---

## 11. CSS 토큰 정의 (복사해서 사용)

```css
:root {
  /* Purple */
  --purple-50: #F5F3FF;
  --purple-100: #EBE5FF;
  --purple-200: #D6CBFF;
  --purple-300: #B9A6FF;
  --purple-400: #9B7FFF;
  --purple-500: #7C5CFA;
  --purple-600: #6A45F0;
  --purple-700: #5B35D9;

  /* Gray */
  --gray-900: #191F28;
  --gray-700: #4E5968;
  --gray-500: #6B7684;
  --gray-300: #B0B8C1;
  --gray-200: #E5E8EB;
  --gray-100: #F2F4F6;
  --gray-50: #F9FAFB;
  --white: #FFFFFF;

  /* Character (사용자 캐릭터 전용) */
  --char-red: #F25C54;
  --char-orange: #FF9F43;
  --char-yellow: #FFD23F;
  --char-green: #3DBE6E;
  --char-sky: #4CB8F5;
  --char-pink: #FF8FC0;
  --char-bg: var(--gray-900);
  --char-face: var(--gray-900);
  --char-highlight: var(--white);

  /* Sticker */
  --sticker-s: 24px;
  --sticker-m: 32px;
  --sticker-l: 56px;
  --sticker-overlap: -8px;

  /* Semantic */
  --color-success: #16804A;
  --color-error: #D93A3F;

  /* Role */
  --color-bg-page: var(--gray-50);
  --color-bg-surface: var(--white);
  --color-bg-disabled: var(--gray-100);
  --color-text-primary: var(--gray-900);
  --color-text-secondary: var(--gray-700);
  --color-text-tertiary: var(--gray-500);
  --color-text-disabled: var(--gray-300);
  --color-text-on-primary: var(--white);
  --color-border: var(--gray-200);
  --color-primary: var(--purple-600);
  --color-primary-pressed: var(--purple-700);
  --color-primary-subtle: var(--purple-50);
  --color-brand: var(--purple-500);

  /* Spacing */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;

  /* Radius */
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-full: 9999px;

  /* Shadow */
  --shadow-card: 0 1px 3px rgba(25, 31, 40, 0.08);
  --shadow-float: 0 4px 16px rgba(25, 31, 40, 0.12);

  /* Motion */
  --duration-fast: 120ms;
  --duration-base: 200ms;
  --duration-stamp: 280ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-stamp: cubic-bezier(0.3, 0, 0.2, 1.3);

  /* Layout */
  --layout-max-width: 480px;
  --layout-gutter: var(--space-5);

  /* Font */
  --font-family: "SUIT", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
}
```

> 스타일 도구는 **Tailwind CSS**로 정했다. 위 변수를 전역 CSS에 그대로 넣고, Tailwind 설정에서 이 변수를 테마 값으로 연결한다. Tailwind 기본 색상(`purple-500`, `gray-200` 등)과 임의값(`bg-[#7C5CFA]`, `p-[13px]`)은 쓰지 않는다.

---

## 12. 확인 필요 항목

| # | 항목 | 비고 |
|---|---|---|
| 1 | SUIT 웹 폰트 CDN 주소 | 공식 배포처에서 확인 |
| 2 | SUIT의 tabular-nums 지원 여부 | 미지원 시 숫자 정렬 방식 재검토 |
| 3 | ~~카카오맵 핀·경로선 스타일 변경 가능 여부~~ | → 가능 (결정 · 2026-12-01 테스트) |
| 4 | ~~장소 검색 결과·카드에 표시할 정보~~ | → 장소명 + 주소 (도로명 우선, 없으면 지번) (결정 · 2026-12-01) |
| 5 | 타임라인 첫 칸 시작 전 / 마지막 칸 종료 후 화면 | 화면 설계 시 결정 |
| 6 | ~~`하루 종일` chip 선택 시 다른 chip 처리 방식~~ | → 전체 선택 바로가기 (결정 · 2026-12-01) |
| 7 | ~~스타일 도구 (Tailwind CSS 등)~~ | → Tailwind CSS (결정) |
| 8 | ~~퍼플 핀·경로선이 실제 카카오맵 바탕 위에서 잘 보이는지~~ | → 잘 보임 (결정 · 2026-12-01 테스트) |
| 9 | 참여자 12명 초과 시 캐릭터 중복 구분 방법 | PRD에 방 인원 제한 없음 |
| 10 | 다른 사람의 투표·제안이 실시간으로 반영되는지 | 실시간이면 7-11장 모션 적용, 아니면 새로고침 시 바로 표시 |
| 11 | S 크기(24px)에서 둥근 캐릭터끼리 색각 이상 사용자에게 구분되는지 | 색각 이상 시뮬레이션으로 확인. 대상: `red-circle`, `orange-squircle`, `sky-octagon`, `pink-clover` |
