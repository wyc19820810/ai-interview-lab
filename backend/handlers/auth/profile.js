import { requireUser } from "../../lib/auth";
import { getPool } from "../../lib/db";
import { getUserProfileById } from "../../lib/user-profile";
import {
  normalizeUsername,
  validateUsername,
} from "../../../shared/credentials";
import {
  DEFAULT_ACCOUNT_SETTINGS,
  normalizeBio,
  normalizeEmail,
  normalizePhone,
  validateBio,
  validateEmail,
  validatePhone,
} from "../../../shared/account";
import {
  BRAIN_TEASER_EVERY_OPTIONS,
  DIFFICULTY_OPTIONS,
} from "../../../shared/interview-config";

export const runtime = "nodejs";

const DIFFICULTY_VALUES = DIFFICULTY_OPTIONS.map((option) => option.value);

function hasField(body, key) {
  return Object.prototype.hasOwnProperty.call(body, key);
}

export async function PATCH(request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch (error) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const current = auth.user;
  let nickname = current.nickname;
  let phone = current.phone || "";
  let email = current.email || "";
  let bio = current.bio || "";
  let settings = { ...DEFAULT_ACCOUNT_SETTINGS, ...current.settings };

  if (hasField(body, "nickname")) {
    if (typeof body.nickname !== "string") {
      return Response.json(
        { error: "昵称长度需为 2–20 个字符。" },
        { status: 400 }
      );
    }
    nickname = normalizeUsername(body.nickname);
    const nicknameError = validateUsername(nickname);
    if (nicknameError) {
      return Response.json({ error: nicknameError }, { status: 400 });
    }
  }

  if (hasField(body, "phone")) {
    if (body.phone !== null && typeof body.phone !== "string") {
      return Response.json(
        { error: "联系电话格式不正确。" },
        { status: 400 }
      );
    }
    phone = normalizePhone(body.phone);
    const phoneError = validatePhone(phone);
    if (phoneError) {
      return Response.json({ error: phoneError }, { status: 400 });
    }
  }

  if (hasField(body, "email")) {
    if (body.email !== null && typeof body.email !== "string") {
      return Response.json(
        { error: "请输入有效的邮箱地址。" },
        { status: 400 }
      );
    }
    email = normalizeEmail(body.email);
    const emailError = validateEmail(email);
    if (emailError) {
      return Response.json({ error: emailError }, { status: 400 });
    }
  }

  if (hasField(body, "bio")) {
    if (body.bio !== null && typeof body.bio !== "string") {
      return Response.json(
        { error: "个人简介格式不正确。" },
        { status: 400 }
      );
    }
    bio = normalizeBio(body.bio);
    const bioError = validateBio(bio);
    if (bioError) {
      return Response.json({ error: bioError }, { status: 400 });
    }
  }

  if (hasField(body, "settings")) {
    const input = body.settings;
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return Response.json(
        { error: "偏好设置格式不正确。" },
        { status: 400 }
      );
    }

    if (hasField(input, "difficulty")) {
      if (!DIFFICULTY_VALUES.includes(input.difficulty)) {
        return Response.json(
          { error: "请选择有效的难度。" },
          { status: 400 }
        );
      }
      settings.difficulty = input.difficulty;
    }

    for (const key of ["stressMode", "brainTeaser", "englishMode"]) {
      if (!hasField(input, key)) continue;
      if (typeof input[key] !== "boolean") {
        return Response.json(
          { error: "偏好设置格式不正确。" },
          { status: 400 }
        );
      }
      settings[key] = input[key];
    }

    if (hasField(input, "brainTeaserEvery")) {
      const every = Number(input.brainTeaserEvery);
      if (
        !Number.isInteger(every) ||
        !BRAIN_TEASER_EVERY_OPTIONS.includes(every)
      ) {
        return Response.json(
          { error: "脑洞题节奏应为 1–5 的整数。" },
          { status: 400 }
        );
      }
      settings.brainTeaserEvery = every;
    }
  }

  const pool = getPool();
  const renamed = nickname !== current.nickname;

  if (renamed) {
    // 提前给出明确提示；真正的一致性仍由 users.username 唯一索引兜底。
    const [taken] = await pool.execute(
      "SELECT id FROM users WHERE username = ? AND id <> ? LIMIT 1",
      [nickname, current.id]
    );
    if (taken.length > 0) {
      return Response.json({ error: "昵称已被使用" }, { status: 409 });
    }
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    if (renamed) {
      try {
        await connection.execute(
          "UPDATE users SET username = ? WHERE id = ?",
          [nickname, current.id]
        );
      } catch (error) {
        if (error?.code === "ER_DUP_ENTRY") {
          await connection.rollback();
          return Response.json({ error: "昵称已被使用" }, { status: 409 });
        }
        throw error;
      }
    }

    // 保留同一个 users.id，因此密码、会话、笔记、简历、成绩等关联数据
    // 都会随账号一起迁移到新昵称；旧昵称随 UPDATE 完成而立即释放。
    await connection.execute(
      `INSERT INTO user_profiles
         (user_id, phone, email, bio, default_difficulty,
          default_stress_mode, default_brain_teaser,
          default_brain_teaser_every, default_english_mode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         phone = VALUES(phone),
         email = VALUES(email),
         bio = VALUES(bio),
         default_difficulty = VALUES(default_difficulty),
         default_stress_mode = VALUES(default_stress_mode),
         default_brain_teaser = VALUES(default_brain_teaser),
         default_brain_teaser_every = VALUES(default_brain_teaser_every),
         default_english_mode = VALUES(default_english_mode)`,
      [
        current.id,
        phone || null,
        email || null,
        bio || null,
        settings.difficulty,
        settings.stressMode ? 1 : 0,
        settings.brainTeaser ? 1 : 0,
        settings.brainTeaserEvery,
        settings.englishMode ? 1 : 0,
      ]
    );

    await connection.commit();
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        // 保留原始错误，避免掩盖失败原因
      }
    }
    console.error("保存个人资料失败：", error);
    return Response.json(
      { error: "保存个人资料失败，请稍后再试。" },
      { status: 503 }
    );
  } finally {
    if (connection) connection.release();
  }

  try {
    const user = await getUserProfileById(current.id);
    return Response.json({ user, message: "个人资料已保存。" });
  } catch (error) {
    console.error("读取已保存的个人资料失败：", error);
    return Response.json(
      { error: "资料已保存，但刷新页面信息失败，请重新打开个人中心。" },
      { status: 503 }
    );
  }
}
