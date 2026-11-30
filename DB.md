# DB.md — 콕콕 (KOKKOK)

> 이 문서는 AI 코딩 도구가 콕콕의 Supabase 데이터베이스를 만들 때 따라야 하는 규칙이다.
> 기능 정의는 `PRD.md`, 화면 규칙은 `DESIGN.md`, 데이터 구조와 권한은 이 문서를 따른다.
> 세 문서가 충돌하면 기능은 PRD.md를 우선하고, 이 문서를 PRD에 맞게 고친다.
> `[확인 필요]` 표시는 아직 결정·검증되지 않은 항목이다. 임의로 값을 추측해 채우지 말고 그대로 두거나 사용자에게 묻는다.

| 항목 | 내용 |
|---|---|
| 문서 버전 | v0.1 (초안) |
| 작성일 | 2026-11-30 |
| 기준 문서 | PRD.md v0.5, DESIGN.md v0.5 |
| 대상 | AI 코딩 도구 (Claude Code 등) |
| 데이터베이스 | Supabase (PostgreSQL) |

---

## 0. 반드시 지킬 규칙 (요약)

1. 테이블은 6개로 시작한다: `rooms`, `participants`, `availabilities`, `course_slots`, `places`, `votes`. 새 테이블이 필요하면 먼저 사용자에게 묻는다.
2. **계산으로 구할 수 있는 값은 저장하지 않는다.** (현재 단계, 히트맵 인원, 타임라인 시각, "지금 갈 곳", 스티커 기울기 → 6장)
3. 모든 테이블에 RLS(행 단위 접근 권한)를 켠다. 권한 없이 열어두는 테이블을 만들지 않는다. (7장)
4. "확정"은 제안자(`role = 'host'`)만 할 수 있다. 화면에서 버튼을 숨기는 것만으로 끝내지 않고 DB 권한으로도 막는다.
5. 여러 테이블을 한 번에 바꾸는 동작(방 만들기, 시간 확정)은 DB 함수(RPC) 하나로 처리해 중간에 실패해도 데이터가 반쯤 남지 않게 한다. (5장)
6. 고정 기준값(chip 시간 범위, 코스 칸 기준표, 기본 소요 시간, 캐릭터 id)은 4장 값을 그대로 쓴다. 값을 바꾸려면 PRD부터 고친다.
7. 날짜·시간은 한국 시간(Asia/Seoul) 기준으로 해석한다. (3-1)
8. 테이블·컬럼 이름은 영어 snake_case, 설명은 한국어로 쓴다.

---

## 1. 설계 개요

### 1-1. 참여자 식별 방식 (PRD 7-1)

PRD는 "회원가입 없이 닉네임만 입력 + 브라우저에 기억"으로 정했다.
이 문서는 이를 **Supabase 익명 로그인(Anonymous Sign-in)** 으로 구현하는 것을 기본안으로 둔다.

- 첫 입장 시 브라우저가 익명 로그인 → 사용자는 아무것도 입력하지 않지만 DB는 `auth.uid()`(브라우저별 고유 id)로 사람을 구분할 수 있다.
- 같은 브라우저로 다시 오면 같은 `auth.uid()`가 유지되어 자동 인식된다.
- 이 id 덕분에 "제안자만 확정", "내 투표만 취소" 같은 권한을 DB에서 막을 수 있다.

> 익명 로그인 사용 가능 확인 (2026-12-01, Supabase 공식 문서 "Anonymous Sign-Ins"):
> - 대시보드 Authentication > Sign In / Providers 에서 켠다. 익명 사용자도 `authenticated` 역할을 쓰고, JWT에 `is_anonymous` 값이 들어간다.
> - IP당 시간당 30회 제한이 기본이다. 남용 방지를 위해 CAPTCHA(Turnstile 등) 사용을 권장한다 `[확인 필요]` MVP에서 붙일지.
> - 익명 사용자는 자동으로 지워지지 않는다. 필요하면 SQL로 오래된 익명 사용자를 지운다.
>
> 사용 프로젝트 (2026-12-01): 무료 요금제 프로젝트 수 제한 때문에 기존 `classro-dev` 프로젝트를 함께 쓴다.
> 익명 로그인은 프로젝트 전체 설정이라, classro 앱 테이블(`profiles`, `books`, `requests`)에 익명 사용자를 막는 restrictive 정책을 추가했다 (마이그레이션 `classro_block_anonymous_users`, classro 쪽 변경이라 이 저장소에는 파일로 두지 않음).

### 1-2. 다른 기기에서 재입장

