import { getPool } from "./db";
import {
  normalizePosition,
  SCORE_DIMENSIONS,
} from "../../shared/interview-config";

const MAX_HISTORY_INTERVIEWS = 3;
const MAX_HISTORY_FEEDBACK_LENGTH = 1200;
const MAX_HISTORY_PLAN_LENGTH = 800;
const MAX_COMPARISON_SUMMARY_LENGTH = 2000;
const MAX_COMPARISON_BULLETS = 3;
const MAX_COMPARISON_BULLET_LENGTH = 400;

function toPositiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function toDate(value) {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function asIso(value) {
  const date = toDate(value);
  return date ? date.toISOString() : null;
}

function cleanSingleLine(value, maxLength) {
  const text = String(value || "")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) {
    return "";
  }

  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 1)}…`;
}

function cleanMultiLine(value, maxLength) {
  const text = String(value || "")
    .replace(/\r\n/g, "\n")
    .trim();

  if (!text) {
    return "";
  }

  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 1)}…`;
}

function formatHistoryTime(value) {
  const date = toDate(value);

  if (!date) {
    return "未知时间";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(date);
}

function formatScore(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(1) : "--";
}

function normalizeBulletList(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => cleanSingleLine(item, MAX_COMPARISON_BULLET_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_COMPARISON_BULLETS);
}

function normalizeComparedInterviews(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item) => item && typeof item === "object" && !Array.isArray(item))
    .slice(0, MAX_HISTORY_INTERVIEWS)
    .map((item) => {
      const endedAt = asIso(item.endedAt);
      const totalScore = Number(item.totalScore);

      if (!endedAt || !Number.isFinite(totalScore)) {
        return null;
      }

      return {
        id: toPositiveInteger(item.id),
        endedAt,
        position: cleanSingleLine(item.position, 100),
        difficulty: cleanSingleLine(item.difficulty, 20),
        totalScore: Math.min(100, Math.max(0, totalScore)),
      };
    })
    .filter(Boolean);
}

export function normalizeHistoryAnalysis(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const summary = cleanSingleLine(
    value.summary,
    MAX_COMPARISON_SUMMARY_LENGTH
  );
  const improvements = normalizeBulletList(value.improvements);
  const weaknesses = normalizeBulletList(value.weaknesses);

  if (!summary && improvements.length === 0 && weaknesses.length === 0) {
    return null;
  }

  return { summary, improvements, weaknesses };
}

export function normalizeHistoryComparison(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const analysis = normalizeHistoryAnalysis(value) || {
    summary: "",
    improvements: [],
    weaknesses: [],
  };
  const comparedInterviews = normalizeComparedInterviews(
    value.comparedInterviews
  );
  const count = Number.isInteger(value.comparedCount)
    ? value.comparedCount
    : 0;
  const comparedCount = Math.min(
    MAX_HISTORY_INTERVIEWS,
    Math.max(comparedInterviews.length, count)
  );

  if (
    !analysis.summary &&
    analysis.improvements.length === 0 &&
    analysis.weaknesses.length === 0 &&
    comparedInterviews.length === 0
  ) {
    return null;
  }

  return { ...analysis, comparedCount, comparedInterviews };
}

