import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import { noStoreJson, serviceError } from "../lib/interview-records";
import {
  getLeaderboardEntryForUser,
  listLeaderboardEntries,
  serializeLeaderboardEntry,
} from "../lib/leaderboard";

export async function GET() {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  try {
    // 榜单读取可维护的展示成绩；真实面试只在新建时同步自己的最佳成绩。
    const pool = getPool();
    const rows = await listLeaderboardEntries(pool);
    const best = await getLeaderboardEntryForUser(pool, auth.user.id);

    return noStoreJson({
      entries: rows.map((row, index) => {
        const entry = serializeLeaderboardEntry(row, index, auth.user.id);
        const { id, userId, source, ...publicEntry } = entry;
        return publicEntry;
      }),
      currentUserBest: best
        ? {
            position: best.position || "",
            totalScore: Number(best.total_score) || 0,
            date: best.recorded_at
              ? new Date(best.recorded_at).toISOString()
              : null,
          }
        : null,
    });
  } catch (error) {
    return serviceError(error, "读取排行榜失败，请稍后再试。");
  }
}
