import { requireAdmin } from "../../lib/auth";
import { getPool } from "../../lib/db";
import { noStoreJson, parsePositiveInteger, serviceError } from "../../lib/interview-records";
import {
  getLeaderboardEntryById,
  serializeLeaderboardEntry,
} from "../../lib/leaderboard";
import {
  getRankedEntry,
  readJson,
  validateLeaderboardFields,
} from "./leaderboard";

async function readId(context) {
  const params = await context?.params;
  return parsePositiveInteger(params?.id);
}

export async function PATCH(request, context) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const id = await readId(context);
  if (!id) return noStoreJson({ error: "榜单条目编号不正确。" }, { status: 400 });
  const body = await readJson(request);
  if (body.error) return noStoreJson({ error: body.error }, { status: 400 });
  const pool = getPool();
  let existing;

  try {
    existing = await getLeaderboardEntryById(pool, id);
  } catch (error) {
    return serviceError(error, "读取榜单条目失败，请稍后再试。");
  }
  if (!existing) {
    return noStoreJson({ error: "榜单条目不存在或已被删除。" }, { status: 404 });
  }

  const payload = body.payload;
  const merged = {
    userId: Object.hasOwn(payload, "userId") ? payload.userId : existing.user_id,
    position: Object.hasOwn(payload, "position") ? payload.position : existing.position,
    totalScore: Object.hasOwn(payload, "totalScore") ? payload.totalScore : existing.total_score,
    recordedAt: Object.hasOwn(payload, "recordedAt") ? payload.recordedAt : existing.recorded_at,
  };
  const validation = validateLeaderboardFields(merged);
  if (validation.error) {
    return noStoreJson({ error: validation.error }, { status: 400 });
  }
  const fields = validation.fields;

  try {
    const [users] = await pool.execute(
      "SELECT id FROM users WHERE id = ? LIMIT 1",
      [fields.userId]
    );
    if (users.length === 0) {
      return noStoreJson({ error: "所选用户不存在。" }, { status: 400 });
    }
    await pool.execute(
      `UPDATE leaderboard_entries
          SET user_id = ?, position = ?, total_score = ?, recorded_at = ?,
              source = 'admin'
        WHERE id = ?`,
      [fields.userId, fields.position, fields.totalScore, fields.recordedAt, id]
    );
    const entry = await getRankedEntry(pool, id, auth.user.id);
    return noStoreJson({ entry });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return noStoreJson(
        { error: "目标用户已在排行榜中，每位用户只能保留一条展示成绩。" },
        { status: 409 }
      );
    }
    return serviceError(error, "修改榜单成绩失败，请稍后再试。");
  }
}

export async function DELETE(_request, context) {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;
  const id = await readId(context);
  if (!id) return noStoreJson({ error: "榜单条目编号不正确。" }, { status: 400 });

  try {
    const [result] = await getPool().execute(
      "DELETE FROM leaderboard_entries WHERE id = ?",
      [id]
    );
    if (result.affectedRows === 0) {
      return noStoreJson({ error: "榜单条目不存在或已被删除。" }, { status: 404 });
    }
    return noStoreJson({ deleted: true, id });
  } catch (error) {
    return serviceError(error, "删除榜单成绩失败，请稍后再试。");
  }
}

export { serializeLeaderboardEntry };
