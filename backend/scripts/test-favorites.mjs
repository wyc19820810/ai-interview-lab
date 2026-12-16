import mysql from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const password = "TestPass123!";
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const userA = `fa${suffix}`.slice(0, 20);
const userB = `fb${suffix}`.slice(0, 20);
const results = [];
let createdUsers = [];

function record(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;

  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  const setCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie")].filter(Boolean);
  return { status: response.status, data, setCookies };
}

function cookiePair(setCookies) {
  const value = setCookies.find((item) =>
    item.startsWith("ai_interview_session=")
  );
  return value ? value.split(";")[0] : null;
}

async function register(nickname) {
  const response = await request("/api/auth/register", {
    method: "POST",
    body: { nickname, password, remember: true },
  });

  if (response.status !== 201) {
    throw new Error(
      `注册 ${nickname} 失败：${response.status} ${JSON.stringify(response.data)}`
    );
  }

  createdUsers.push(nickname);
  return cookiePair(response.setCookies);
}

let cleanupConnection;
try {
  const unauth = [
    ["GET /api/favorites", await request("/api/favorites")],
    [
      "POST /api/favorites",
      await request("/api/favorites", {
        method: "POST",
        body: { question: "未登录收藏" },
      }),
    ],
    [
      "DELETE /api/favorites/1",
      await request("/api/favorites/1", { method: "DELETE" }),
    ],
  ];
  for (const [label, response] of unauth) {
    record(
      `未登录 ${label} 返回 401`,
      response.status === 401,
      `status=${response.status}`
    );
  }

  const cookieA = await register(userA);
  const cookieB = await register(userB);
  record("两个测试用户注册成功并取得 Cookie", Boolean(cookieA && cookieB));

  const listEmpty = await request("/api/favorites", { cookie: cookieA });
  record(
    "新用户收藏列表为空",
    listEmpty.status === 200 &&
      Array.isArray(listEmpty.data?.favorites) &&
      listEmpty.data.favorites.length === 0,
    `status=${listEmpty.status} body=${JSON.stringify(listEmpty.data)}`
  );

  const emptyQuestion = await request("/api/favorites", {
    method: "POST",
    cookie: cookieA,
    body: { question: "  \n  " },
  });
  record(
    "空题目返回 400",
    emptyQuestion.status === 400,
    `status=${emptyQuestion.status} error=${emptyQuestion.data?.error ?? ""}`
  );

  const badInterview = await request("/api/favorites", {
    method: "POST",
    cookie: cookieA,
    body: {
      question: "带非法来源标识的题目",
      interviewId: "bad id",
      messageIndex: 0,
    },
  });
  record(
    "非法来源面试标识返回 400",
    badInterview.status === 400,
    `status=${badInterview.status} error=${badInterview.data?.error ?? ""}`
  );

  const firstQuestion = "请介绍一下你的 React 项目";
  const first = await request("/api/favorites", {
    method: "POST",
    cookie: cookieA,
    body: {
      question: `  ${firstQuestion}\r\n  `,
      position: "Web前端工程师",
      interviewId: "favorite-test-interview",
      messageIndex: 0,
    },
  });
  const firstId = first.data?.favorite?.id;
  record(
    "新增收藏返回 200 且消息序号 0 被保留",
    first.status === 200 &&
      Number.isInteger(firstId) &&
      first.data?.favorite?.question === firstQuestion &&
      first.data?.favorite?.sourceMessageIndex === 0 &&
      first.data?.favorite?.position === "Web前端工程师" &&
      first.data?.favorite?.sourceInterviewId === "favorite-test-interview",
    `status=${first.status} favorite=${JSON.stringify(first.data?.favorite)}`
  );

  const duplicate = await request("/api/favorites", {
    method: "POST",
    cookie: cookieA,
    body: { question: firstQuestion, position: "Web前端工程师" },
  });
  record(
    "重复收藏同一题目幂等且不新增",
    duplicate.status === 200 && duplicate.data?.favorite?.id === firstId,
    `status=${duplicate.status} id=${duplicate.data?.favorite?.id}`
  );

  const second = await request("/api/favorites", {
    method: "POST",
    cookie: cookieA,
    body: { question: "你遇到过的最大技术挑战是什么？" },
  });
  const secondId = second.data?.favorite?.id;
  record(
    "新增第二条收藏返回 200",
    second.status === 200 &&
      Number.isInteger(secondId) &&
      secondId !== firstId,
    `status=${second.status} id=${secondId}`
  );

  const list = await request("/api/favorites", { cookie: cookieA });
  const listIds = list.data?.favorites?.map((item) => item.id) ?? [];
  record(
    "列表按创建顺序返回当前用户全部收藏",
    list.status === 200 &&
      list.data?.favorites?.length === 2 &&
      listIds.includes(firstId) &&
      listIds.includes(secondId),
    `status=${list.status} ids=${listIds.join(",")}`
  );

  const listB = await request("/api/favorites", { cookie: cookieB });
  record(
    "另一个用户看不到该收藏",
    listB.status === 200 && listB.data?.favorites?.length === 0,
    `status=${listB.status} count=${listB.data?.favorites?.length}`
  );

  const deleteOther = await request(`/api/favorites/${firstId}`, {
    method: "DELETE",
    cookie: cookieB,
  });
  record(
    "另一个用户不能删除该收藏",
    deleteOther.status === 404,
    `status=${deleteOther.status}`
  );

  const invalidDelete = await request("/api/favorites/0", {
    method: "DELETE",
    cookie: cookieA,
  });
  record(
    "非法收藏编号返回 400",
    invalidDelete.status === 400,
    `status=${invalidDelete.status}`
  );

  const deleteOwn = await request(`/api/favorites/${firstId}`, {
    method: "DELETE",
    cookie: cookieA,
  });
  record(
    "删除自己的收藏返回 200",
    deleteOwn.status === 200 && deleteOwn.data?.ok === true,
    `status=${deleteOwn.status} body=${JSON.stringify(deleteOwn.data)}`
  );

  const remaining = await request("/api/favorites", { cookie: cookieA });
  record(
    "删除后列表只剩另一条收藏",
    remaining.status === 200 &&
      remaining.data?.favorites?.length === 1 &&
      remaining.data.favorites[0].id === secondId,
    `status=${remaining.status} count=${remaining.data?.favorites?.length}`
  );

  cleanupConnection = await mysql.createConnection(
    parseDatabaseUrl(process.env.DATABASE_URL)
  );
  if (createdUsers.length > 0) {
    await cleanupConnection.query(
      "DELETE FROM users WHERE username IN (?)",
      [createdUsers]
    );
  }
  const [remainingRows] = await cleanupConnection.execute(
    "SELECT COUNT(*) AS n FROM favorites WHERE user_id IN (SELECT id FROM users WHERE username IN (?))",
    [createdUsers.length > 0 ? createdUsers : ["__none__"]]
  );
  record(
    "删除测试用户后收藏题级联清除",
    Number(remainingRows[0].n) === 0,
    `remaining=${remainingRows[0].n}`
  );
} catch (error) {
  console.error(error);
  results.push({ name: "测试脚本未抛出异常", ok: false });
} finally {
  if (cleanupConnection) {
    try {
      if (createdUsers.length > 0) {
        await cleanupConnection.query(
          "DELETE FROM users WHERE username IN (?)",
          [createdUsers]
        );
      }
      await cleanupConnection.end();
    } catch (error) {
      console.error("清理数据库连接失败：", error);
    }
  }

  const failed = results.filter((item) => !item.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}
