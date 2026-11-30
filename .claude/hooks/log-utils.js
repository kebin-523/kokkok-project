// AI 작업 기록 훅 공통 함수.
// 원칙: 어떤 오류가 나도 사용자 작업을 멈추지 않는다 (항상 exit 0, 화면 출력 없음).
const fs = require('fs');
const path = require('path');

const LOG_DIR_REL = 'docs/ai-log';

// 경로도 남기지 않을 비밀 파일 (파일 이름 기준, 대소문자 무시)
const SECRET_NAME_PATTERNS = [
  /^\.env$/i,
  /^\.env\..+/i,
  /\.pem$/i,
  /\.key$/i,
  /^credentials/i,
  /^secrets?/i,
  /^id_rsa/i,
  /^id_ed25519/i,
];
const SECRET_REL_PATHS = ['.claude/settings.local.json'];

function readInput() {
  try {
    const raw = fs.readFileSync(0, 'utf8');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function projectDir(input) {
  return process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
}

// 한국 시간 기준 { date: 'YYYY-MM-DD', time: 'HH:MM:SS' }
function nowKST() {
  const s = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).format(new Date());
  const [date, time] = s.split(' ');
  return { date, time };
}

// 날짜별 로그 파일 끝에 내용을 덧붙인다. 파일이 없으면 제목과 함께 만든다.
function appendLog(root, text) {
  const { date } = nowKST();
  const dir = path.join(root, LOG_DIR_REL);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${date}.md`);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, `# AI 작업 기록 · ${date}\n`, 'utf8');
  }
  fs.appendFileSync(file, text, 'utf8');
}

// 프로젝트 기준 상대 경로 (슬래시 통일). 프로젝트 밖이면 null.
function toRelative(root, filePath) {
  if (!filePath) return null;
  const rel = path.relative(root, path.resolve(root, filePath)).split(path.sep).join('/');
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return rel;
}

function isSecret(filePath, rel) {
  const base = path.basename(filePath || '');
  if (SECRET_NAME_PATTERNS.some((re) => re.test(base))) return true;
  if (rel && SECRET_REL_PATHS.includes(rel.toLowerCase())) return true;
  return false;
}

// 훅 본문을 감싸서 실패해도 조용히 정상 종료한다.
function runSafely(fn) {
  try {
    fn(readInput());
  } catch {
    // 기록 실패는 무시한다. 사용자 작업이 우선이다.
  }
  process.exit(0);
}

module.exports = { LOG_DIR_REL, projectDir, nowKST, appendLog, toRelative, isSecret, runSafely };
