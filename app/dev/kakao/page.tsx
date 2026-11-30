import type { Metadata } from "next";
import { KakaoMapTest } from "./kakao-map-test";

// 개발용 테스트 페이지 (CLAUDE.md 3-1: 카카오맵 API 연결 테스트를 가장 먼저 한다)
// 서비스 화면이 아니므로 화면 1~8 작업이 끝나면 지우거나 배포에서 막는다.
// TODO(확인 필요): 배포 전에 이 페이지를 지울지, 개발 환경에서만 열리게 할지

export const metadata: Metadata = {
  title: "카카오맵 연결 테스트 · 콕콕",
  robots: { index: false },
};

export default function Page() {
  return <KakaoMapTest />;
}
