import { getPool } from "../../lib/db";
import {
  createSession,
  destroySessionByToken,
  normalizeUsername,
  setSessionCookie,
  validateCredentials,
  verifyPassword,
} from "../../lib/auth";
import { getUserProfileById } from "../../lib/user-profile";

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

  try {
    const [rows] = await getPool().execute(
      "SELECT id, username, password_hash, role FROM users WHERE username = ? LIMIT 1",
      [username]
    );

    if (rows.length === 0) {
      return Response.json(
        { error: "昵称或密码错误。" },
        { status: 401 }
      );
    }

    const userRow = rows[0];
    const passwordMatched = await verifyPassword(
      password,
      userRow.password_hash
    );

    if (!passwordMatched) {
      return Response.json(
        { error: "昵称或密码错误。" },
        { status: 401 }
      );
    }

    const user = await getUserProfileById(userRow.id);
    if (!user) {
      return Response.json(
        { error: "昵称或密码错误。" },
        { status: 401 }
      );
    }

    await getPool().execute(
      "DELETE FROM auth_sessions WHERE user_id = ? AND expires_at <= NOW(3)",
      [userRow.id]
    );

    const session = await createSession(userRow.id, remember);

    try {
      await setSessionCookie(session.token, {
        remember,
        maxAge: session.maxAge,
      });
    } catch (error) {
      console.error("写入登录 Cookie 失败：", error);

      try {
        await destroySessionByToken(session.token);
      } catch (cleanupError) {
        console.error("清理未完成登录的会话失败：", cleanupError);
      }

      return Response.json(
        { error: "登录失败，请稍后再试。" },
        { status: 503 }
      );
    }

    return Response.json({ user });
  } catch (error) {
    console.error("登录失败：", error);
    return Response.json(
      { error: "登录失败，请稍后再试。" },
      { status: 503 }
    );
  }
}
