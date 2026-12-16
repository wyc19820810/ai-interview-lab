import { requireUser } from "../lib/auth";
import { requestDeepSeek } from "../lib/deepseek";
import { POSITION_VALUES } from "../../shared/interview-config";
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

  const { position, messages, resumeText } = body || {};

  if (!POSITION_VALUES.includes(position)) {
    return Response.json({ error: "请选择有效的面试岗位。" }, { status: 400 });
  }

  const messageError = validateInterviewMessages(messages, {
    emptyMessage: "对话历史为空，无法生成提升方案。",
  });

  if (messageError) {
    return Response.json({ error: messageError }, { status: 400 });
  }

  const resume = normalizeResumeContext(resumeText);

  if (!resume.ok) {
    return Response.json({ error: resume.error }, { status: 400 });
  }

  const history = normalizeInterviewMessages(messages);

  const systemPrompt = [
    `你是一位资深${position}岗位面试官兼职业导师，面试已经结束。`,
    "请你根据候选人在本次面试中的真实表现，生成一份个性化的提升方案。",
    "要求：",
    "1. 先指出候选人本次面试中暴露的 2-3 个核心薄弱点（结合具体回答，不要空泛）；",
    "2. 针对每个薄弱点给出可执行的学习路径：推荐知识点、练习方向、可操作的下一步行动；",
    "3. 给出 1-2 条鼓励性的总结，帮助候选人建立信心；",
    "4. 全程使用中文，结构清晰，使用小标题和要点列表，便于阅读；",
    "5. 直接返回方案正文，不要输出任何前后解释，不要用 markdown 代码块包裹整体内容。",
    ...buildResumeReference(resume.text, "plan"),
  ].join("\n");

  const result = await requestDeepSeek({
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `以下是完整面试记录（JSON 格式）：\n${JSON.stringify(history)}`,
      },
    ],
  });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return Response.json({ plan: result.content });
}