- PRD: "다른 기기에서는 닉네임 다시 입력"
- 익명 로그인 기준으로는 다른 기기 = 다른 사람으로 인식된다. 같은 닉네임을 입력해도 **새 참여자가 하나 더 생긴다.**
- 같은 방에 같은 닉네임이 있으면 **막는다** (2026-12-01 결정). DB에 `unique (room_id, nickname)`을 건다. 다른 기기로 온 사람은 다른 닉네임을 써야 한다.
  - (B)는 다른 사람이 닉네임만 알면 남의 자리를 가져갈 수 있다.
  - 특히 **제안자가 다른 기기로 들어오면 확정 권한을 잃는다.** MVP에서 허용할지 결정 필요.

### 1-3. 테이블 관계 (ERD)

```mermaid
erDiagram
  rooms ||--o{ participants : "참여"
  rooms ||--o{ availabilities : ""
  rooms ||--o{ course_slots : "코스 칸"
  participants ||--o{ availabilities : "가능 시간"
  course_slots ||--o{ places : "후보"
  participants ||--o{ places : "제안"
  places ||--o{ votes : "콕"
  participants ||--o{ votes : "콕"
  course_slots |o--o| places : "확정 장소"
```

- 방 하나에 참여자 여러 명, 코스 칸 여러 개가 있다.
- 코스 칸 하나에 장소 후보 여러 개, 후보 하나에 투표(콕) 여러 개가 있다.
- 코스 칸은 후보 중 하나를 "확정 장소"로 가리킨다.

---

## 2. 값 목록 (enum)

DB에서 정해진 값만 들어가게 하는 목록이다.

| 이름 | 값 | 의미 |
|---|---|---|
| `time_chip` | `all_day` / `morning` / `afternoon` / `evening` | 하루 종일 / 오전 / 오후 / 저녁 |
| `slot_kind` | `lunch` / `cafe` / `shopping` / `dinner` / `custom` | 점심 / 카페 / 쇼핑 / 저녁 / 사용자가 추가한 칸 |
| `place_source` | `search` / `link` | 장소명 검색으로 추가(메인) / 링크 붙여넣기로 추가(서브) |
| `participant_role` | `host` / `guest` | 제안자 / 참여자 |

---

## 3. 테이블 정의

공통: 모든 `id`는 `uuid`이고 `gen_random_uuid()`로 자동 생성한다. 모든 테이블에 `created_at timestamptz default now()`를 둔다.

### 3-1. `rooms` — 약속 방 (화면 1, 4)

| 컬럼 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | uuid | ✓ | 방 id. 공유 링크에 사용 (`/r/{id}`) |
| `name` | text | ✓ | 약속 이름 (예: 성수 카페 투어). 빈 문자열 불가 |
| `date_start` | date | ✓ | 날짜 후보 범위 시작 |
| `date_end` | date | ✓ | 날짜 후보 범위 끝. `date_start` 이후여야 함 |
| `confirmed_date` | date |  | 확정 날짜. 시간 확정 전에는 비어 있음 |
| `confirmed_chip` | time_chip |  | 확정된 chip |
| `confirmed_start_time` | time |  | 확정 시작 시간 (예: 오후 → 14:00) |
| `confirmed_at` | timestamptz |  | 시간 확정 시각 |
| `created_by` | uuid | ✓ | 방을 만든 사람의 `auth.uid()` |
| `updated_at` | timestamptz | ✓ | 마지막 수정 시각 |

- 확정 관련 3개 컬럼(`confirmed_date`, `confirmed_chip`, `confirmed_start_time`)은 **모두 비어 있거나 모두 채워져 있어야** 한다.
- `confirmed_date`는 `date_start`~`date_end` 안에 있어야 한다.
- `confirmed_date` + `confirmed_start_time`은 한국 시간으로 해석한다. (타임라인·"지금 갈 곳" 계산 기준)
- 약속 이름은 최대 20자, 날짜 후보 범위는 최대 14일(시작·끝 포함)이며 오늘(한국 시간) 이전 날짜는 고를 수 없다 (2026-12-01 결정)
- `[확인 필요]` 시간 확정 후 다시 바꿀 수 있는지 (PRD에 없음). 바꿀 수 있다면 이미 정한 칸·후보를 어떻게 처리할지 함께 정한다. 결정 전까지 `confirm_time`은 한 번만 허용하고, 확정 뒤에는 `save_availability`도 막는다.
- 공유 링크에 uuid를 그대로 쓰면 길지만 추측이 불가능하다. 짧은 링크가 필요하면 `share_code` 컬럼을 추가한다 `[확인 필요]`.

