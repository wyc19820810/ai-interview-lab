import { getPool } from "../../lib/db";
import {
  createSession,
  hashPassword,
  normalizeUsername,
  setSessionCookie,
  validateCredentials,
} from "../../lib/auth";
import { DEFAULT_ACCOUNT_SETTINGS } from "../../../shared/account";

export const runtime = "nodejs";

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch (error) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const username = normalizeUsername(body?.nickname);
  const password = typeof body?.password === "string" ? body.password : "";
  const remember = body?.remember === true;
  const validationError = validateCredentials({ username, password });

  if (validationError) {
    return Response.json({ error: validationError }, { status: 400 });
  }

  let connection;
  let user;
  let session;

  try {
    const passwordHash = await hashPassword(password);

    connection = await getPool().getConnection();
    await connection.beginTransaction();

    const [result] = await connection.execute(
      "INSERT INTO users (username, password_hash) VALUES (?, ?)",
      [username, passwordHash]
    );

    session = await createSession(result.insertId, remember, connection);
    await connection.commit();

    user = {
      id: Number(result.insertId),
      nickname: username,
      role: "user",
      phone: "",
      email: "",
      bio: "",
      settings: { ...DEFAULT_ACCOUNT_SETTINGS },
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        // 回滚失败不覆盖原始错误
      }
    }

    if (error?.code === "ER_DUP_ENTRY") {
      return Response.json(
        { error: "该昵称已被注册，请换一个昵称。" },
        { status: 409 }
      );
    }

    console.error("注册失败：", error);
    return Response.json(
      { error: "注册失败，请稍后再试。" },
      { status: 503 }
    );
  } finally {
    if (connection) {
      connection.release();
    }
  }

  try {
    await setSessionCookie(session.token, {
      remember,
      maxAge: session.maxAge,
    });
  } catch (error) {
    console.error("写入登录 Cookie 失败：", error);

    try {
      await getPool().execute("DELETE FROM users WHERE id = ?", [user.id]);
    } catch (cleanupError) {
      console.error("清理未完成注册的用户失败：", cleanupError);
      return Response.json(
        { error: "账号已创建，但登录状态保存失败，请尝试登录。" },
        { status: 503 }
      );
    }

    return Response.json(
      { error: "注册失败，请稍后再试。" },
      { status: 503 }
    );
  }

  return Response.json({ user }, { status: 201 });
}
