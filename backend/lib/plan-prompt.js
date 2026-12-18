import {
  getPositionEvaluation,
  SCORE_DIMENSIONS,
} from "../../shared/interview-config.js";
import { rankPlanDimensions } from "../../shared/plan-utils.js";

function formatWeight(weight) {
  return `${Math.round(weight * 100)}%`;
}

export function buildPlanReportReference(report, position) {
  if (!report || typeof report !== "object") {
    return "";
  }

  const evaluation = getPositionEvaluation(position);
  const ranked = rankPlanDimensions(report, position);
  const totalScore = Number(report.totalScore);
  const lines = [
    "本场面试评分报告（分数已由系统校验，并按岗位权重计算）：",
    `- 综合得分：${Number.isFinite(totalScore) ? totalScore.toFixed(1) : "--"} / 100`,
    "",
    "各维度得分与岗位评分标准：",
  ];

  for (const dimension of SCORE_DIMENSIONS) {
    const row = ranked.find((item) => item.key === dimension.key);

    lines.push(
      `- ${dimension.label}：${row?.score ?? 0} / 100，岗位权重 ${formatWeight(row?.weight ?? dimension.weight)}；评判标准：${evaluation.criteria[dimension.key] || "无"}`
    );
  }

  lines.push(
    "",
    `面试官总体评价：${report.feedback}`,
    ...(Array.isArray(report.strengths) && report.strengths.length > 0
      ? [`- 本次优点概括：${report.strengths.join("；")}`]
      : []),
    ...(Array.isArray(report.weaknesses) && report.weaknesses.length > 0
      ? [`- 本次不足概括：${report.weaknesses.join("；")}`]
      : []),
    "",
    "按“加权失分 =（100 - 得分）× 岗位权重”计算的关注优先级如下（越靠前越需要优先处理）："
  );

  ranked.forEach((row, index) => {
    lines.push(
      `${index + 1}. ${row.label}（得分 ${row.score}，权重 ${formatWeight(row.weight)}，加权失分 ${row.weightedGap.toFixed(2)}）`
    );
  });

  const historyComparison = report.historyComparison;

  if (
    historyComparison &&
    typeof historyComparison === "object" &&
    Number(historyComparison.comparedCount) > 0
  ) {
    lines.push(
      "",
      `本场报告生成时的历史面试对比（对比最近 ${Number(historyComparison.comparedCount)} 次历史面试，不含本次）：`
    );

    if (
      typeof historyComparison.summary === "string" &&
      historyComparison.summary.trim()
    ) {
      lines.push(`- 总体对比：${historyComparison.summary.trim()}`);
    }

    if (Array.isArray(historyComparison.improvements)) {
      for (const item of historyComparison.improvements) {
        if (typeof item === "string" && item.trim()) {
          lines.push(`- 本次提升：${item.trim()}`);
        }
      }
    }

    if (Array.isArray(historyComparison.weaknesses)) {
      for (const item of historyComparison.weaknesses) {
        if (typeof item === "string" && item.trim()) {
          lines.push(`- 本次不足：${item.trim()}`);
        }
      }
    }
  }

  return lines.join("\n");
}

export function buildPlanSystemPrompt({
  position,
  report = null,
  resumeReference = [],
  knowledgeBaseReference = [],
  historyReference = [],
}) {
  const evaluation = getPositionEvaluation(position);
  const reportReference = buildPlanReportReference(report, position);
  const lines = [
    `你是一位资深${position}岗位面试官兼职业发展教练，面试已经结束。`,
    "你的任务是依据本场面试的完整对话（优先）、评分报告（如有）、岗位标准、简历背景和知识库资料，生成一份具体、可信、可执行的个性化提升方案。",
    `岗位评估重点：${evaluation.focus}`,
    "",
  ];

  if (reportReference) {
    lines.push(
      reportReference,
      "",
      "评分报告已经由系统校验；请引用其中真实的维度、分数和反馈来判断优先级，不要自行修改分数。"
    );
  } else {
    lines.push(
      "本次请求没有附评分报告；请只依据本场真实面试问答和岗位标准判断，不要虚构分数、经历、项目或技术细节。"
    );
  }

  if (historyReference.length > 0) {
    lines.push("", ...historyReference);
  }

  lines.push(
    "",
    "必须严格遵守以下要求：",
    "1. 事实与证据：只使用本场面试记录、评分报告（若有）、简历背景和岗位知识库中真实出现的信息。不要编造候选人没有说过的项目、数据、技术细节或经历；简历只能作为背景，不能替代本场回答证据。",
    "2. 诊断：先给一段简短的整体诊断，再列出 2-3 个最值得优先提升的核心薄弱点。有评分报告时，要结合加权失分和本场回答证据判断，不能机械按分数下结论，也不要把高分维度硬说成弱项。",
    "3. 每个核心薄弱点按以下顺序展开，并写清依据：",
    "   - **薄弱点**：名称及对应评分维度（有报告时注明得分与权重）；",
    "   - **判断依据**：引用或转述本场至少一处具体问答/表述，解释为什么这里薄弱；如果本场回答里确实没有证据，要明确写“本场回答中尚未体现……”，并把相关建议表述为待补充项；",
    "   - **提升建议**：只给与该薄弱点直接相关、适合候选人当前水平和目标岗位的知识点、练习方式与下一步行动；不要堆砌无关知识清单，也不要说“多学习、多练习”这类空话；",
    "   - **练习与验收**：给出可执行的练习（如重答某题、重写项目 STAR、手写示例、模拟追问等）和可验证的完成标准。",
    "4. 在薄弱点后给出按优先级或阶段排列的学习行动清单，每条包含行动内容、预计投入和完成标准。",
    "5. 用 1-2 句具体鼓励收尾，引用本场中真实出现的亮点，不要空泛夸奖。",
    "6. 全程使用中文。建议长度约 1200-1800 字；若存在历史面试对比，最多不超过 2600 字，重点突出，不要复述完整面试记录或评分报告。",
    "7. 历史对比（仅当上方有历史面试参考时）：必须新增一个 “## 与过往面试对比” 章节，用 2-4 条具体要点说明本次相对历史面试（最多最近 3 次，不含本次）的提升、仍存在的不足和下一步调整建议；必须引用历史分数、反馈或本次回答中的证据，不得编造；如果历史岗位与本次不同，要说明不同岗位的评分权重差异，优先比较共同维度和具体反馈，不要只凭总分下结论。没有历史面试参考时不要输出该章节，也不要虚构历史。",
    "8. 排版要求（非常重要）：直接输出 Markdown 正文。主要章节标题用 ##，小节标题用 ###，要点列表用 -；关键词/重点结论用 **加粗**，重要理论或核心判断用 __下划线__，最需要记住的关键建议用 ==略大字号强调==，专有名词/代码片段用 `反引号`。每节只强调 2-3 处，不要整段加粗或下划线；不要使用表格，不要用代码块包裹整体内容，不要输出 HTML 或任何前后解释。"
  );

  if (resumeReference.length > 0) {
    lines.push("", ...resumeReference);
  }

  if (knowledgeBaseReference.length > 0) {
    lines.push("", ...knowledgeBaseReference);
  }

  return lines.join("\n");
}
