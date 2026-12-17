import { requireUser } from "../lib/auth";
import { requestDeepSeek } from "../lib/deepseek";
import {
  calculateTotalScore,
  getPositionEvaluation,
  normalizePosition,
  POSITION_VALUES,
  SCORE_DIMENSIONS,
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

function clampScore(value) {
  const score = Number(value);

  if (!Number.isFinite(score)) {
    return null;
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

function parseReport(text) {
  const cleaned = String(text).replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1 || end < start) {
    return null;
  }

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch (error) {
    return null;
  }
}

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
  const normalizedPosition = normalizePosition(position);

  if (!POSITION_VALUES.includes(normalizedPosition)) {
    return Response.json({ error: "请选择有效的面试岗位。" }, { status: 400 });
  }

  const messageError = validateInterviewMessages(messages, {
    emptyMessage: "对话历史为空，无法生成报告。",
  });

  if (messageError) {
    return Response.json({ error: messageError }, { status: 400 });
  }

  const resume = normalizeResumeContext(resumeText);

  if (!resume.ok) {
    return Response.json({ error: resume.error }, { status: 400 });
  }

  const history = normalizeInterviewMessages(messages);
  const evaluation = getPositionEvaluation(normalizedPosition);
  const scoreGuide = SCORE_DIMENSIONS.map(
    (dimension) =>
      `- ${dimension.key}：${dimension.label}——${evaluation.criteria[dimension.key]}`
  ).join("\n");
  const weightGuide = SCORE_DIMENSIONS.map(
    (dimension) =>
      `${dimension.key} 占 ${Math.round(
        (evaluation.weights[dimension.key] ?? dimension.weight) * 100
      )}%`
  ).join("、");

  let knowledgeBaseReference = [];

  try {
    const knowledgeBaseContext = await getKnowledgeBasePromptContext({
      position: normalizedPosition,
      messages: history,
    });
    knowledgeBaseReference = buildKnowledgeBasePrompt(knowledgeBaseContext, {
      mode: "report",
    });
  } catch (error) {
    console.error("读取本地知识库失败：", error);
  }

  const systemPrompt = [
    `你是一位资深${normalizedPosition}岗位面试官，现在面试已经结束，请你根据完整面试记录为候选人打分。`,
    `岗位评估重点：${evaluation.focus}`,
    "打分维度共 5 个，每个维度都是 0-100 的整数：",
    scoreGuide,
    `totalScore 为综合得分，按 ${weightGuide} 计算，结果保留 1 位小数。`,
    "feedback 为一段详细、具体、可执行的中文改进建议，结合候选人的真实回答，指出优点、不足和下一步提升方向。",
    ...buildResumeReference(resume.text, "report"),
    ...knowledgeBaseReference,
    "严格只返回一个 JSON 对象，不要输出任何解释文字，不要使用 markdown 代码块。",
    'JSON 结构必须是：{"knowledge": 数字, "experience": 数字, "communication": 数字, "logic": 数字, "match": 数字, "totalScore": 数字, "feedback": "字符串"}',
  ].join("\n");

  const result = await requestDeepSeek({
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `以下是我与候选人的完整面试记录（JSON 格式）：\n${JSON.stringify(history)}`,
      },
    ],
    jsonMode: true,
  });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  const parsed = parseReport(result.content);

  if (!parsed) {
    return Response.json({ error: "评分结果解析失败，请重试。" }, { status: 502 });
  }

  const knowledge = clampScore(parsed.knowledge);
  const experience = clampScore(parsed.experience);
  const communication = clampScore(parsed.communication);
  const logic = clampScore(parsed.logic);
  const match = clampScore(parsed.match);
  const feedback = typeof parsed.feedback === "string" ? parsed.feedback.trim() : "";

  if (
    knowledge === null ||
    experience === null ||
    communication === null ||
    logic === null ||
    match === null ||
    !feedback
  ) {
    return Response.json({ error: "评分结果格式不正确，请重试。" }, { status: 502 });
  }

  const scores = {
    knowledge,
    experience,
    communication,
    logic,
    match,
  };

  return Response.json({
    ...scores,
    totalScore: calculateTotalScore(scores, normalizedPosition),
    feedback,
  });
}
