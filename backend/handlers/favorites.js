import { createHash } from "node:crypto";
import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import {
  normalizePosition,
  POSITION_VALUES,
} from "../../shared/interview-config";
import {
  MAX_FAVORITE_QUESTION_LENGTH,
  normalizeFavoriteQuestion,
} from "../../shared/favorite-utils";
import {
  noStoreJson,
  serviceError,
} from "../lib/interview-records";
import { attachQuestionBankAnswers } from "../lib/question-bank";

const MAX_SOURCE_INTERVIEW_ID_LENGTH = 64;
const INTERVIEW_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

function hashQuestion(question) {
  return createHash("sha256").update(question).digest("hex");
}

function parseMessageIndex(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

function serializeFavorite(row) {
  return {
    id: Number(row.id),
    question: row.question,
    position: row.position || "",
    sourceInterviewId: row.source_interview_id || "",
    sourceMessageIndex:
      row.source_message_index === null ||
      row.source_message_index === undefined
        ? null
        : Number(row.source_message_index),
    createdAt: row.created_at
      ? new Date(row.created_at).toISOString()
      : null,
  };
}

async function withQuestionBankAnswers(favorites) {
  try {
    return await attachQuestionBankAnswers(favorites);
  } catch (error) {
    console.error("读取收藏题标准答案失败：", error);
    return favorites.map((favorite) => ({
      ...favorite,
      answer: null,
      scoring: null,
      matchedQuestion: null,
      answerBank: null,
      answerBankLabel: "",
      answerCategory: "",
      answerDifficulty: "",
    }));
  }
}

export async function GET() {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  try {
    const [rows] = await getPool().execute(
      `SELECT id, question, position, source_interview_id,
              source_message_index, created_at
         FROM favorites
        WHERE user_id = ?
        ORDER BY created_at DESC, id DESC`,
      [auth.user.id]
    );

    const favorites = await withQuestionBankAnswers(
      rows.map(serializeFavorite)
    );

    return noStoreJson({ favorites });
  } catch (error) {
    return serviceError(error, "读取收藏题失败，请稍后再试。");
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
    return noStoreJson({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const payload = body || {};
  const question = normalizeFavoriteQuestion(payload.question);

  if (!question) {
    return noStoreJson({ error: "收藏的题目不能为空。" }, { status: 400 });
  }

  if (question.length > MAX_FAVORITE_QUESTION_LENGTH) {
    return noStoreJson({ error: "收藏的题目内容过长。" }, { status: 400 });
  }

  const normalizedPosition =
    typeof payload.position === "string"
      ? normalizePosition(payload.position)
      : "";
  const position = POSITION_VALUES.includes(normalizedPosition)
    ? normalizedPosition
    : null;
  const sourceInterviewId =
    typeof payload.interviewId === "string" ? payload.interviewId.trim() : "";
  const sourceMessageIndex = parseMessageIndex(payload.messageIndex);

  if (sourceInterviewId) {
    if (
      sourceInterviewId.length > MAX_SOURCE_INTERVIEW_ID_LENGTH ||
      !INTERVIEW_ID_PATTERN.test(sourceInterviewId)
    ) {
      return noStoreJson(
        { error: "面试记录标识格式不正确。" },
        { status: 400 }
      );
    }
  }

  const questionHash = hashQuestion(question);
  const pool = getPool();

  try {
    await pool.execute(
      `INSERT INTO favorites
         (user_id, question_hash, question, position,
          source_interview_id, source_message_index)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = id`,
      [
        auth.user.id,
        questionHash,
        question,
        position,
        sourceInterviewId || null,
        sourceMessageIndex === null
          ? null
          : sourceMessageIndex,
      ]
    );

    const [rows] = await pool.execute(
      `SELECT id, question, position, source_interview_id,
              source_message_index, created_at
         FROM favorites
        WHERE user_id = ? AND question_hash = ?
        LIMIT 1`,
      [auth.user.id, questionHash]
    );

    const [favorite] = await withQuestionBankAnswers([
      serializeFavorite(rows[0]),
    ]);

    return noStoreJson({ favorite });
  } catch (error) {
    return serviceError(error, "收藏题目失败，请稍后再试。");
  }
}