### 3-2. `participants` — 참여자 (화면 2, 참여자 목록)

| 컬럼 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | uuid | ✓ | 참여자 id. 스티커 기울기 계산에도 사용 (6장) |
| `room_id` | uuid → rooms | ✓ | 소속 방 |
| `user_id` | uuid → auth.users | ✓ | 이 브라우저의 `auth.uid()` |
| `nickname` | text | ✓ | 닉네임. 빈 문자열 불가 |
| `character_id` | text | ✓ | 캐릭터 id. 4-4의 12개 중 하나만 허용 |
| `role` | participant_role | ✓ | `host` 또는 `guest`. 기본 `guest` |
| `availability_submitted_at` | timestamptz |  | 가능 시간을 처음 제출한 시각. 비어 있으면 아직 미제출 |

- 한 방에서 같은 `user_id`는 한 번만 참여한다. (`unique (room_id, user_id)`)
- 한 방에 `host`는 1명만 있다. (부분 unique 인덱스)
- 캐릭터 중복 방지(12명 이하일 때)는 DB 제약으로 걸지 않고 입장 시 앱에서 처리한다. 12명 초과 시 중복을 허용해야 하기 때문이다. (DESIGN 7-9)
  - 동시에 두 명이 입장하면 같은 캐릭터가 배정될 수 있다. MVP에서는 허용 `[확인 필요]`
- 닉네임은 최대 10자 (2026-12-01 결정)
- 같은 방 닉네임 중복은 막는다 (1-2 · 2026-12-01 결정)
- 제안자 닉네임은 **방을 만들 때(화면 1) 함께 받는다** (2026-12-01 결정). `create_room`이 이 닉네임으로 host 참여자를 만든다.

### 3-3. `availabilities` — 날짜별 가능 시간 chip (화면 3, 4)

| 컬럼 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `participant_id` | uuid → participants | ✓ | 누가 |
| `room_id` | uuid → rooms | ✓ | 어느 방에서 (권한·실시간 필터용으로 중복 저장) |
| `date` | date | ✓ | 어느 날짜에 |
| `chip` | time_chip | ✓ | 어떤 chip을 골랐는지 |

- 기본 키: `(participant_id, date, chip)` → 같은 날짜·같은 chip을 두 번 저장하지 않는다.
- **선택한 chip만 행으로 저장**한다. 행이 없으면 "그 시간은 안 됨"이다.
- 수정은 "그 참여자의 기존 행 삭제 → 새로 저장" 방식으로 처리한다. (제출 후 수정 가능 · PRD 7-2)
- `date`가 방의 날짜 범위 안인지는 앱에서 확인한다.
- `하루 종일`은 전체 선택 바로가기라 **저장하지 않는다** (2026-12-01 결정). `chip`에는 `morning`·`afternoon`·`evening`만 저장하고 (`all_day`는 check 제약으로 막음), 어떤 날짜에 셋이 다 있으면 그날 "하루 종일 가능"으로 계산한다. `all_day` 값은 `rooms.confirmed_chip`에서만 쓴다.

### 3-4. `course_slots` — 코스 칸 (화면 5, 7, 8)

| 컬럼 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | uuid | ✓ | 칸 id |
| `room_id` | uuid → rooms | ✓ | 소속 방 |
| `kind` | slot_kind | ✓ | 칸 종류 |
| `name` | text | ✓ | 화면에 보이는 칸 이름 (점심, 카페 … 또는 사용자가 입력한 이름) |
| `position` | int | ✓ | 순서. 작을수록 앞 |
| `is_folded` | boolean | ✓ | `true`면 "시간대에 맞지 않는 칸"으로 접어둠. 기본 `false` |
| `duration_minutes` | int | ✓ | 소요 시간(분). 0보다 커야 함. 기본값은 4-3 |
| `confirmed_place_id` | uuid → places |  | 확정된 장소. 비어 있으면 미확정 |
| `confirmed_at` | timestamptz |  | 칸 확정 시각 |

