import { getPool } from "./db";
import {
  SCORE_DIMENSIONS,
  calculateTotalScore,
} from "../../shared/interview-config";
import { attachQuestionBankAnswers } from "./question-bank";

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

  return {
    report: {
      ...scores,
      totalScore: calculateTotalScore(scores, position),
      feedback,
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

export function serializeInterviewDetail(row, messages) {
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
      knowledge: Number(row.knowledge),
      experience: Number(row.experience),
      communication: Number(row.communication),
      logic: Number(row.logic),
      match: Number(row.match_score),
      totalScore: Number(row.total_score),
      feedback: row.feedback || "",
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
  executor = getPool()
) {
  const [sessions] = await executor.execute(
    `SELECT id, client_id, position, difficulty, stress_mode, brain_teaser,
            resume_name, resume_text, knowledge, experience, communication,
            logic, match_score, total_score, feedback, improvement_plan,
            started_at, ended_at, created_at
       FROM interview_sessions
      WHERE id = ? AND user_id = ?
      LIMIT 1`,
    [interviewId, userId]
  );

  if (sessions.length === 0) {
    return null;
  }

  const [messages] = await executor.execute(
    `SELECT role, content
       FROM interview_messages
      WHERE interview_id = ?
      ORDER BY message_index ASC`,
    [interviewId]
  );

  const detail = serializeInterviewDetail(sessions[0], messages);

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
      const answersByIndex = new Map(
        answers.map((item) => [item.id, item])
      );

      detail.messages = detail.messages.map((message, index) => {
        if (message.role !== "assistant") {
          return message;
        }

        const answer = answersByIndex.get(index);

        if (!answer) {
          return message;
        }

        return {
          ...message,
          answer: answer.answer || null,
          scoring: answer.scoring || null,
          matchedQuestion: answer.matchedQuestion || null,
          answerBank: answer.answerBank || null,
          answerBankLabel: answer.answerBankLabel || "",
          answerCategory: answer.answerCategory || "",
          answerDifficulty: answer.answerDifficulty || "",
        };
      });
    }
  } catch (error) {
    console.error("读取面试记录标准答案失败：", error);
  }

  return detail;
}
