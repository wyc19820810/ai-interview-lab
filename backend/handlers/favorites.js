import { createHash } from "node:crypto";
import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import {
  normalizePosition,
  POSITION_VALUES,
} from "../../shared/interview-config";
import {
  MAX_FAVORITE_QUESTION_LENGTH,
  cleanFavoriteQuestion,
} from "../../shared/favorite-utils";
import {
  noStoreJson,
  serviceError,
} from "../lib/interview-records";
import { attachQuestionBankAnswers } from "../lib/question-bank";

const MAX_SOURCE_INTERVIEW_ID_LENGTH = 64;
const MAX_ANSWER_LENGTH = 50000;
const MAX_SCORING_LENGTH = 50000;
const MAX_ANSWER_LABEL_LENGTH = 100;
const INTERVIEW_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

function hashQuestion(question) {
  return createHash("sha256").update(question).digest("hex");
}

function parseMessageIndex(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
}

function normalizeOptionalText(value) {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.normalize("NFC").trim();
  return text || null;
}

function normalizeOptionalLabel(value) {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.trim().slice(0, MAX_ANSWER_LABEL_LENGTH);
  return text || null;
}

function resolveAnswerSource(value, hasAnswer, hasBankLabel) {
  if (!hasAnswer) {
    return null;
  }

  if (value === "bank" || value === "outline") {
    return value;
  }

  return hasBankLabel ? "bank" : "outline";
}

function serializeFavorite(row) {
  return {
    id: Number(row.id),
    question: cleanFavoriteQuestion(row.question),
    position: row.position || "",
    sourceInterviewId: row.source_interview_id || "",
    sourceMessageIndex:
      row.source_message_index === null ||
      row.source_message_index === undefined
        ? null
        : Number(row.source_message_index),
    answer: row.answer || null,
    scoring: row.scoring || null,
    answerSource: row.answer_source || null,
    answerBankLabel: row.answer_bank_label || "",
    answerCategory: row.answer_category || "",
    answerDifficulty: row.answer_difficulty || "",
    createdAt: row.created_at
      ? new Date(row.created_at).toISOString()
      : null,
  };
}

async function withQuestionBankAnswers(favorites) {
  try {
    const matchedFavorites = await attachQuestionBankAnswers(favorites);

    return matchedFavorites.map((favorite, index) => {
      if (favorite.answer) {
        return {
          ...favorite,
          answerSource: "bank",
        };
      }

      const original = favorites[index] || favorite;

      return {
        ...favorite,
        answer: original.answer || null,
        scoring: original.scoring || null,
        answerSource: original.answerSource || null,
        answerBankLabel: original.answerBankLabel || "",
        answerCategory: original.answerCategory || "",
        answerDifficulty: original.answerDifficulty || "",
      };
    });
  } catch (error) {
    console.error("读取收藏题标准答案失败：", error);
    return favorites;
  }
}

async function withSourceInterviewOutlines(userId, favorites) {
  const candidates = favorites.filter(
    (favorite) =>
      !favorite.answer &&
      favorite.sourceInterviewId &&
      favorite.sourceMessageIndex !== null
  );

  if (candidates.length === 0) {
    return favorites;
  }

  try {
    const placeholders = candidates.map(() => "?").join(", ");
    const [rows] = await getPool().execute(
      `SELECT favorite.id AS favorite_id, message.answer_outline
         FROM favorites favorite
         JOIN interview_sessions session
           ON session.client_id = favorite.source_interview_id
          AND session.user_id = favorite.user_id
         JOIN interview_messages message
           ON message.interview_id = session.id
          AND message.message_index = favorite.source_message_index
        WHERE favorite.user_id = ?
          AND favorite.id IN (${placeholders})
          AND message.role = 'assistant'`,
      [userId, ...candidates.map((favorite) => favorite.id)]
    );

    const outlines = new Map(
      rows.map((row) => [Number(row.favorite_id), row.answer_outline || null])
    );

    return favorites.map((favorite) => {
      if (favorite.answer) {
        return favorite;
      }

      const outline = outlines.get(favorite.id);

      if (!outline) {
        return favorite;
      }

      return {
        ...favorite,
        answer: outline,
        answerSource: "outline",
      };
    });
  } catch (error) {
    console.error("读取收藏题答题思路失败：", error);
    return favorites;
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
              source_message_index, answer, scoring, answer_source,
              answer_bank_label, answer_category, answer_difficulty,
              created_at
         FROM favorites
        WHERE user_id = ?
        ORDER BY created_at DESC, id DESC`,
      [auth.user.id]
    );

    let favorites = await withQuestionBankAnswers(
      rows.map(serializeFavorite)
    );
    favorites = await withSourceInterviewOutlines(auth.user.id, favorites);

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
  const question = cleanFavoriteQuestion(payload.question);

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
  const answer = normalizeOptionalText(payload.answer);
  const scoring = normalizeOptionalText(payload.scoring);

  if (answer && answer.length > MAX_ANSWER_LENGTH) {
    return noStoreJson({ error: "收藏的标准答案内容过长。" }, { status: 400 });
  }

  if (scoring && scoring.length > MAX_SCORING_LENGTH) {
    return noStoreJson({ error: "收藏的评分标准内容过长。" }, { status: 400 });
  }

  const answerBankLabel = normalizeOptionalLabel(payload.answerBankLabel);
  const answerCategory = normalizeOptionalLabel(payload.answerCategory);
  const answerDifficulty = normalizeOptionalLabel(payload.answerDifficulty);
  const hasAnswer = Boolean(answer);
  const answerSource = resolveAnswerSource(
    payload.answerSource,
    hasAnswer,
    Boolean(answerBankLabel)
  );
  const storedAnswerBankLabel = hasAnswer ? answerBankLabel : null;
  const storedAnswerCategory = hasAnswer ? answerCategory : null;
  const storedAnswerDifficulty = hasAnswer ? answerDifficulty : null;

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
          source_interview_id, source_message_index,
          answer, scoring, answer_source, answer_bank_label,
          answer_category, answer_difficulty)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         answer = COALESCE(answer, VALUES(answer)),
         scoring = COALESCE(scoring, VALUES(scoring)),
         answer_source = COALESCE(answer_source, VALUES(answer_source)),
         answer_bank_label = COALESCE(answer_bank_label, VALUES(answer_bank_label)),
         answer_category = COALESCE(answer_category, VALUES(answer_category)),
         answer_difficulty = COALESCE(answer_difficulty, VALUES(answer_difficulty))`,
      [
        auth.user.id,
        questionHash,
        question,
        position,
        sourceInterviewId || null,
        sourceMessageIndex === null
          ? null
          : sourceMessageIndex,
        answer,
        scoring,
        answerSource,
        storedAnswerBankLabel,
        storedAnswerCategory,
        storedAnswerDifficulty,
      ]
    );

    const [rows] = await pool.execute(
      `SELECT id, question, position, source_interview_id,
              source_message_index, answer, scoring, answer_source,
              answer_bank_label, answer_category, answer_difficulty,
              created_at
         FROM favorites
        WHERE user_id = ? AND question_hash = ?
        LIMIT 1`,
      [auth.user.id, questionHash]
    );

    let favorites = await withQuestionBankAnswers([
      serializeFavorite(rows[0]),
    ]);
    favorites = await withSourceInterviewOutlines(auth.user.id, favorites);

    return noStoreJson({ favorite: favorites[0] });
  } catch (error) {
    return serviceError(error, "收藏题目失败，请稍后再试。");
  }
}