- 방을 만들 때 기본 4칸(점심·카페·쇼핑·저녁)을 함께 만든다. 시간 확정 시 4-2 기준표대로 접기·순서만 바꾸면 되도록 미리 둔다. (시간 확정 전에는 화면에 보여주지 않는다 · PRD 7-3, 2026-12-01 변경)
- 시간 확정 시 4-2 기준표에 따라 `is_folded`를 바꾼다. 칸을 지우지 않는다. (PRD 7-3)
- 순서 변경은 `position`만 바꾼다. 순서 변경 중 값이 잠시 겹칠 수 있어 `position`에 unique 제약을 걸지 않는다.
- 칸을 삭제하면 그 칸의 후보와 투표도 함께 삭제된다. (`on delete cascade`)
- 확정 장소가 삭제되면 `confirmed_place_id`는 비워진다. (`on delete set null`)
- `confirmed_place_id`는 반드시 이 칸의 후보여야 한다. 확정 동작은 DB 함수로 처리해 확인한다. (5장)
- 칸 추가·삭제·순서 변경·접기/펼치기·소요 시간 수정은 **제안자만, 시간 확정 뒤에만** 할 수 있다 (2026-12-01 결정). 추가하는 칸은 `custom`만, 이름은 최대 10자. 순서 변경은 `move_course_slot` 함수로 바로 앞/뒤 칸과 자리를 바꾼다.
- 접어둔 칸은 **보기만** 한다(후보 제안·콕 불가). 제안자가 "코스에 넣기"로 표시 칸 맨 뒤로 옮길 수 있고, 표시 칸을 다시 접을 수도 있다 (2026-12-01 결정)
- 칸 확정은 제안자가 **취소할 수 있다** (`unconfirm_slot`). 취소하면 그 칸은 다시 제안·콕을 받는다 (2026-12-01 결정)

### 3-5. `places` — 장소 후보 카드 (화면 6, 7)

| 컬럼 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | uuid | ✓ | 후보 id |
| `room_id` | uuid → rooms | ✓ | 소속 방 (권한·실시간 필터용) |
| `slot_id` | uuid → course_slots | ✓ | 어느 칸의 후보인지 |
| `proposed_by` | uuid → participants | ✓ | 제안한 사람 (카드의 제안자 캐릭터) |
| `source` | place_source | ✓ | `search` 또는 `link` |
| `name` | text | ✓ | 장소명 |
| `address` | text |  | 주소 |
| `lat` | double precision |  | 위도 (지도 핀용) |
| `lng` | double precision |  | 경도 (지도 핀용) |
| `external_place_id` | text |  | 카카오맵 장소 고유 id (검색으로 추가한 경우) |
| `external_url` | text |  | 카카오맵 장소 페이지 주소 또는 붙여넣은 링크 |

- `source = 'search'`이면 `lat`, `lng`가 반드시 있어야 한다. (지도 핀·길찾기 전제 · PRD 7-3)
- `source = 'link'`이면 `name`은 사용자가 링크와 함께 입력한 장소명이고, 좌표는 없다. 카드는 장소명 + 링크를 보여준다. (PRD 7-3 화면 6)
- 카카오 로컬 API(키워드로 장소 검색) 응답과 컬럼 연결 (2026-12-01 확인 · 컬럼 추가 없음):

  | 컬럼 | 카카오 응답 필드 | 비고 |
  |---|---|---|
  | `name` | `place_name` | |
  | `address` | `road_address_name`, 비어 있으면 `address_name` | 도로명 우선 (DESIGN 7-3) |
  | `lat` | `y` | 문자열로 오므로 숫자로 바꿔 저장 |
  | `lng` | `x` | 문자열로 오므로 숫자로 바꿔 저장 |
  | `external_place_id` | `id` | |
  | `external_url` | `place_url` | 링크로 추가한 경우는 붙여넣은 링크 |
- 같은 칸에 같은 카카오 장소(`external_place_id` 동일)는 **한 번만** 제안할 수 있다 (부분 unique 인덱스). 다른 칸에는 같은 장소를 올릴 수 있다 (2026-12-01 결정)
- 후보 삭제는 **제안한 사람 또는 방 제안자**만, 칸 확정 전에만 할 수 있다. 지우면 그 후보의 콕도 함께 지워진다 (2026-12-01 결정)
- 링크로 추가할 때 입력하는 장소명은 최대 30자. `external_url`은 검색·링크 모두 `http(s)://`만 받는다 (2026-12-01)

### 3-6. `votes` — 콕(투표) (화면 7)

| 컬럼 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `place_id` | uuid → places | ✓ | 어느 후보에 |
| `participant_id` | uuid → participants | ✓ | 누가 |
| `room_id` | uuid → rooms | ✓ | 소속 방 (권한·실시간 필터용) |
| `created_at` | timestamptz | ✓ | 콕한 시각. **투표자 스티커 순서 기준** (먼저 콕한 사람이 아래 · DESIGN 7-9) |

