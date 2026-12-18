import { getPool } from "./db";
import {
  SCORE_DIMENSIONS,
  calculateTotalScore,
} from "../../shared/interview-config";
import { attachQuestionBankAnswers } from "./question-bank";
import { generateAnswerOutlines } from "./answer-outlines";
import { extractQuestionText } from "../../shared/question-text";
import {
  getPreviousInterviewsForUser,
  normalizeHistoryComparison,
  resolveHistoryComparisonForPosition,
} from "./interview-history";
import {
  ensureReportAnalysis,
  parseStoredReportAnalysis,
} from "./report-analysis";

export const MAX_FEEDBACK_LENGTH = 20000;
export const MAX_IMPROVEMENT_PLAN_LENGTH = 50000;

function asIso(value) {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function noStoreJson(data, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return Response.json(data, { ...init, headers });
}

export function serviceError(
  error,
  message = "面试记录服务暂时不可用，请稍后再试。"
) {
  console.error("处理面试记录请求失败：", error);
  return noStoreJson({ error: message }, { status: 503 });
}

export function parsePositiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

export function normalizeResumeName(value) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, 255);
}

export function validateInterviewReport(report, position) {
  if (!report || typeof report !== "object" || Array.isArray(report)) {
    return { error: "面试报告格式不正确。" };
  }

  const scores = {};

  for (const dimension of SCORE_DIMENSIONS) {
    const score = report[dimension.key];

    if (
      typeof score !== "number" ||
      !Number.isFinite(score) ||
      !Number.isInteger(score) ||
      score < 0 ||
      score > 100
    ) {
      return { error: "面试报告分数格式不正确。" };
    }

    scores[dimension.key] = score;
  }

  const feedback =
    typeof report.feedback === "string" ? report.feedback.trim() : "";

  if (!feedback) {
    return { error: "面试报告缺少评价内容。" };
  }

  if (feedback.length > MAX_FEEDBACK_LENGTH) {
    return { error: "面试报告评价内容过长。" };
  }

  const historyComparison = normalizeHistoryComparison(report.historyComparison);
  const reportAnalysis = ensureReportAnalysis(report, scores);

  return {
    report: {
      ...scores,
      totalScore: calculateTotalScore(scores, position),
      feedback,
      ...reportAnalysis,
      ...(historyComparison ? { historyComparison } : {}),
    },
  };
}

export function serializeInterviewListItem(row) {
  return {
    id: Number(row.id),
    clientId: row.client_id,
    position: row.position,
    difficulty: row.difficulty,
    stressMode: Boolean(Number(row.stress_mode)),
    brainTeaser: Boolean(Number(row.brain_teaser)),
    resumeName: row.resume_name || "",
    totalScore: Number(row.total_score),
    hasPlan: Boolean(Number(row.has_plan)),
    messageCount: Number(row.message_count) || 0,
    startedAt: asIso(row.started_at),
    endedAt: asIso(row.ended_at),
    createdAt: asIso(row.created_at),
  };
}

function parseStoredHistoryComparison(value) {
  if (!value) {
    return null;
  }

  try {
    return normalizeHistoryComparison(JSON.parse(value));
  } catch (error) {
    return null;
  }
}

export function serializeInterviewDetail(row, messages) {
  const historyComparison = parseStoredHistoryComparison(
    row.history_comparison
  );
  const scores = {
    knowledge: Number(row.knowledge),
    experience: Number(row.experience),
    communication: Number(row.communication),
    logic: Number(row.logic),
    match: Number(row.match_score),
  };
  const reportAnalysis = ensureReportAnalysis(
    parseStoredReportAnalysis(row.report_analysis),
    scores
  );

  return {
    id: Number(row.id),
    clientId: row.client_id,
    position: row.position,
    difficulty: row.difficulty,
    stressMode: Boolean(Number(row.stress_mode)),
    brainTeaser: Boolean(Number(row.brain_teaser)),
    resumeName: row.resume_name || "",
    resumeText: row.resume_text || "",
    report: {
      ...scores,
      totalScore: Number(row.total_score),
      feedback: row.feedback || "",
      ...reportAnalysis,
      ...(historyComparison ? { historyComparison } : {}),
    },
    messages: messages.map((message) => ({
      role: message.role,
      content: message.content,
    })),
    plan: row.improvement_plan || "",
    startedAt: asIso(row.started_at),
    endedAt: asIso(row.ended_at),
    createdAt: asIso(row.created_at),
  };
}

