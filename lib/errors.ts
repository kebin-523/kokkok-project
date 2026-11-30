// Supabase 오류는 Error 인스턴스가 아닐 수 있어서 message를 꺼내는 함수를 따로 둔다
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message);
  return "";
}
