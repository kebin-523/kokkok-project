import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KakaoMapTest } from "./kakao-map-test";

// 개발용 테스트 페이지 (CLAUDE.md 3-1: 카카오맵 API 연결 테스트를 가장 먼저 한다)
// 서비스 화면이 아니므로 배포(production 빌드)에서는 404로 막고, npm run dev 에서만 열린다.

export const metadata: Metadata = {
  title: "카카오맵 연결 테스트 · 콕콕",
  robots: { index: false },
};

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <KakaoMapTest />;
}