export async function getInterviewDetail(
  userId,
  interviewId,
  executor = getPool(),
  options = {}
) {
  const [sessions] = await executor.execute(
    `SELECT id, client_id, position, difficulty, stress_mode, brain_teaser,
            resume_name, resume_text, knowledge, experience, communication,
            logic, match_score, total_score, feedback, report_analysis,
            history_comparison,
            improvement_plan, started_at, ended_at, created_at
       FROM interview_sessions
      WHERE id = ? AND user_id = ?
      LIMIT 1`,
    [interviewId, userId]
  );

  if (sessions.length === 0) {
    return null;
  }

  const [messages] = await executor.execute(
    `SELECT id, role, content, answer_outline
       FROM interview_messages
      WHERE interview_id = ?
      ORDER BY message_index ASC`,
    [interviewId]
  );

  const detail = serializeInterviewDetail(sessions[0], messages);

  let previousInterviews;

  try {
    previousInterviews = await getPreviousInterviewsForUser(userId, {
      position: detail.position,
      excludeInterviewId: detail.id,
      endedAt: detail.endedAt,
      executor,
    });
  } catch (error) {
    console.error("读取同岗位历史面试失败：", error);
  }

  if (Array.isArray(previousInterviews)) {
    const historyComparison = resolveHistoryComparisonForPosition({
      comparison: detail.report.historyComparison,
      previousInterviews,
      position: detail.position,
      scores: detail.report,
      totalScore: detail.report.totalScore,
    });

    if (historyComparison) {
      detail.report.historyComparison = historyComparison;
    } else {
      delete detail.report.historyComparison;
    }
  }

  detail.messages = detail.messages.map((message) =>
    message.role === "assistant"
      ? { ...message, content: extractQuestionText(message.content) }
      : message
  );

  const answersByIndex = new Map();

  try {
    const assistantMessages = detail.messages
      .map((message, index) =>
        message.role === "assistant"
          ? {
              id: index,
              question: message.content,
              position: detail.position,
            }
          : null
      )
      .filter(Boolean);

    if (assistantMessages.length > 0) {
      const answers = await attachQuestionBankAnswers(
        assistantMessages,
        executor
      );
      answers.forEach((item) => {
        answersByIndex.set(item.id, item);
      });
    }
  } catch (error) {
    console.error("读取面试记录标准答案失败：", error);
  }

  const emptyAnswer = {
    answer: null,
    scoring: null,
    matchedQuestion: null,
    answerBank: null,
    answerBankLabel: "",
    answerCategory: "",
    answerDifficulty: "",
    answerSource: null,
  };

  detail.messages = detail.messages.map((message, index) => {
    if (message.role !== "assistant") {
      return message;
    }

    const bankAnswer = answersByIndex.get(index);
    const outline = messages[index]?.answer_outline || "";

    if (bankAnswer?.answer) {
      return {
        ...message,
        ...emptyAnswer,
        answer: bankAnswer.answer,
        scoring: bankAnswer.scoring || null,
        matchedQuestion: bankAnswer.matchedQuestion || null,
        answerBank: bankAnswer.answerBank || null,
        answerBankLabel: bankAnswer.answerBankLabel || "",
        answerCategory: bankAnswer.answerCategory || "",
        answerDifficulty: bankAnswer.answerDifficulty || "",
        answerSource: "bank",
      };
    }

    if (outline) {
      return {
        ...message,
        ...emptyAnswer,
        answer: outline,
        answerSource: "outline",
      };
    }

    return { ...message, ...emptyAnswer };
  });

  if (options.withOutlines) {
    const targets = detail.messages
      .map((message, index) => {
        if (message.role !== "assistant" || message.answer) {
          return null;
        }

        let previousUser = "";

        for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
          if (detail.messages[cursor].role === "user") {
            previousUser = detail.messages[cursor].content;
            break;
          }
        }

        return {
          id: index,
          message: message.content,
          previousUser,
        };
      })
      .filter(Boolean);

    if (targets.length > 0) {
      try {
        const { outlines, error } = await generateAnswerOutlines({
          position: detail.position,
          difficulty: detail.difficulty,
          targets,
          request: options.request,
        });

        if (error) {
          console.error("生成面试答题思路失败：", error);
        }

        for (const target of targets) {
          const outline = outlines.get(target.id);

          if (!outline) {
            continue;
          }

          const databaseMessage = messages[target.id];
          const message = detail.messages[target.id];

          if (!message) {
            continue;
          }

          try {
            if (databaseMessage?.id) {
              await executor.execute(
                `UPDATE interview_messages
                    SET answer_outline = ?
                  WHERE id = ? AND interview_id = ?`,
                [outline, databaseMessage.id, interviewId]
              );
            }
          } catch (error) {
            console.error("保存面试答题思路失败：", error);
          }

          detail.messages[target.id] = {
            ...message,
            ...emptyAnswer,
            answer: outline,
            answerSource: "outline",
          };
        }
      } catch (error) {
        console.error("生成面试答题思路失败：", error);
      }
    }
  }

  return detail;
}
