import { Suspense } from "react";
import { connection } from "next/server";
import { todayKST } from "@/lib/date";
import { CreateRoom } from "./create-room";

// 화면 1. 방 만들기 (제안자) — PRD 7-1
export default function Page() {
  return (
    <Suspense>
      <CreateRoomWithToday />
    </Suspense>
  );
}

// "오늘"은 빌드 시각이 아니라 요청 시각(한국 시간) 기준이어야 해서 요청 때 계산한다
async function CreateRoomWithToday() {
  await connection();
  return <CreateRoom today={todayKST()} />;
}
