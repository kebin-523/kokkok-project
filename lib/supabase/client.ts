// 브라우저용 Supabase 클라이언트 (익명 로그인 세션은 브라우저에 저장돼 재방문 시 그대로 유지된다)
// 공식 문서 주의사항: 익명 사용자 정보가 정적 렌더링에 캐시되지 않도록 사용자별 데이터는 브라우저에서만 다룬다.
import { createClient, isAuthApiError, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL 또는 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY가 설정되지 않았어요.");
  }
  client = createClient(url, key);
  return client;
}

/**
 * 서버가 "이 세션은 더 이상 쓸 수 없다"고 답한 경우만 true.
 * (익명 사용자가 지워졌거나, 세션·토큰이 무효일 때)
 * 네트워크 오류·서버 오류는 false — 잠깐 끊겼다고 세션을 버리면 제안자 권한을 잃기 때문이다.
 */
const INVALID_SESSION_CODES = new Set(["user_not_found", "session_not_found", "bad_jwt", "refresh_token_not_found"]);
function isInvalidSession(error: unknown): boolean {
  if (!isAuthApiError(error)) return false;
  return INVALID_SESSION_CODES.has(error.code ?? "") || error.status === 401 || error.status === 403;
}

async function signInFresh(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) throw error ?? new Error("anonymous sign-in failed");
  return data.user.id;
}

/**
 * 이 브라우저의 auth.uid()를 돌려준다.
 * - 세션이 없으면 익명 로그인한다.
 * - 저장된 세션이 무효면(예: 익명 사용자가 DB에서 지워짐) 지우고 새로 익명 로그인한다.
 *   이때는 새 사람으로 인식되므로, 예전 방에는 다시 입장해야 한다.
 */
export async function ensureSignedIn(): Promise<string> {
  const supabase = getSupabase();
  const { data, error: sessionError } = await supabase.auth.getSession();

  if (!data.session) {
    if (sessionError && isInvalidSession(sessionError)) await supabase.auth.signOut({ scope: "local" });
    return signInFresh(supabase);
  }

  // 저장된 세션이 서버에서도 유효한지 확인한다 (getSession은 브라우저 저장값만 읽는다)
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userData.user) return userData.user.id;
  if (userError && isInvalidSession(userError)) {
    await supabase.auth.signOut({ scope: "local" });
    return signInFresh(supabase);
  }
  // 네트워크 문제 등으로 확인하지 못했으면 저장된 세션을 그대로 쓴다
  return data.session.user.id;
}
