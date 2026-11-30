// 장소 검색 (카카오 로컬 API "키워드로 장소 검색"을 서버에서 대신 호출)
// REST API 키는 서버 전용이라 브라우저에 노출하지 않는다. (CLAUDE.md 6-4)
import type { KakaoKeywordSearchResponse, PlaceSearchResult } from "@/lib/kakao/types";

const KAKAO_KEYWORD_URL = "https://dapi.kakao.com/v2/local/search/keyword.json";
const MAX_QUERY_LENGTH = 100;

function fail(message: string, status: number) {
  return Response.json({ ok: false, message } satisfies PlaceSearchResult, { status });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("query") ?? "").trim();
  const page = searchParams.get("page") ?? "1";

  if (!query) return fail("검색할 장소 이름을 입력해 주세요.", 400);
  if (query.length > MAX_QUERY_LENGTH) return fail("검색어가 너무 길어요. 짧게 줄여 주세요.", 400);

  const restKey = process.env.KAKAO_REST_API_KEY;
  if (!restKey) {
    // 개발자용 안내. 서비스 화면 문구는 화면 6을 만들 때 다시 정한다.
    return fail("서버에 KAKAO_REST_API_KEY가 설정되지 않았어요. .env.local을 확인해 주세요.", 500);
  }

  // size 최대 15, page 최대 45 (공식 문서)
  const url = `${KAKAO_KEYWORD_URL}?${new URLSearchParams({ query, page, size: "15" })}`;

  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `KakaoAK ${restKey}` },
      cache: "no-store",
    });
  } catch {
    return fail("장소 검색 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.", 502);
  }

  if (!res.ok) {
    // 테스트 단계라 카카오 응답 본문을 서버 로그에만 남긴다 (화면에는 코드 노출 안 함)
    console.error("[places/search] kakao error", res.status, await res.text().catch(() => ""));
    const message =
      res.status === 401 || res.status === 403
        ? "카카오 키 또는 앱 설정을 확인해 주세요. (카카오맵 사용 설정 ON 여부 포함)"
        : "장소를 찾지 못했어요. 잠시 후 다시 시도해 주세요.";
    return fail(message, 502);
  }

  const data = (await res.json()) as KakaoKeywordSearchResponse;
  return Response.json({
    ok: true,
    places: data.documents,
    isEnd: data.meta.is_end,
    totalCount: data.meta.total_count,
  } satisfies PlaceSearchResult);
}
