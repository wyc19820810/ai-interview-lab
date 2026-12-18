import { requireUser } from "../lib/auth";
import { requestDeepSeek } from "../lib/deepseek";
import {
  normalizePosition,
  POSITION_VALUES,
} from "../../shared/interview-config";
import {
  normalizeInterviewMessages,
  validateInterviewMessages,
} from "../lib/messages";
import { buildResumeReference } from "../lib/resume-context";
import { normalizeResumeContext } from "../../shared/resume-config";
import {
  buildKnowledgeBasePrompt,
  getKnowledgeBasePromptContext,
} from "../lib/knowledge-base";
import { validateInterviewReport } from "../lib/interview-records";
import { buildPlanSystemPrompt } from "../lib/plan-prompt";
import {
  buildInterviewHistoryReference,
  getPreviousInterviewsForUser,
} from "../lib/interview-history";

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

  const {
    position,
    messages,
    resumeText,
    report,
    endedAt,
    excludeInterviewId,
  } = body || {};
  const normalizedPosition = normalizePosition(position);

  if (!POSITION_VALUES.includes(normalizedPosition)) {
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

  let normalizedReport = null;

  if (report !== undefined && report !== null) {
    const reportResult = validateInterviewReport(report, normalizedPosition);

    if (reportResult.error) {
      return Response.json({ error: reportResult.error }, { status: 400 });
    }

    normalizedReport = reportResult.report;
  }

  let previousInterviews = [];

  try {
    previousInterviews = await getPreviousInterviewsForUser(auth.user.id, {
      endedAt,
      excludeInterviewId,
    });
  } catch (error) {
    console.error("读取历史面试失败：", error);
  }

  const historyReference = buildInterviewHistoryReference(previousInterviews, {
    currentPosition: normalizedPosition,
    includePlan: true,
  });

  const history = normalizeInterviewMessages(messages);
  let knowledgeBaseReference = [];

  try {
    const knowledgeBaseContext = await getKnowledgeBasePromptContext({
      position: normalizedPosition,
      messages: history,
    });
    knowledgeBaseReference = buildKnowledgeBasePrompt(knowledgeBaseContext, {
      mode: "plan",
    });
  } catch (error) {
    console.error("读取本地知识库失败：", error);
  }

  const systemPrompt = buildPlanSystemPrompt({
    position: normalizedPosition,
    report: normalizedReport,
    resumeReference: buildResumeReference(resume.text, "plan"),
    knowledgeBaseReference,
    historyReference,
  });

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