- 기본 키: `(place_id, participant_id)` → 한 후보에 한 사람이 한 번만 콕한다.
- 칸별 복수 투표 (PRD 7-3): 같은 칸의 다른 후보에는 각각 콕할 수 있다. 별도 제한을 두지 않는다.
- 콕 취소 = 행 삭제.
- 칸이 확정된 뒤에는 그 칸 후보에 콕·콕 취소를 할 수 없다. (DESIGN 7-10 비활성)
- 마감 없음 (PRD 7-3): 확정 전까지 시간 제한 없이 가능.

---

## 4. 고정 기준값

PRD에서 "고정"으로 정한 값이다. DB 테이블로 만들지 않고 앱 코드 상수(예: `lib/constants.ts`)와 DB 함수에 같은 값을 쓴다. 바꾸려면 PRD부터 고친다.

### 4-1. chip 시간 범위 (PRD 7-2)

| chip | 시작 | 끝 |
|---|---|---|
| `all_day` | 10:00 | 22:00 |
| `morning` | 10:00 | 13:00 |
| `afternoon` | 13:00 | 18:00 |
| `evening` | 18:00 | 22:00 |

- 시간 확정 시 `confirmed_start_time`의 기본값은 chip 시작 시간이다. 제안자가 세부 조정할 수 있다.
- 시작 시간 세부 조정은 **chip 범위 안, 30분 단위**, chip 끝 시각은 고를 수 없다 (예: 오후 → 13:00~17:30) (2026-12-01 결정). `confirm_time` 함수가 검사한다.

### 4-2. 코스 칸 기준표 (PRD 7-3 · 초안)

시간 확정 시 기본 4칸의 `is_folded` 값을 정한다. 순서(`position`)도 표의 "표시할 칸" 순서대로 맞춘다.

| 확정 chip | 표시 (`is_folded = false`, 이 순서로) | 접어둠 (`is_folded = true`) |
|---|---|---|
| `all_day` | 점심 · 카페 · 쇼핑 · 저녁 | 없음 |
| `morning` | 카페 · 점심 | 쇼핑 · 저녁 |
| `afternoon` | 카페 · 쇼핑 | 점심 · 저녁 |
| `evening` | 저녁 · 카페 | 점심 · 쇼핑 |

- 사용자가 직접 추가한 칸(`custom`)은 기준표 적용 대상이 아니다. 그대로 둔다.
- 칸 편집은 시간 확정 뒤에만 가능하므로, 확정 시에는 항상 위 순서로 맞춘다 (2026-12-01)

### 4-3. 칸별 기본 소요 시간 (PRD 7-4)

| kind | 기본 `duration_minutes` |
|---|---|
| `lunch` | 60 |
| `cafe` | 90 |
| `shopping` | 120 |
| `dinner` | 120 |
| `custom` | 60 |

### 4-4. 캐릭터 id (DESIGN 7-9)

`character_id`에는 아래 12개만 허용한다.

`red-circle`, `red-diamond`, `orange-squircle`, `orange-triangle`, `yellow-hex`, `yellow-drop`, `green-arch`, `green-trapezoid`, `sky-octagon`, `sky-capsule`, `pink-clover`, `pink-leaf`

---

## 5. 주요 동작별 데이터 변화

| 동작 | 화면 | 누가 | 바뀌는 데이터 | 처리 방식 |
|---|---|---|---|---|
| 방 만들기 | 1 | 누구나 | `rooms` 1행 + `participants`(host) 1행 + `course_slots` 기본 4행 | DB 함수 `create_room` (한 번에 처리) |
| 입장 | 2 | 누구나 | `participants` 1행 (캐릭터 자동 배정) | DB 함수 `join_room` (안 쓰는 캐릭터 무작위 배정, 닉네임 중복 확인) |
| 캐릭터 바꾸기 | 참여자 목록 | 본인 | `participants.character_id` | 앱 → update |
| 가능 시간 제출·수정 | 3 | 본인 | `availabilities` 삭제 후 다시 저장, 첫 제출 시 `availability_submitted_at` | DB 함수 `save_availability` 권장 |
| 시간 확정 | 4 | 제안자 | `rooms.confirmed_*` + `course_slots.is_folded`·`position` | DB 함수 `confirm_time` (한 번에 처리) |
| 칸 추가·삭제·순서·소요 시간 | 5, 8 | 제안자 `[확인 필요]` | `course_slots` | 앱 → insert/update/delete |
| 후보 제안 | 6 | 참여자 | `places` 1행 | 앱 → insert (시간 확정 후, 칸 미확정일 때만) |
| 콕 / 콕 취소 | 7 | 본인 | `votes` 1행 추가 / 삭제 | 앱 → insert / delete |
| 칸 확정 | 7 | 제안자 | `course_slots.confirmed_place_id`, `confirmed_at` | DB 함수 `confirm_slot` (후보가 이 칸 소속인지 확인) |

