import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import { noStoreJson, serviceError } from "../lib/interview-records";

const MAX_LEADERBOARD_ROWS = 100;

function serializeEntry(row, index, currentUserId) {
  const endedAt = row.ended_at || row.created_at;

  return {
    rank: index + 1,
    nickname: row.nickname || "候选人",
    position: row.position || "",
    totalScore: Number(row.total_score) || 0,
    date: endedAt ? new Date(endedAt).toISOString() : null,
    isCurrentUser: Number(row.user_id) === currentUserId,
  };
}

export async function GET() {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  try {
    // 排行榜直接以已持久化的面试记录为准，不再另外保存一份浏览器榜单。
    // 每位用户只取自己的最佳成绩（同分取更早完成、再按记录 id 稳定排序）。
    const [rows] = await getPool().execute(
      `SELECT s.id, s.user_id, s.position, s.total_score,
              s.ended_at, s.created_at, u.username AS nickname
         FROM interview_sessions s
         JOIN users u ON u.id = s.user_id
        WHERE s.total_score IS NOT NULL
          AND NOT EXISTS (
            SELECT 1
              FROM interview_sessions better
             WHERE better.user_id = s.user_id
               AND better.total_score IS NOT NULL
               AND (
                 better.total_score > s.total_score
                 OR (
                   better.total_score = s.total_score
                   AND (
                     COALESCE(better.ended_at, better.created_at) <
                       COALESCE(s.ended_at, s.created_at)
                     OR (
                       COALESCE(better.ended_at, better.created_at) =
                         COALESCE(s.ended_at, s.created_at)
                       AND better.id < s.id
                     )
                   )
                 )
               )
          )
        ORDER BY s.total_score DESC,
                 COALESCE(s.ended_at, s.created_at) ASC,
                 s.id ASC
        LIMIT ${MAX_LEADERBOARD_ROWS}`
    );

    const [bestRows] = await getPool().execute(
      `SELECT s.position, s.total_score, s.ended_at, s.created_at
         FROM interview_sessions s
        WHERE s.user_id = ? AND s.total_score IS NOT NULL
        ORDER BY s.total_score DESC,
                 COALESCE(s.ended_at, s.created_at) ASC,
                 s.id ASC
        LIMIT 1`,
      [auth.user.id]
    );

    const best = bestRows[0];

    return noStoreJson({
      entries: rows.map((row, index) =>
        serializeEntry(row, index, auth.user.id)
      ),
      currentUserBest: best
        ? {
            position: best.position || "",
            totalScore: Number(best.total_score) || 0,
            date: best.ended_at
              ? new Date(best.ended_at).toISOString()
              : best.created_at
                ? new Date(best.created_at).toISOString()
                : null,
          }
        : null,
    });
  } catch (error) {
    return serviceError(error, "读取排行榜失败，请稍后再试。");
  }
}