export async function getPreviousInterviewsForUser(userId, options = {}) {
  const normalizedUserId = toPositiveInteger(userId);

  if (!normalizedUserId) {
    return [];
  }

  const executor = options.executor || getPool();
  const excludeInterviewId = toPositiveInteger(options.excludeInterviewId);
  let cutoff = toDate(options.endedAt);
  let positionFilter = normalizePosition(options.position) || "";

  if (excludeInterviewId) {
    try {
      const [currentRows] = await executor.execute(
        `SELECT ended_at, position
           FROM interview_sessions
          WHERE id = ? AND user_id = ?
          LIMIT 1`,
        [excludeInterviewId, normalizedUserId]
      );
      const currentEndedAt = toDate(currentRows[0]?.ended_at);
      const currentPosition = normalizePosition(currentRows[0]?.position);

      if (currentEndedAt) {
        cutoff = currentEndedAt;
      }
      if (currentPosition) {
        positionFilter = currentPosition;
      }
    } catch (error) {
      console.error("读取当前面试时间失败：", error);
    }
  }

  const conditions = ["user_id = ?"];
  const params = [normalizedUserId];

  if (excludeInterviewId) {
    conditions.push("id <> ?");
    params.push(excludeInterviewId);
  }

  if (positionFilter) {
    conditions.push("position = ?");
    params.push(positionFilter);
  }

  if (cutoff) {
    conditions.push("ended_at < ?");
    params.push(cutoff);
  }

  const [rows] = await executor.execute(
    `SELECT id, position, difficulty, stress_mode, brain_teaser,
            knowledge, experience, communication, logic, match_score,
            total_score, feedback, improvement_plan, ended_at
       FROM interview_sessions
      WHERE ${conditions.join(" AND ")}
      ORDER BY ended_at DESC, id DESC
      LIMIT ${MAX_HISTORY_INTERVIEWS}`,
    params
  );

  return rows.map((row) => ({
    id: Number(row.id),
    position: String(row.position || ""),
    difficulty: String(row.difficulty || ""),
    stressMode: Boolean(Number(row.stress_mode)),
    brainTeaser: Boolean(Number(row.brain_teaser)),
    endedAt: asIso(row.ended_at),
    totalScore: Number(row.total_score),
    scores: SCORE_DIMENSIONS.reduce((result, dimension) => {
      result[dimension.key] = Number(row[dimension.key]);
      return result;
    }, {}),
    feedback: typeof row.feedback === "string" ? row.feedback : "",
    plan: typeof row.improvement_plan === "string" ? row.improvement_plan : "",
  }));
}

export function buildInterviewHistoryReference(
  previousInterviews,
  { currentPosition = "", includePlan = false } = {}
) {
  if (!Array.isArray(previousInterviews) || previousInterviews.length === 0) {
    return [];
  }

  const normalizedCurrentPosition = normalizePosition(currentPosition);
  const matchingInterviews = normalizedCurrentPosition
    ? previousInterviews.filter(
        (item) =>
          !item.position ||
          normalizePosition(item.position) === normalizedCurrentPosition
      )
    : previousInterviews;

  if (matchingInterviews.length === 0) {
    return [];
  }

  const lines = [
    `历史面试参考（该用户本次面试之前、${normalizedCurrentPosition || "同岗位"}的最近 ${matchingInterviews.length} 次历史面试，最多 3 次，按结束时间从近到远，不包含本次；仅用于对比，不能当作本次面试表现或本次评分依据）：`,
  ];

  matchingInterviews.forEach((item, index) => {
    lines.push(
      `${index + 1}. 结束时间：${formatHistoryTime(item.endedAt)}；岗位：${item.position || "未记录"}；难度：${item.difficulty || "未记录"}；综合得分：${formatScore(item.totalScore)}/100`
    );
    lines.push(
      `   五维得分：${SCORE_DIMENSIONS.map(
        (dimension) =>
          `${dimension.label} ${formatScore(item.scores?.[dimension.key])}`
      ).join("，")}`
    );

    if (item.feedback) {
      lines.push(
        `   当时的面试官评价：${cleanMultiLine(
          item.feedback,
          MAX_HISTORY_FEEDBACK_LENGTH
        )}`
      );
    }

    if (includePlan && item.plan) {
      lines.push(
        `   当时的提升方案节选：${cleanMultiLine(
          item.plan,
          MAX_HISTORY_PLAN_LENGTH
        )}`
      );
    }
  });

  lines.push(
    "使用历史面试时，必须明确区分“本次面试”和“历史面试”，引用具体分数、反馈或本次回答作为依据，不得编造未提供的历史信息；不要与其他岗位的历史面试混用。"
  );

  return lines;
}

export function buildHistoryComparisonMetadata(analysis, previousInterviews) {
  if (!Array.isArray(previousInterviews) || previousInterviews.length === 0) {
    return null;
  }

  return normalizeHistoryComparison({
    ...(analysis || { summary: "", improvements: [], weaknesses: [] }),
    comparedCount: previousInterviews.length,
    comparedInterviews: previousInterviews.map((item) => ({
      id: item.id,
      endedAt: item.endedAt,
      position: item.position,
      difficulty: item.difficulty,
      totalScore: item.totalScore,
    })),
  });
}

