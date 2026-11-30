// Stop 훅: Claude가 답변을 마쳤을 때, 화면 파일은 바뀌었는데 docs/design-log/ 는 그대로면 알림만 띄운다.
// - 자동으로 기록하지 않는다. 사용자에게 systemMessage로 묻기만 한다.
// - 같은 변경 상태로는 한 번만 알린다 (.claude/.design-log-notified 에 마지막 상태 저장, gitignore 대상).
// - 어떤 오류가 나도 작업을 멈추지 않는다 (항상 exit 0).
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const MESSAGE = "화면이 바뀌었어요. /design-log로 기록할까요?";

// 화면 파일: app 안의 tsx(개발용 dev·서버 api 제외), components, 전역 스타일
function isScreenFile(rel) {
  if (/^app\/(dev|api)\//.test(rel)) return false;
  return /^app\/.+\.tsx$/.test(rel) || /^components\/.+\.tsx$/.test(rel) || rel === "app/globals.css";
}

function main() {
  try {
    fs.readFileSync(0, "utf8"); // 입력은 쓰지 않지만 비워 둔다
  } catch {}

  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

  // 커밋되지 않은 변경 (수정·새 파일)
  const changed = git("status", "--porcelain", "-uall", "-z")
    .split("\0")
    .filter(Boolean)
    .map((line) => line.slice(3).replace(/\\/g, "/"));

  const screenFiles = changed.filter(isScreenFile).sort();
  if (screenFiles.length === 0) return;
  if (changed.some((f) => f.startsWith("docs/design-log/"))) return;

  // 변경 내용이 같으면 다시 알리지 않는다
  const diff = git("diff", "--", ...screenFiles);
  const state = crypto.createHash("sha1").update(screenFiles.join("\n") + "\n" + diff).digest("hex");
  const stateFile = path.join(root, ".claude", ".design-log-notified");
  let last = "";
  try {
    last = fs.readFileSync(stateFile, "utf8").trim();
  } catch {}
  if (last === state) return;
  fs.writeFileSync(stateFile, state + "\n", "utf8");

  process.stdout.write(JSON.stringify({ systemMessage: MESSAGE }));
}

try {
  main();
} catch {
  // 알림 실패는 무시한다
}
process.exit(0);
