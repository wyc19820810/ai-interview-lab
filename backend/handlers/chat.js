import { requireUser } from "../lib/auth";
import { requestDeepSeek } from "../lib/deepseek";
import { getDifficulty, POSITION_VALUES } from "../../shared/interview-config";
import {
  normalizeInterviewMessages,
  validateInterviewMessages,
} from "../lib/messages";
import { buildResumeReference } from "../lib/resume-context";
import { normalizeResumeContext } from "../../shared/resume-config";

export async function POST(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  let body;

  try {
    body = await request.json();
  } catch (error) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const { position, difficulty, stressMode, brainTeaser, messages, resumeText } =
    body || {};

  if (!POSITION_VALUES.includes(position)) {
    return Response.json({ error: "请选择有效的面试岗位。" }, { status: 400 });
  }

  const messageError = validateInterviewMessages(messages, {
    allowEmpty: true,
  });

  if (messageError) {
    return Response.json({ error: messageError }, { status: 400 });
  }

  const resume = normalizeResumeContext(resumeText);

  if (!resume.ok) {
    return Response.json({ error: resume.error }, { status: 400 });
  }

  const candidateName = auth.user.nickname;
  const difficultyOption = getDifficulty(difficulty);
  const isStress = stressMode === true;
  const hasBrainTeaser = brainTeaser === true;
  const history = normalizeInterviewMessages(messages);

  const toneRule = isStress
    ? "语气要严厉、挑剔，模拟多位面试官的压力面，不断质疑和追问候选人的回答，指出漏洞。"
    : "语气温和、鼓励，对候选人回答得好的地方给予肯定，再自然地继续追问。";

  const brainTeaserRule = hasBrainTeaser
    ? "在专业问题之外，穿插 1-2 道脑筋急转弯或开放性思维题，考察候选人的应变与创新思维。"
    : "";

  const systemPrompt = [
    `你是一位资深${position}岗位面试官，正在面试候选人「${candidateName}」。`,
    `当前面试难度为「${difficultyOption.value}」：${difficultyOption.rule}`,
    toneRule,
    brainTeaserRule,
    ...buildResumeReference(resume.text, "interview"),
    "面试开始时，请先简短打招呼（称呼候选人昵称），然后提出第一道专业题。",
    "之后根据候选人的每次回答先简短评价，再进行追问。每次只问一个问题，不要一次提出多个问题。",
    "全程使用中文，围绕岗位相关技能提问，并根据完整对话历史保持上下文连贯。",
  ]
    .filter(Boolean)
    .join("\n");

  const interviewMessages =
    history.length === 0
      ? [{ role: "user", content: "你好，请开始面试。" }]
      : history;

  const result = await requestDeepSeek({
    messages: [{ role: "system", content: systemPrompt }, ...interviewMessages],
  });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return Response.json({ reply: result.content });
}
