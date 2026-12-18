import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import { noStoreJson, serviceError } from "../lib/interview-records";

const NOTE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const INTERVIEW_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_TITLE_LENGTH = 200;
const MAX_CONTENT_LENGTH = 10_000_000;
const MAX_QUESTION_LENGTH = 50_000;
const MAX_POSITION_LENGTH = 100;
const MAX_DIFFICULTY_LENGTH = 20;

function parseTimestamp(value, fallback) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : fallback;
}

function normalizeOptionalText(value, maxLength) {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.normalize("NFC").trim();
  return text ? text.slice(0, maxLength) : null;
}

function serializeNote(row) {
  return {
    id: row.client_id,
    title: row.title || "",
    content: row.content || "",
    createdAt: Number(row.created_at_ms),
    updatedAt: Number(row.updated_at_ms),
    ...(row.question ? { question: row.question } : {}),
    ...(row.interview_id ? { interviewId: row.interview_id } : {}),
    ...(row.message_index === null || row.message_index === undefined
      ? {}
      : { messageIndex: Number(row.message_index) }),
    ...(row.position ? { position: row.position } : {}),
    ...(row.difficulty ? { difficulty: row.difficulty } : {}),
  };
}

export async function GET() {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  try {
    const [rows] = await getPool().execute(
      `SELECT client_id, title, content, question, interview_id,
              message_index, position, difficulty,
              created_at_ms, updated_at_ms
         FROM interview_notes
        WHERE user_id = ?
        ORDER BY updated_at_ms DESC, id DESC`,
      [auth.user.id]
    );

    return noStoreJson({ notes: rows.map(serializeNote) });
  } catch (error) {
    return serviceError(error, "读取云端笔记失败，请稍后再试。");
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
  const clientId =
    typeof payload.id === "string" ? payload.id.trim() : "";

  if (!NOTE_ID_PATTERN.test(clientId)) {
    return noStoreJson({ error: "笔记标识格式不正确。" }, { status: 400 });
  }

  const content = typeof payload.content === "string" ? payload.content : "";

  if (content.length > MAX_CONTENT_LENGTH) {
    return noStoreJson(
      { error: "单篇笔记内容过大，请压缩或删除部分图片后再试。" },
      { status: 413 }
    );
  }

  const title = normalizeOptionalText(payload.title, MAX_TITLE_LENGTH);
  const question = normalizeOptionalText(payload.question, MAX_QUESTION_LENGTH);
  const position = normalizeOptionalText(payload.position, MAX_POSITION_LENGTH);
  const difficulty = normalizeOptionalText(
    payload.difficulty,
    MAX_DIFFICULTY_LENGTH
  );
  const rawInterviewId =
    typeof payload.interviewId === "string" ? payload.interviewId.trim() : "";

  if (rawInterviewId && !INTERVIEW_ID_PATTERN.test(rawInterviewId)) {
    return noStoreJson(
      { error: "关联的面试记录标识格式不正确。" },
      { status: 400 }
    );
  }

  const rawMessageIndex = Number(payload.messageIndex);
  const messageIndex =
    Number.isInteger(rawMessageIndex) &&
    rawMessageIndex >= 0 &&
    rawMessageIndex <= 1_000_000
      ? rawMessageIndex
      : null;
  const now = Date.now();
  const createdAt = parseTimestamp(payload.createdAt, now);
  const updatedAt = Math.max(
    createdAt,
    parseTimestamp(payload.updatedAt, createdAt)
  );
  const pool = getPool();

  try {
    await pool.execute(
      `INSERT INTO interview_notes
         (user_id, client_id, title, content, question, interview_id,
          message_index, position, difficulty, created_at_ms, updated_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         content = VALUES(content),
         question = VALUES(question),
         interview_id = VALUES(interview_id),
         message_index = VALUES(message_index),
         position = VALUES(position),
         difficulty = VALUES(difficulty),
         updated_at_ms = VALUES(updated_at_ms)`,
      [
        auth.user.id,
        clientId,
        title,
        content,
        question,
        rawInterviewId || null,
        messageIndex,
        position,
        difficulty,
        createdAt,
        updatedAt,
      ]
    );

    const [rows] = await pool.execute(
      `SELECT client_id, title, content, question, interview_id,
              message_index, position, difficulty,
              created_at_ms, updated_at_ms
         FROM interview_notes
        WHERE user_id = ? AND client_id = ?
        LIMIT 1`,
      [auth.user.id, clientId]
    );

    return noStoreJson({ note: serializeNote(rows[0]) });
  } catch (error) {
    return serviceError(error, "保存云端笔记失败，请稍后再试。");
  }
}

export async function DELETE(_request, context) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  const params = await context?.params;
  const clientId = typeof params?.id === "string" ? params.id : "";

  if (!NOTE_ID_PATTERN.test(clientId)) {
    return noStoreJson({ error: "笔记标识格式不正确。" }, { status: 400 });
  }

  try {
    const [result] = await getPool().execute(
      "DELETE FROM interview_notes WHERE user_id = ? AND client_id = ?",
      [auth.user.id, clientId]
    );

    if (result.affectedRows === 0) {
      return noStoreJson({ error: "笔记不存在或已经删除。" }, { status: 404 });
    }

    return noStoreJson({ ok: true });
  } catch (error) {
    return serviceError(error, "删除云端笔记失败，请稍后再试。");
  }
}
