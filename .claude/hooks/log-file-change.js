// PostToolUse(Edit|Write) 훅: 바뀐 파일의 "경로만" 기록한다. 파일 내용은 절대 읽거나 쓰지 않는다.
const path = require('path');
const { LOG_DIR_REL, projectDir, nowKST, appendLog, toRelative, isSecret, runSafely } = require('./log-utils');

const PLANNING_DOCS = ['PRD.md', 'DESIGN.md'];

function tagFor(rel) {
  if (rel === 'CLAUDE.md' || rel.startsWith('.claude/')) return ' **[프롬프트 변경]**';
  if (PLANNING_DOCS.includes(rel)) return ' **[기획 문서 변경]**';
  return '';
}

function actionFor(input) {
  if (input.tool_name === 'Edit') return '파일 수정';
  const type = input.tool_response && input.tool_response.type;
  if (type === 'create') return '파일 생성';
  if (type === 'update') return '파일 덮어쓰기';
  return '파일 작성';
}

runSafely((input) => {
  const filePath = input.tool_input && input.tool_input.file_path;
  if (!filePath) return;

  const root = projectDir(input);
  const rel = toRelative(root, filePath);

  // 비밀 파일은 경로도 남기지 않는다.
  if (isSecret(filePath, rel)) return;
  // 기록 파일 자체의 변경(/ai-retro 결과 저장 등)은 남기지 않는다.
  if (rel && (rel === LOG_DIR_REL || rel.startsWith(`${LOG_DIR_REL}/`))) return;

  const { time } = nowKST();
  const shown = rel ? `\`${rel}\`${tagFor(rel)}` : `(프로젝트 밖) \`${path.basename(filePath)}\``;
  appendLog(root, `- ${time} · ${actionFor(input)} · ${shown}\n`);
});
