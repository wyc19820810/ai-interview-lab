import mysql from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const results = [];

function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  const setCookies = typeof res.headers.getSetCookie === "function"
    ? res.headers.getSetCookie()
    : [res.headers.get("set-cookie")].filter(Boolean);
  return { status: res.status, data, setCookies };
}

function cookiePair(setCookies) {
  const value = setCookies.find((item) => item.startsWith("ai_interview_session="));
  if (!value) return null;
  return value.split(";")[0];
}

const nickname = `t${Date.now().toString(36)}`.slice(0, 20);
const password = "TestPass123!";

// Unauthenticated calls to protected APIs must be rejected before any business logic.
for (const path of ["/api/auth/me", "/api/chat", "/api/report", "/api/plan"]) {
  const res = await request(path, { method: path === "/api/auth/me" ? "GET" : "POST", body: path === "/api/auth/me" ? undefined : {} });
  record(`未登录 ${path} 返回 401`, res.status === 401, `status=${res.status}`);
}

// Registration validation.
for (const [label, payload] of [
  ["昵称过短", { nickname: "a", password }],
  ["密码过短", { nickname: `bad${nickname}`.slice(0, 20), password: "12345" }],
  ["密码超过 72 字节", { nickname: `long${nickname}`.slice(0, 20), password: "密".repeat(25) }],
]) {
  const res = await request("/api/auth/register", { method: "POST", body: payload });
  record(`注册校验：${label} 返回 400`, res.status === 400, `status=${res.status} error=${res.data?.error ?? ""}`);
}

// Register + automatic login session.
const registered = await request("/api/auth/register", {
  method: "POST",
  body: { nickname, password, remember: true },
});
const testUserCreated = registered.status === 201;
const registerCookie = cookiePair(registered.setCookies);
record("注册成功返回 201 和用户信息", registered.status === 201 && registered.data?.user?.nickname === nickname, `status=${registered.status} body=${JSON.stringify(registered.data)}`);
record("注册响应带 HttpOnly 会话 Cookie", Boolean(registerCookie) && registered.setCookies.some((c) => /HttpOnly/i.test(c)) && registered.setCookies.some((c) => /SameSite=Lax/i.test(c)), registered.setCookies.join(" | "));
record("记住登录时 Cookie 带 30 天 Max-Age", registered.setCookies.some((c) => /Max-Age=2592000/i.test(c)), registered.setCookies.join(" | "));

const meAfterRegister = await request("/api/auth/me", { cookie: registerCookie });
record("注册后 /me 返回当前用户", meAfterRegister.status === 200 && meAfterRegister.data?.user?.nickname === nickname, `status=${meAfterRegister.status} body=${JSON.stringify(meAfterRegister.data)}`);

// Duplicate nickname and wrong password.
const duplicate = await request("/api/auth/register", { method: "POST", body: { nickname, password } });
record("重复昵称返回 409", duplicate.status === 409, `status=${duplicate.status} error=${duplicate.data?.error ?? ""}`);

const wrongLogin = await request("/api/auth/login", { method: "POST", body: { nickname, password: "WrongPass123!" } });
record("错误密码返回 401 且不暴露账号信息", wrongLogin.status === 401 && wrongLogin.data?.error === "昵称或密码错误。", `status=${wrongLogin.status} error=${wrongLogin.data?.error ?? ""}`);

// Login with remember=false, verify cookie has no Max-Age, then remember=true.
const shortLogin = await request("/api/auth/login", { method: "POST", body: { nickname, password, remember: false } });
const shortCookie = cookiePair(shortLogin.setCookies);
record("普通登录成功", shortLogin.status === 200 && Boolean(shortCookie), `status=${shortLogin.status} body=${JSON.stringify(shortLogin.data)}`);
record("普通登录 Cookie 为会话 Cookie（无 Max-Age/Expires）", shortLogin.setCookies.length > 0 && shortLogin.setCookies.every((c) => !/Max-Age=/i.test(c) && !/Expires=/i.test(c)), shortLogin.setCookies.join(" | "));

const login = await request("/api/auth/login", { method: "POST", body: { nickname, password, remember: true } });
const loginCookie = cookiePair(login.setCookies);
record("记住登录成功并带 30 天 Max-Age", login.status === 200 && Boolean(loginCookie) && login.setCookies.some((c) => /Max-Age=2592000/i.test(c)), `status=${login.status} cookies=${login.setCookies.join(" | ")}`);

const meAfterLogin = await request("/api/auth/me", { cookie: shortCookie });
record("会话 Cookie 可用于 /me", meAfterLogin.status === 200 && meAfterLogin.data?.user?.nickname === nickname, `status=${meAfterLogin.status}`);

const badCookie = await request("/api/auth/me", { cookie: "ai_interview_session=invalid-token" });
record("伪造会话 Cookie 返回 401", badCookie.status === 401, `status=${badCookie.status}`);

// Logout invalidates only the current session.
const logout = await request("/api/auth/logout", { method: "POST", cookie: loginCookie });
record("退出登录返回 200 并清 Cookie", logout.status === 200 && logout.setCookies.some((c) => /ai_interview_session=;/i.test(c) || /Max-Age=0/i.test(c)), `status=${logout.status} cookies=${logout.setCookies.join(" | ")}`);

const meAfterLogout = await request("/api/auth/me", { cookie: loginCookie });
record("退出后旧会话 Cookie 失效", meAfterLogout.status === 401, `status=${meAfterLogout.status}`);

const meStillValid = await request("/api/auth/me", { cookie: shortCookie });
record("退出仅注销当前会话，其他会话仍有效", meStillValid.status === 200, `status=${meStillValid.status}`);

// Authenticated request should pass auth and reach business validation (invalid position => 400),
// without calling the model service.
const chat = await request("/api/chat", {
  method: "POST",
  cookie: shortCookie,
  body: { position: "不存在的岗位", messages: [] },
});
record(
  "已登录访问 /api/chat 通过鉴权（非法岗位返回 400）",
  chat.status === 400,
  `status=${chat.status} body=${JSON.stringify(chat.data)}`
);

async function cleanupTestUser() {
  if (!testUserCreated) return;
  if (!process.env.DATABASE_URL) {
    console.log("CLEANUP skipped: DATABASE_URL 未配置。");
    return;
  }

  try {
    const connection = await mysql.createConnection({
      ...parseDatabaseUrl(process.env.DATABASE_URL),
      charset: "utf8mb4",
    });
    try {
      await connection.execute("DELETE FROM users WHERE username = ?", [nickname]);
      console.log(`CLEANUP removed test user ${nickname} (if present).`);
    } finally {
      await connection.end();
    }
  } catch (error) {
    console.warn(`CLEANUP failed for ${nickname}: ${error.message}`);
  }
}

await cleanupTestUser();

const failed = results.filter((item) => !item.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.error("FAILED:", failed.map((item) => item.name).join(", "));
  process.exitCode = 1;
}
