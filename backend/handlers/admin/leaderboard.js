import { requireAdmin } from "../../lib/auth";
import { getPool } from "../../lib/db";
import { noStoreJson, parsePositiveInteger, serviceError } from "../../lib/interview-records";
import {
  listLeaderboardEntries,
  serializeLeaderboardEntry,
} from "../../lib/leaderboard";

function readJson(request) {
  return request.json().then(
    (body) =>
      body && typeof body === "object" && !Array.isArray(body)
        ? { payload: body }
        : { error: "请求内容格式不正确。" },
    () => ({ error: "请求内容格式不正确。" })
  );
}

function parseScore(value) {
  const score =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    return { error: "成绩需为 0–100 之间的数字。" };
  }
  const normalized = Math.round(score * 10) / 10;
  if (Math.abs(score - normalized) > 1e-9) {
    return { error: "成绩最多保留一位小数。" };
  }
  return { value: normalized };
}

function parseDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    return { error: "请填写有效的成绩时间。" };
  }
  const year = date.getUTCFullYear();
  if (year < 1970 || year > 2100) {
    return { error: "成绩时间需在 1970–2100 年之间。" };
  }
  return { value: date };
}

function validateLeaderboardFields(payload) {
  const userId = parsePositiveInteger(payload.userId);
  if (!userId) return { error: "请选择有效的用户。" };

  if (typeof payload.position !== "string" || !payload.position.trim()) {
    return { error: "请填写面试岗位。" };
  }
  const position = payload.position.normalize("NFC").trim();
  if (position.length > 100) {
    return { error: "面试岗位不能超过 100 个字符。" };
  }

  const score = parseScore(payload.totalScore);
  if (score.error) return score;
  const date = parseDate(payload.recordedAt);
  if (date.error) return date;

  return {
    fields: {
      userId,
      position,
      totalScore: score.value,
      recordedAt: date.value,
    },
  };
}

async function getRankedEntry(executor, entryId, currentUserId) {
  const rows = await listLeaderboardEntries(executor, 500);
  const index = rows.findIndex((row) => Number(row.id) === Number(entryId));
  return index >= 0
    ? serializeLeaderboardEntry(rows[index], index, currentUserId)
    : null;
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const rows = await listLeaderboardEntries(getPool(), 500);
    return noStoreJson({
      entries: rows.map((row, index) =>
        serializeLeaderboardEntry(row, index, auth.user.id)
      ),
    });
  } catch (error) {
    return serviceError(error, "读取排行榜失败，请稍后再试。");
  }
}

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const body = await readJson(request);
  if (body.error) return noStoreJson({ error: body.error }, { status: 400 });

  const payload = body.payload;
  const validation = validateLeaderboardFields({
    ...payload,
    recordedAt: payload.recordedAt || new Date(),
  });
  if (validation.error) {
    return noStoreJson({ error: validation.error }, { status: 400 });
  }
  const fields = validation.fields;
  const pool = getPool();

  try {
    const [users] = await pool.execute(
      "SELECT id FROM users WHERE id = ? LIMIT 1",
      [fields.userId]
    );
    if (users.length === 0) {
      return noStoreJson({ error: "所选用户不存在。" }, { status: 400 });
    }
    const [result] = await pool.execute(
      `INSERT INTO leaderboard_entries
         (user_id, position, total_score, recorded_at, source)
       VALUES (?, ?, ?, ?, 'admin')`,
      [fields.userId, fields.position, fields.totalScore, fields.recordedAt]
    );
    const entry = await getRankedEntry(pool, result.insertId, auth.user.id);
    return noStoreJson({ entry }, { status: 201 });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return noStoreJson(
        { error: "该用户已在排行榜中，请编辑现有成绩，勿重复新增。" },
        { status: 409 }
      );
    }
    return serviceError(error, "新增榜单成绩失败，请稍后再试。");
  }
}

export {
  getRankedEntry,
  parseScore,
  readJson,
  validateLeaderboardFields,
};
