import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { getPool } from "./db";
import { getUserProfileById } from "./user-profile";

export {
  normalizeUsername,
  validateCredentials,
  validatePassword,
} from "../../shared/credentials";

export const SESSION_COOKIE_NAME = "ai_interview_session";
export const REMEMBER_SESSION_SECONDS = 60 * 60 * 24 * 30;
export const DEFAULT_SESSION_SECONDS = 60 * 60 * 24;

const BCRYPT_COST = 10;

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId,
  remember,
  executor = getPool()
) {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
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

  const tokenHash = hashSessionToken(token);
  const [rows] = await getPool().execute(
    `SELECT users.id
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

  return getUserProfileById(Number(rows[0].id));
}

export async function getCurrentSessionTokenHash() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return token ? hashSessionToken(token) : null;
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

export async function requireAdmin() {
  const auth = await requireUser();

  if (auth.response) {
    return auth;
  }

  if (auth.user.role !== "admin") {
    return {
      user: null,
      response: Response.json(
        { error: "该操作仅限管理员使用。" },
        { status: 403 }
      ),
    };
  }

  return auth;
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

function buildCookieOptions({ maxAge } = {}) {
  const options = {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookie(),
    path: "/",
  };

  if (maxAge !== undefined) {
    options.maxAge = maxAge;
  }

  return options;
}

export async function setSessionCookie(
  token,
  { remember = false, maxAge } = {}
) {
  const cookieStore = await cookies();
  const cookieMaxAge = remember
    ? maxAge ?? REMEMBER_SESSION_SECONDS
    : undefined;

  cookieStore.set(
    SESSION_COOKIE_NAME,
    token,
    buildCookieOptions({ maxAge: cookieMaxAge })
  );
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();

  cookieStore.set(
    SESSION_COOKIE_NAME,
    "",
    buildCookieOptions({ maxAge: 0 })
  );
}

export async function destroySessionByToken(token) {
  if (!token) {
    return;
  }

  const tokenHash = hashSessionToken(token);

  await getPool().execute("DELETE FROM auth_sessions WHERE token_hash = ?", [
    tokenHash,
  ]);
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return;
  }

  await destroySessionByToken(token);
}
