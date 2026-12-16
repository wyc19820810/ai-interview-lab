import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { getPool } from "./db";

export const SESSION_COOKIE_NAME = "ai_interview_session";
export const REMEMBER_SESSION_SECONDS = 60 * 60 * 24 * 30;
export const DEFAULT_SESSION_SECONDS = 60 * 60 * 24;

const BCRYPT_COST = 10;

export function normalizeUsername(value) {
  return typeof value === "string" ? value.normalize("NFC").trim() : "";
}

export function validateCredentials({ username, password }) {
  const name = normalizeUsername(username);
  const nameLength = Array.from(name).length;

  if (nameLength < 2 || nameLength > 20) {
    return "昵称长度需为 2–20 个字符。";
  }

  if (typeof password !== "string" || password.length === 0) {
    return "请输入密码。";
  }

  if (Array.from(password).length < 6) {
    return "密码至少需要 6 个字符。";
  }

  if (bcrypt.truncates(password)) {
    return "密码过长，请控制在 72 个字节以内。";
  }

  return "";
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export async function createSession(
  userId,
  remember,
  executor = getPool()
) {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const maxAge = remember
    ? REMEMBER_SESSION_SECONDS
    : DEFAULT_SESSION_SECONDS;

  await executor.execute(
    "INSERT INTO auth_sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(3), INTERVAL ? SECOND))",
    [userId, tokenHash, maxAge]
  );

  return { token, maxAge };
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const [rows] = await getPool().execute(
    `SELECT users.id, users.username
       FROM auth_sessions
       JOIN users ON users.id = auth_sessions.user_id
      WHERE auth_sessions.token_hash = ?
        AND auth_sessions.expires_at > NOW(3)
      LIMIT 1`,
    [tokenHash]
  );

  if (rows.length === 0) {
    return null;
  }

  return {
    id: Number(rows[0].id),
    nickname: rows[0].username,
  };
}

export async function requireUser() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return {
        user: null,
        response: Response.json(
          { error: "请先登录后再继续。" },
          { status: 401 }
        ),
      };
    }

    return { user, response: null };
  } catch (error) {
    console.error("读取登录状态失败：", error);

    return {
      user: null,
      response: Response.json(
        { error: "登录状态检查失败，请稍后再试。" },
        { status: 503 }
      ),
    };
  }
}

function useSecureCookie() {
  if (process.env.COOKIE_SECURE === "true") {
    return true;
  }

  if (process.env.COOKIE_SECURE === "false") {
    return false;
  }

  return process.env.NODE_ENV === "production";
}

export async function setSessionCookie(
  token,
  { remember = false, maxAge } = {}
) {
  const cookieStore = await cookies();
  const options = {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookie(),
    path: "/",
  };

  if (remember) {
    options.maxAge = maxAge ?? REMEMBER_SESSION_SECONDS;
  }

  cookieStore.set(SESSION_COOKIE_NAME, token, options);
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return;
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  await getPool().execute("DELETE FROM auth_sessions WHERE token_hash = ?", [
    tokenHash,
  ]);
}
