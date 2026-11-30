import { Suspense } from "react";
import type { Metadata } from "next";
import { RoomView } from "./room-view";

// 화면 2. 링크로 입장 (참여자) + 방 상단(방 이름·단계·참여자 목록) — PRD 7-1
// 방 데이터는 익명 로그인 세션이 필요해서 브라우저에서 불러온다 (Supabase 문서: 익명 사용자 정보가 정적 렌더링에 섞이지 않게)

export const metadata: Metadata = {
  title: "콕콕 약속 방",
  description: "함께 날짜와 장소를 콕 찍어 정해요",
};

export default function Page({ params }: PageProps<"/r/[id]">) {
  return (
    <Suspense>
      <RoomView params={params} />
    </Suspense>
  );
}