> DB 함수(RPC): 여러 단계를 DB 안에서 한 번에 실행하는 함수. 중간에 하나라도 실패하면 전부 취소되어 "방은 생겼는데 칸이 없는" 상태가 생기지 않는다.

---

## 6. 저장하지 않고 계산하는 값

| 값 | 계산 방법 | 근거 |
|---|---|---|
| 현재 단계 (`시간 정하기` / `장소 정하기` / `당일 코스`) | `confirmed_date`가 비어 있으면 시간 정하기, 아니면 장소 정하기. 접지 않은 칸이 1개 이상 있고 **모두 확정되면 당일 코스** (2026-12-01 결정). 확정을 취소하면 다시 장소 정하기로 돌아간다 | DESIGN 7-7 |
| 히트맵 셀 인원 | 날짜 × chip별 `availabilities` 행 수 ÷ 전체 참여자 수. `하루 종일` 칸은 그 날짜에 오전·오후·저녁 3행이 다 있는 사람 수 | DESIGN 8장 (분모는 "전체 참여자") |
| 투표 인원 | 후보별 `votes` 행 수 | |
| 투표자 스티커 순서 | `votes.created_at` 오름차순, 단 내 스티커는 맨 앞 | DESIGN 7-9 |
| 타임라인 각 칸 시작·종료 시각 | `confirmed_start_time`부터 타임라인 대상 칸의 `duration_minutes`를 `position` 순으로 누적 | PRD 7-4 (이동 시간은 계산하지 않음) |
| "지금 갈 곳" | 현재 한국 시각이 포함된 칸 | PRD 7-4 (별도 저장 상태 없음) |
| 스티커 기울기 | 참여자 `id`로 -6°~6° 사이 값을 계산 (같은 id면 항상 같은 값) | DESIGN 7-9 |

- 타임라인 대상 칸: **접어두지 않은 칸**. 당일 코스 단계는 표시 칸이 모두 확정돼야 열리므로 곧 "접어두지 않은 확정 칸"과 같다 (2026-12-01 정리)
- 칸별 소요 시간은 30분 단위, 30분~4시간 (check 제약 · 2026-12-01 결정)
- 히트맵 분모는 아직 시간을 내지 않은 사람까지 포함한 **전체 참여자**다 (2026-12-01 결정)

---

## 7. 접근 권한 (RLS)

> RLS(Row Level Security): "이 사람은 이 행을 읽을 수 있다/쓸 수 있다"를 DB가 직접 검사하는 규칙. Supabase는 브라우저에서 DB에 바로 접근하므로, RLS가 없으면 링크를 모르는 사람도 데이터를 바꿀 수 있다.

### 7-1. 도우미 함수

- `is_room_member(room_id)`: 지금 사용자(`auth.uid()`)가 이 방 참여자인가
- `is_room_host(room_id)`: 지금 사용자가 이 방 제안자인가

### 7-2. 테이블별 권한

| 테이블 | 읽기 | 추가 | 수정 | 삭제 |
|---|---|---|---|---|
| `rooms` | 로그인(익명 포함)한 누구나 ¹ | DB 함수로만 | 제안자 (확정은 DB 함수로) | 없음 |
| `participants` | 로그인한 누구나 ¹ | DB 함수 `join_room`으로만 (`role`은 `guest`) | 본인 (닉네임·캐릭터 컬럼만 수정 권한) | 없음 |
| `availabilities` | 방 참여자 | 본인 | 본인 | 본인 |
| `course_slots` | 방 참여자 | 제안자, 시간 확정 후, `custom`만 | 제안자, 시간 확정 후 (이름·순서·접기·소요 시간 컬럼만) | 제안자, 시간 확정 후 |
| `places` | 방 참여자 | 방 참여자 본인 이름으로 (시간 확정 후, 접지 않은 칸, 칸 미확정) | 없음 | 제안한 사람·제안자 (칸 미확정) |
| `votes` | 방 참여자 | 본인 (접지 않고 확정 안 된 칸의 후보) | 없음 | 본인 (접지 않고 확정 안 된 칸의 후보) |

¹ 입장 화면(화면 2)에서 아직 참여하지 않은 사람에게도 방 이름·참여자 목록·현재 단계를 보여줘야 하기 때문. 방 id(uuid)는 추측이 불가능하므로 링크를 받은 사람만 사실상 접근할 수 있다.

