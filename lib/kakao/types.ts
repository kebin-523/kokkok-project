// 카카오 로컬 API "키워드로 장소 검색" 응답 형식.
// 출처: https://developers.kakao.com/docs/latest/ko/local/dev-guide (2026-12-01 확인)
// JavaScript SDK의 services.Places.keywordSearch 결과 항목도 같은 필드 이름을 쓴다.

export type KakaoPlace = {
  id: string; // 장소 ID
  place_name: string; // 장소명, 업체명
  category_name: string; // 카테고리 이름
  category_group_code: string; // 주요 카테고리 그룹 코드
  category_group_name: string; // 주요 카테고리 그룹명
  phone: string; // 전화번호
  address_name: string; // 지번 주소 전체
  road_address_name: string; // 도로명 주소 전체
  x: string; // 경도 (longitude)
  y: string; // 위도 (latitude)
  place_url: string; // 카카오맵 장소 상세 페이지 URL
  distance?: string; // 중심 좌표까지 거리(m). x, y를 보낸 경우에만
};

export type KakaoKeywordSearchResponse = {
  meta: {
    total_count: number;
    pageable_count: number;
    is_end: boolean;
  };
  documents: KakaoPlace[];
};

// 우리 서버(/api/places/search)가 돌려주는 형식
export type PlaceSearchResult =
  | { ok: true; places: KakaoPlace[]; isEnd: boolean; totalCount: number }
  | { ok: false; message: string };
