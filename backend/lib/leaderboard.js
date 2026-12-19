const LEADERBOARD_SELECT = `
  SELECT e.id, e.user_id, e.position, e.total_score, e.recorded_at,
         e.source, e.source_session_id, u.username AS nickname
    FROM leaderboard_entries e
    JOIN users u ON u.id = e.user_id
`;

function asDate(value) {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function serializeLeaderboardEntry(row, index, currentUserId) {
  const date = asDate(row.recorded_at);

  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    rank: index + 1,
    nickname: row.nickname || "候选人",
    position: row.position || "",
    totalScore: Number(row.total_score) || 0,
    date: date ? date.toISOString() : null,
    source: row.source === "admin" ? "admin" : "interview",
    isCurrentUser: Number(row.user_id) === Number(currentUserId),
  };
}

export async function listLeaderboardEntries(executor, limit = 100) {
  const safeLimit = Math.max(1, Math.min(500, Math.trunc(Number(limit)) || 100));
  const [rows] = await executor.execute(
    `${LEADERBOARD_SELECT}
     ORDER BY e.total_score DESC, e.recorded_at ASC, e.id ASC
     LIMIT ${safeLimit}`
  );

  return rows;
}

export async function getLeaderboardEntryForUser(executor, userId) {
  const [rows] = await executor.execute(
    `${LEADERBOARD_SELECT}
     WHERE e.user_id = ?
     LIMIT 1`,
    [userId]
  );

  return rows[0] || null;
}

export async function getLeaderboardEntryById(executor, entryId) {
  const [rows] = await executor.execute(
    `${LEADERBOARD_SELECT}
     WHERE e.id = ?
     LIMIT 1`,
    [entryId]
  );

  return rows[0] || null;
}

/**
 * 新建一份真实面试记录后，把该用户的最佳成绩同步到展示榜单。
 * 管理员手工录入或修改过的条目（source = 'admin'）不会被自动覆盖。
 */
export async function syncLeaderboardAfterNewInterview(
  connection,
  { userId, interviewRecordId, position, totalScore, recordedAt }
) {
  const [existingRows] = await connection.execute(
    `SELECT id, source, total_score, recorded_at
       FROM leaderboard_entries
      WHERE user_id = ?
      LIMIT 1
      FOR UPDATE`,
    [userId]
  );
  const score = Number(totalScore) || 0;
  const date = asDate(recordedAt) || new Date();
  const existing = existingRows[0];

  if (!existing) {
    await connection.execute(
      `INSERT INTO leaderboard_entries
         (user_id, position, total_score, recorded_at, source, source_session_id)
       VALUES (?, ?, ?, ?, 'interview', ?)`,
      [userId, position || "", score, date, interviewRecordId]
    );
    return;
  }

  if (existing.source === "admin") {
    return;
  }

  const existingDate = asDate(existing.recorded_at);
  const isBetter =
    score > Number(existing.total_score) ||
    (score === Number(existing.total_score) &&
      date.getTime() < (existingDate?.getTime() ?? Infinity));

  if (!isBetter) {
    return;
  }

  await connection.execute(
    `UPDATE leaderboard_entries
        SET position = ?, total_score = ?, recorded_at = ?,
            source = 'interview', source_session_id = ?
      WHERE id = ? AND source = 'interview'`,
    [position || "", score, date, interviewRecordId, existing.id]
  );
}
