import {
  getCurrentSessionTokenHash,
  hashPassword,
  requireUser,
  validatePassword,
  verifyPassword,
} from "../../lib/auth";
import { getPool } from "../../lib/db";

export const runtime = "nodejs";

export async function PATCH(request) {
  const auth = await requireUser();
  if (auth.response) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch (error) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const currentPassword =
    typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword =
    typeof body?.newPassword === "string" ? body.newPassword : "";

  if (!currentPassword) {
    return Response.json({ error: "请输入当前密码。" }, { status: 400 });
  }

  const passwordError = validatePassword(newPassword);
  if (passwordError) {
    return Response.json({ error: passwordError }, { status: 400 });
  }

  if (currentPassword === newPassword) {
    return Response.json(
      { error: "新密码不能与当前密码相同。" },
      { status: 400 }
    );
  }

  const pool = getPool();

  try {
    const [rows] = await pool.execute(
      "SELECT password_hash FROM users WHERE id = ? LIMIT 1",
      [auth.user.id]
    );

    if (rows.length === 0) {
      return Response.json({ error: "账号不存在。" }, { status: 404 });
    }

    const matched = await verifyPassword(
      currentPassword,
      rows[0].password_hash
    );
    if (!matched) {
      return Response.json(
        { error: "当前密码不正确。" },
        { status: 400 }
      );
    }

    const currentTokenHash = await getCurrentSessionTokenHash();
    if (!currentTokenHash) {
      return Response.json(
        { error: "登录状态已失效，请重新登录。" },
        { status: 401 }
      );
    }

    const nextPasswordHash = await hashPassword(newPassword);
    let connection;

    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      await connection.execute(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        [nextPasswordHash, auth.user.id]
      );
      // 撤销其他设备上的会话；当前设备继续使用已验证的登录状态。
      await connection.execute(
        "DELETE FROM auth_sessions WHERE user_id = ? AND token_hash <> ?",
        [auth.user.id, currentTokenHash]
      );
      await connection.commit();
    } catch (error) {
      if (connection) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          // 保留原始错误
        }
      }
      throw error;
    } finally {
      if (connection) connection.release();
    }

    return Response.json({
      ok: true,
      message: "密码已修改，其他设备上的登录会话已退出。",
    });
  } catch (error) {
    console.error("修改密码失败：", error);
    return Response.json(
      { error: "修改密码失败，请稍后再试。" },
      { status: 503 }
    );
  }
}
