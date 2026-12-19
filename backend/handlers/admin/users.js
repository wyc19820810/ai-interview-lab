import { requireAdmin } from "../../lib/auth";
import { getPool } from "../../lib/db";
import { noStoreJson, serviceError } from "../../lib/interview-records";
import { listLeaderboardEntries } from "../../lib/leaderboard";

function asIso(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.response) return auth.response;

  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT u.id, u.username, u.role, u.created_at,
              (SELECT COUNT(*) FROM interview_sessions s
                WHERE s.user_id = u.id) AS interview_count,
              (SELECT MAX(s.total_score) FROM interview_sessions s
                WHERE s.user_id = u.id) AS best_interview_score,
              (SELECT COUNT(*) FROM interview_notes n
                WHERE n.user_id = u.id) AS note_count,
              (SELECT COUNT(*) FROM favorites f
                WHERE f.user_id = u.id) AS favorite_count,
              (SELECT COUNT(*) FROM resumes r
                WHERE r.user_id = u.id) AS resume_count
         FROM users u
        ORDER BY (u.role = 'admin') DESC, u.created_at ASC, u.id ASC`
    );
    const rankedEntries = await listLeaderboardEntries(pool, 500);
    const byUser = new Map();
    rankedEntries.forEach((entry, index) => {
      byUser.set(Number(entry.user_id), { entry, rank: index + 1 });
    });

    return noStoreJson({
      users: rows.map((row) => {
        const ranked = byUser.get(Number(row.id));
        return {
          id: Number(row.id),
          username: row.username,
          role: row.role === "admin" ? "admin" : "user",
          createdAt: asIso(row.created_at),
          interviewCount: Number(row.interview_count) || 0,
          bestInterviewScore:
            row.best_interview_score === null ||
            row.best_interview_score === undefined
              ? null
              : Number(row.best_interview_score),
          noteCount: Number(row.note_count) || 0,
          favoriteCount: Number(row.favorite_count) || 0,
          resumeCount: Number(row.resume_count) || 0,
          leaderboard: ranked
            ? {
                id: Number(ranked.entry.id),
                rank: ranked.rank,
                totalScore: Number(ranked.entry.total_score) || 0,
                position: ranked.entry.position || "",
                date: asIso(ranked.entry.recorded_at),
                source: ranked.entry.source === "admin" ? "admin" : "interview",
              }
            : null,
        };
      }),
    });
  } catch (error) {
    return serviceError(error, "读取用户列表失败，请稍后再试。");
  }
}