export function buildFallbackHistoryComparison(
  previousInterviews,
  scores,
  totalScore
) {
  if (!Array.isArray(previousInterviews) || previousInterviews.length === 0) {
    return null;
  }

  const count = previousInterviews.length;
  const dimensionDeltas = SCORE_DIMENSIONS.map((dimension) => {
    const historical = previousInterviews
      .map((item) => Number(item.scores?.[dimension.key]))
      .filter(Number.isFinite);
    const average = historical.length
      ? historical.reduce((sum, value) => sum + value, 0) / historical.length
      : 0;

    return {
      label: dimension.label,
      delta: Number(scores?.[dimension.key]) - average,
    };
  }).filter((item) => Number.isFinite(item.delta));

  const improvements = dimensionDeltas
    .filter((item) => item.delta > 0.05)
    .sort((left, right) => right.delta - left.delta)
    .slice(0, 2)
    .map(
      (item) =>
        `${item.label}较前 ${count} 次历史面试平均提高 ${item.delta.toFixed(1)} 分`
    );

  const weaknesses = dimensionDeltas
    .filter((item) => item.delta < -0.05)
    .sort((left, right) => left.delta - right.delta)
    .slice(0, 2)
    .map(
      (item) =>
        `${item.label}较前 ${count} 次历史面试平均低 ${Math.abs(item.delta).toFixed(1)} 分`
    );

  const historicalTotals = previousInterviews
    .map((item) => Number(item.totalScore))
    .filter(Number.isFinite);
  const historicalAverage = historicalTotals.length
    ? historicalTotals.reduce((sum, value) => sum + value, 0) /
      historicalTotals.length
    : null;
  const currentTotal = Number(totalScore);
  let summary = `本次各维度已与前 ${count} 次历史面试的平均表现进行对比。`;

  if (Number.isFinite(currentTotal) && historicalAverage !== null) {
    const delta = currentTotal - historicalAverage;
    const direction =
      delta > 0.05 ? "提高" : delta < -0.05 ? "下降" : "基本持平";

    summary =
      direction === "基本持平"
        ? `本次综合得分 ${currentTotal.toFixed(1)}，前 ${count} 次历史面试平均 ${historicalAverage.toFixed(1)}，总体基本持平。`
        : `本次综合得分 ${currentTotal.toFixed(1)}，前 ${count} 次历史面试平均 ${historicalAverage.toFixed(1)}，${direction} ${Math.abs(delta).toFixed(1)} 分。`;
  }

  return { summary, improvements, weaknesses };
}

const FOREIGN_HISTORY_TERMS = {
  "Web前端工程师": /(?:Python|算法岗|算法工程师|算法方向|算法面试)/i,
  "Python算法工程师": /(?:Web|前端岗|前端工程师|前端方向|前端面试)/i,
};

function historyTextMentionsForeignPosition(text, position) {
  const normalizedPosition = normalizePosition(position);
  const pattern = normalizedPosition
    ? FOREIGN_HISTORY_TERMS[normalizedPosition]
    : null;

  return pattern ? pattern.test(String(text || "")) : false;
}

function cleanStoredHistoryAnalysis(comparison, position) {
  if (!comparison) {
    return null;
  }

  const summary =
    typeof comparison.summary === "string" &&
    !historyTextMentionsForeignPosition(comparison.summary, position)
      ? comparison.summary.trim()
      : "";
  const improvements = Array.isArray(comparison.improvements)
    ? comparison.improvements.filter(
        (item) =>
          typeof item === "string" &&
          item.trim() &&
          !historyTextMentionsForeignPosition(item, position)
      )
    : [];
  const weaknesses = Array.isArray(comparison.weaknesses)
    ? comparison.weaknesses.filter(
        (item) =>
          typeof item === "string" &&
          item.trim() &&
          !historyTextMentionsForeignPosition(item, position)
      )
    : [];

  if (!summary && improvements.length === 0 && weaknesses.length === 0) {
    return null;
  }

  return { summary, improvements, weaknesses };
}

export function resolveHistoryComparisonForPosition({
  comparison,
  previousInterviews,
  position,
  scores,
  totalScore,
}) {
  if (!Array.isArray(previousInterviews) || previousInterviews.length === 0) {
    return null;
  }

  const normalizedPosition = normalizePosition(position);
  const stored = normalizeHistoryComparison(comparison);
  const hasSamePositionMetadata =
    Boolean(normalizedPosition) &&
    Array.isArray(stored?.comparedInterviews) &&
    stored.comparedInterviews.some(
      (item) =>
        item?.position &&
        normalizePosition(item.position) === normalizedPosition
    );
  const cleaned = hasSamePositionMetadata
    ? cleanStoredHistoryAnalysis(stored, normalizedPosition)
    : null;
  const analysis =
    cleaned ||
    buildFallbackHistoryComparison(previousInterviews, scores, totalScore);

  return buildHistoryComparisonMetadata(analysis, previousInterviews);
}
