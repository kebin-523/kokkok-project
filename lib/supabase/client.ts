// 브라우저용 Supabase 클라이언트 (익명 로그인 세션은 브라우저에 저장돼 재방문 시 그대로 유지된다)
// 공식 문서 주의사항: 익명 사용자 정보가 정적 렌더링에 캐시되지 않도록 사용자별 데이터는 브라우저에서만 다룬다.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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

/** 로그인 세션이 없으면 익명 로그인한다. 이 브라우저의 auth.uid()를 돌려준다. */
export async function ensureSignedIn(): Promise<string> {
  const supabase = getSupabase();
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: signIn, error } = await supabase.auth.signInAnonymously();
  if (error || !signIn.user) throw error ?? new Error("anonymous sign-in failed");
  return signIn.user.id;
}
