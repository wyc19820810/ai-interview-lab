import { DEFAULT_ACCOUNT_SETTINGS } from "../../shared/account";
import { getPool } from "./db";

function asIso(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function mapUserProfile(row) {
  return {
    id: Number(row.id),
    nickname: row.username,
    role: row.role === "admin" ? "admin" : "user",
    phone: row.phone || "",
    email: row.email || "",
    bio: row.bio || "",
    settings: {
      difficulty: row.default_difficulty || DEFAULT_ACCOUNT_SETTINGS.difficulty,
      stressMode: Boolean(Number(row.default_stress_mode)),
      brainTeaser: Boolean(Number(row.default_brain_teaser)),
      brainTeaserEvery:
        Number(row.default_brain_teaser_every) ||
        DEFAULT_ACCOUNT_SETTINGS.brainTeaserEvery,
      englishMode: Boolean(Number(row.default_english_mode)),
    },
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.profile_updated_at || row.updated_at),
  };
}

/**
 * 读取当前账号的完整资料。尚未填写过资料的老账号会自动得到空资料与默认偏好。
 */
export async function getUserProfileById(userId, executor = getPool()) {
  const [rows] = await executor.execute(
    `SELECT u.id, u.username, u.role, u.created_at,
            p.phone, p.email, p.bio,
            p.default_difficulty, p.default_stress_mode,
            p.default_brain_teaser, p.default_brain_teaser_every,
            p.default_english_mode, p.updated_at AS profile_updated_at
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
      LIMIT 1`,
    [userId]
  );

  return rows.length > 0 ? mapUserProfile(rows[0]) : null;
}
