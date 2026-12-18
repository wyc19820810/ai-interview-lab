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
import {
  buildFallbackHistoryComparison,
  buildHistoryComparisonMetadata,
  buildInterviewHistoryReference,
  getPreviousInterviewsForUser,
  normalizeHistoryAnalysis,
} from "../lib/interview-history";
import { ensureReportAnalysis } from "../lib/report-analysis";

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

  const {
    position,
    messages,
    resumeText,
    endedAt,
    excludeInterviewId,
    brainTeaser,
  } = body || {};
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

  let previousInterviews = [];

  try {
    previousInterviews = await getPreviousInterviewsForUser(auth.user.id, {
      endedAt,
      excludeInterviewId,
      position: normalizedPosition,
    });
  } catch (error) {
    console.error("读取历史面试失败：", error);
  }

  const historyReference = buildInterviewHistoryReference(previousInterviews, {
    currentPosition: normalizedPosition,
    includePlan: false,
  });
  const historyInstructions =
    previousInterviews.length > 0
      ? [
          "顶层 strengths/weaknesses 是本次面试本身的优点/不足概括；historyComparison.improvements/weaknesses 是相对历史面试的提升/不足，二者不要混用。",
          "请结合以上历史面试参考与本次面试做对比，并填写 historyComparison：summary 为本次相对历史面试的总体变化（1-2 句）；improvements 为本次相较历史面试的具体提升（1-3 条）；weaknesses 为本次相对历史面试仍存在的不足（1-3 条）。",
          "每条历史对比都必须引用历史面试或本次面试中真实存在的分数、反馈或回答作为依据；不要空泛，不要编造历史。历史面试表现不能当作本次面试表现，也不能改变本次五维评分。",
          "以上历史面试均与本次同岗位同方向，请只与这些同岗位历史面试对比，不要引用或推测其他岗位的面试。",
          'historyComparison 结构：{"summary": "字符串", "improvements": ["字符串"], "weaknesses": ["字符串"]}。',
        ]
      : [
          "本次没有可用的历史面试参考，historyComparison 必须为 null，不要编造或推测历史面试；feedback 中也不要编写任何与前三次面试的对比。",
        ];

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
      brainTeaser: brainTeaser === true,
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
    "feedback 为详细、具体、可执行的中文改进建议，结合候选人的真实回答，指出优点、不足和下一步提升方向。请输出 2-4 个自然段，段与段之间用空行分隔；对关键判断使用 **加粗**，对最需要记住的结论或下一步行动使用 __下划线__；可适当使用短列表，但不要整段加粗或堆砌格式。",
    "strengths 为 2-3 条本次面试优点概括，weaknesses 为 2-3 条本次面试不足概括；每条只写一句简短结论，必须基于本场真实回答，不要编造，也不要与 historyComparison 混用。",
    ...buildResumeReference(resume.text, "report"),
    ...knowledgeBaseReference,
    ...(historyReference.length > 0 ? ["", ...historyReference] : []),
    "",
    ...historyInstructions,
    "严格只返回一个 JSON 对象，不要输出任何解释文字，不要使用 markdown 代码块。",
    `JSON 结构必须是：{"knowledge": 数字, "experience": 数字, "communication": 数字, "logic": 数字, "match": 数字, "totalScore": 数字, "feedback": "字符串", "strengths": ["字符串"], "weaknesses": ["字符串"], "historyComparison": ${
      previousInterviews.length > 0
        ? '{"summary": "字符串", "improvements": ["字符串"], "weaknesses": ["字符串"]}'
        : "null"
    }}`,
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
  const totalScore = calculateTotalScore(scores, normalizedPosition);
  const reportAnalysis = ensureReportAnalysis(parsed, scores);
  let historyComparison = null;

  if (previousInterviews.length > 0) {
    const analysis =
      normalizeHistoryAnalysis(parsed.historyComparison) ||
      buildFallbackHistoryComparison(previousInterviews, scores, totalScore);
    historyComparison = buildHistoryComparisonMetadata(
      analysis,
      previousInterviews
    );
  }

  return Response.json({
    ...scores,
    totalScore,
    feedback,
    ...reportAnalysis,
    ...(historyComparison ? { historyComparison } : {}),
  });
}