- `role`을 `host`로 바꾸는 것은 누구도 직접 할 수 없다. 제안자는 `create_room` 함수로만 생긴다.
- `[확인 필요]` 방 삭제 기능 여부 (PRD에 없음)

---

## 8. 실시간 반영

- `[확인 필요]` 다른 사람의 투표·제안을 실시간으로 반영할지 (DESIGN 확인 필요 #10)
- 실시간으로 할 경우 Supabase Realtime을 켤 테이블: `participants`, `availabilities`, `places`, `votes`, `course_slots`, `rooms`
- 모든 하위 테이블에 `room_id`를 둔 이유: 실시간 구독과 권한 검사를 "이 방" 기준으로 바로 걸러내기 위해서다.
- `[확인 필요]` Supabase Realtime이 RLS를 적용한 상태로 동작하는 방식과 설정법은 공식 문서로 확인한다.

---

## 9. SQL 초안

> 아래는 출발점이다. 실제 적용 전 `[확인 필요]` 항목을 결정하고, Supabase 마이그레이션 파일로 나눠 관리한다.
> RLS 정책은 대표 예시만 적었다. 7-2 표를 기준으로 나머지를 작성한다.

```sql
-- ===== 값 목록 =====
create type time_chip as enum ('all_day', 'morning', 'afternoon', 'evening');
create type slot_kind as enum ('lunch', 'cafe', 'shopping', 'dinner', 'custom');
create type place_source as enum ('search', 'link');
create type participant_role as enum ('host', 'guest');

-- ===== rooms =====
create table rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  date_start date not null,
  date_end date not null,
  confirmed_date date,
  confirmed_chip time_chip,
  confirmed_start_time time,
  confirmed_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (date_end >= date_start),
  check (
    (confirmed_date is null) = (confirmed_chip is null)
    and (confirmed_chip is null) = (confirmed_start_time is null)
  ),
  check (confirmed_date is null or confirmed_date between date_start and date_end)
);

-- ===== participants =====
create table participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null check (char_length(trim(nickname)) > 0),
  character_id text not null check (character_id in (
    'red-circle', 'red-diamond', 'orange-squircle', 'orange-triangle',
    'yellow-hex', 'yellow-drop', 'green-arch', 'green-trapezoid',
    'sky-octagon', 'sky-capsule', 'pink-clover', 'pink-leaf'
  )),
  role participant_role not null default 'guest',
  availability_submitted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (room_id, user_id)
);
create unique index participants_one_host_per_room
  on participants (room_id) where role = 'host';

-- ===== availabilities =====
create table availabilities (
  participant_id uuid not null references participants(id) on delete cascade,
  room_id uuid not null references rooms(id) on delete cascade,
  date date not null,
  chip time_chip not null,
  created_at timestamptz not null default now(),
  primary key (participant_id, date, chip)
);
create index availabilities_room_idx on availabilities (room_id);

-- ===== course_slots =====
create table course_slots (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  kind slot_kind not null,
  name text not null check (char_length(trim(name)) > 0),
  position int not null,
  is_folded boolean not null default false,
  duration_minutes int not null check (duration_minutes > 0),
  confirmed_place_id uuid,          -- places 생성 후 외래키 추가
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index course_slots_room_idx on course_slots (room_id, position);

-- ===== places =====
create table places (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  slot_id uuid not null references course_slots(id) on delete cascade,
  proposed_by uuid not null references participants(id) on delete cascade,
  source place_source not null,
  name text not null check (char_length(trim(name)) > 0),
  address text,
  lat double precision,
  lng double precision,
  external_place_id text,           -- [확인 필요] 카카오 API 항목 확인 후 확정
  external_url text,
  created_at timestamptz not null default now(),
  check (source = 'link' or (lat is not null and lng is not null))
);
create index places_slot_idx on places (slot_id);

alter table course_slots
  add constraint course_slots_confirmed_place_fk
  foreign key (confirmed_place_id) references places(id) on delete set null;

-- ===== votes =====
create table votes (
  place_id uuid not null references places(id) on delete cascade,
  participant_id uuid not null references participants(id) on delete cascade,
  room_id uuid not null references rooms(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (place_id, participant_id)
);
create index votes_room_idx on votes (room_id);

-- ===== 도우미 함수 =====
create function is_room_member(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from participants where room_id = rid and user_id = auth.uid()
  );
$$;

create function is_room_host(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from participants
    where room_id = rid and user_id = auth.uid() and role = 'host'
  );
$$;

-- ===== RLS 켜기 (모든 테이블) =====
alter table rooms enable row level security;
alter table participants enable row level security;
alter table availabilities enable row level security;
alter table course_slots enable row level security;
alter table places enable row level security;
alter table votes enable row level security;

-- ===== RLS 정책 예시: votes =====
create policy "votes: 방 참여자 읽기" on votes
  for select using (is_room_member(room_id));

create policy "votes: 본인 콕 (칸 미확정)" on votes
  for insert with check (
    participant_id in (
      select id from participants
      where user_id = auth.uid() and room_id = votes.room_id
    )
    and exists (
      select 1 from places p join course_slots s on s.id = p.slot_id
      where p.id = votes.place_id and s.confirmed_place_id is null
    )
  );

create policy "votes: 본인 콕 취소 (칸 미확정)" on votes
  for delete using (
    participant_id in (select id from participants where user_id = auth.uid())
    and exists (
      select 1 from places p join course_slots s on s.id = p.slot_id
      where p.id = votes.place_id and s.confirmed_place_id is null
    )
  );

-- TODO: create_room, save_availability, confirm_time, confirm_slot 함수
-- TODO: 7-2 표 기준 나머지 테이블 정책
```

---

## 10. 확인 필요 항목

| # | 항목 | 관련 | 비고 |
|---|---|---|---|
| 1 | ~~Supabase 익명 로그인 사용 가능 여부·설정~~ | 1-1 | → 사용 가능 (확인 · 2026-12-01). CAPTCHA 여부만 남음 |
| 2 | ~~다른 기기 재입장 시 같은 닉네임 처리~~ | 1-2, 3-2 | → 막기 (결정 · 2026-12-01). 제안자가 다른 기기로 오면 확정 권한이 없는 점은 MVP에서 허용 |
| 3 | ~~제안자 닉네임 입력 시점~~ | 3-2 | → 방 만들 때 (결정 · 2026-12-01) |
| 4 | ~~카카오맵 장소 검색 API 제공 항목과 컬럼 연결~~ | 3-5 | → 3-5 연결표 (결정 · 2026-12-01) |
| 5 | ~~칸 추가·삭제·순서 변경 권한~~ | 3-4, 7-2 | → 제안자만, 시간 확정 뒤 (결정 · 2026-12-01) |
| 6 | 시간 확정 변경 가능 여부 | 3-1 | 변경 시 칸·후보 처리 방식 포함 |
| 7 | ~~칸 확정 취소 가능 여부~~ | 3-4 | → 제안자가 취소 가능 (결정 · 2026-12-01) |
| 8 | ~~접어둔 칸에서 후보 제안·투표 가능 여부, 표시 칸으로 옮기기~~ | 3-4 | → 보기만, 제안자가 코스에 넣기 가능 (결정 · 2026-12-01) |
| 9 | ~~`하루 종일` chip 저장·해석 방식~~ | 3-3 | → 저장 안 함, 셋 다 있으면 하루 종일 (결정 · 2026-12-01) |
| 10 | ~~당일 코스 단계로 넘어가는 조건~~ | 6장 | → 표시 칸이 모두 확정되면 (결정 · 2026-12-01) |
| 11 | ~~타임라인 시간 계산 대상 칸~~ | 6장 | → 접어두지 않은 칸(모두 확정 상태) (결정 · 2026-12-01) |
| 12 | ~~히트맵 분모에 미제출 참여자 포함 여부~~ | 6장 | → 포함, 전체 참여자 (결정 · 2026-12-01) |
| 13 | ~~후보 삭제 가능 여부, 같은 장소 중복 제안~~ | 3-5 | → 제안한 사람·제안자 삭제, 같은 칸 중복 막기 (결정 · 2026-12-01) |
| 14 | 실시간 반영 여부와 Realtime + RLS 설정 | 8장 | DESIGN 확인 필요 #10 |
| 15 | ~~글자 수 제한~~ (약속 이름 20자, 닉네임 10자, 칸 이름 10자), ~~날짜 범위 최대 일수~~ 14일 | 3-1, 3-2, 3-4 | → 모두 결정 (2026-12-01) |
| 16 | 짧은 공유 링크(`share_code`) 필요 여부 | 3-1 | |
| 17 | ~~시작 시간 세부 조정 범위~~ | 4-1 | → chip 범위 안, 30분 단위 (결정 · 2026-12-01) |
| 18 | 동시 입장 시 캐릭터 중복 허용 | 3-2 | |
