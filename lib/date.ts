// 날짜는 한국 시간(Asia/Seoul) 기준 (CLAUDE.md 7장). 'YYYY-MM-DD' 문자열로 다룬다.

export function todayKST(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
}

/** 'YYYY-MM-DD'에 days일을 더한다 (시간대 영향 없이 날짜만 계산) */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** 두 날짜 사이 일수, 시작·끝 포함 */
export function daysInclusive(start: string, end: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(end) - toUtc(start)) / 86_400_000) + 1;
}

/** '2026-12-05' → '12월 5일 (토)' */
export function formatKoreanDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const weekday = new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
  return `${m}월 ${d}일 (${weekday})`;
}

/** '2026-12-05' → '12/5 (토)' (좁은 표에서 쓰는 짧은 형식) */
export function formatShortDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const weekday = new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
  return `${m}/${d} (${weekday})`;
}

/** '14:30' 또는 '14:30:00' → '오후 2시 30분' */
export function formatKoreanTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h < 12 ? "오전" : "오후";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${period} ${hour12}시${m ? ` ${m}분` : ""}`;
}

/** 'HH:MM' 사이를 step분 간격으로 나눈다. 끝 시각은 넣지 않는다. */
export function timeOptions(start: string, end: string, stepMinutes: number): string[] {
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const out: string[] = [];
  for (let t = toMin(start); t < toMin(end); t += stepMinutes) {
    out.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
  }
  return out;
}
