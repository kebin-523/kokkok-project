// UserPromptSubmit 훅: 사용자가 입력한 프롬프트를 시간과 함께 기록한다.
// 주의: 이 훅이 stdout에 무언가 출력하면 대화에 끼어들므로 절대 출력하지 않는다.
const { projectDir, nowKST, appendLog, runSafely } = require('./log-utils');

runSafely((input) => {
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  if (!prompt) return;

  const { time } = nowKST();
  const session = input.session_id ? ` \`세션 ${String(input.session_id).slice(0, 6)}\`` : '';
  const quoted = prompt
    .split(/\r?\n/)
    .map((line) => (line ? `> ${line}` : '>'))
    .join('\n');

  appendLog(projectDir(input), `\n## ${time} · 프롬프트${session}\n${quoted}\n\n`);
});
