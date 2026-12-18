import mysql from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const password = "TestPass123!";
const suffix = `${Date.now().toString(36)}${Math.random()
  .toString(36)
  .slice(2, 5)}`.slice(-9);
const nicknameA = `ca${suffix}`;
const nicknameB = `cb${suffix}`;
const noteId = `note-cloud-test-${suffix}`;
const results = [];
let connection;
let createdUsers = [];

function record(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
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

function getSessionCookie(setCookies) {
  const value = setCookies.find((item) =>
    item.startsWith("ai_interview_session=")
  );
  return value ? value.split(";")[0] : null;
}

async function register(nickname) {
  const response = await request("/api/auth/register", {
    method: "POST",
    body: { nickname, password, remember: false },
  });
  return { ...response, cookie: getSessionCookie(response.setCookies) };
}

async function addSession(userId, clientId, position, score, endedAt) {
  await connection.execute(
    `INSERT INTO interview_sessions
       (user_id, client_id, position, difficulty, knowledge, experience,
        communication, logic, match_score, total_score, feedback,
        started_at, ended_at)
     VALUES (?, ?, ?, '进阶', 18, 18, 18, 18, 18, ?, '自动化验证记录', ?, ?)`,
    [userId, clientId, position, score, endedAt, endedAt]
  );
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("缺少 DATABASE_URL；test:cloud 需要连接测试数据库。");
  }

  connection = await mysql.createConnection(
    parseDatabaseUrl(process.env.DATABASE_URL)
  );

  const anonymousNotes = await request("/api/notes");
  record("未登录读取云端笔记返回 401", anonymousNotes.status === 401);

  const userA = await register(nicknameA);
  const userB = await register(nicknameB);
  createdUsers = [nicknameA, nicknameB];
  record(
    "注册两个相互隔离的测试账号",
    userA.status === 201 &&
      userB.status === 201 &&
      Boolean(userA.cookie) &&
      Boolean(userB.cookie),
    `A=${userA.status}, B=${userB.status}`
  );

  if (!userA.cookie || !userB.cookie) {
    return;
  }

  const initialNotes = await request("/api/notes", { cookie: userA.cookie });
  record(
    "新账号的云端笔记列表为空",
    initialNotes.status === 200 && initialNotes.data?.notes?.length === 0
  );

  const now = Date.now();
  const notePayload = {
    id: noteId,
    title: "TCP 三次握手复盘",
    content: "<p>第一次回答：SYN、SYN+ACK、ACK。</p>",
    question: "请说明 TCP 三次握手的过程。",
    interviewId: `interview-${suffix}`,
    messageIndex: 3,
    position: "Web前端工程师",
    difficulty: "进阶",
    createdAt: now - 1000,
    updatedAt: now,
  };
  const created = await request("/api/notes", {
    method: "POST",
    body: notePayload,
    cookie: userA.cookie,
  });
  record(
    "登录用户可把带题目、面试关联和富文本的笔记保存到 MySQL",
    created.status === 200 &&
      created.data?.note?.id === noteId &&
      created.data.note.title === notePayload.title &&
      created.data.note.content === notePayload.content &&
      created.data.note.question === notePayload.question &&
      created.data.note.interviewId === notePayload.interviewId &&
      created.data.note.messageIndex === 3 &&
      created.data.note.updatedAt === now,
    `status=${created.status}, error=${created.data?.error || ""}`
  );

  const updatedAt = now + 1000;
  const updated = await request("/api/notes", {
    method: "POST",
    body: {
      ...notePayload,
      title: "TCP 三次握手复盘（已更新）",
      content: "<p>补充：第三次握手可以携带数据。</p>",
      updatedAt,
    },
    cookie: userA.cookie,
  });
  const afterUpdate = await request("/api/notes", {
    cookie: userA.cookie,
  });
  record(
    "同一笔记再次保存会更新而不是重复创建",
    updated.status === 200 &&
      updated.data?.note?.content.includes("第三次握手") &&
      updated.data.note.updatedAt === updatedAt &&
      afterUpdate.data?.notes?.length === 1 &&
      afterUpdate.data.notes[0].content.includes("第三次握手"),
    `status=${updated.status}, count=${afterUpdate.data?.notes?.length}`
  );

  const otherUserNotes = await request("/api/notes", {
    cookie: userB.cookie,
  });
  record(
    "账号 B 看不到账号 A 的笔记",
    otherUserNotes.status === 200 && otherUserNotes.data?.notes?.length === 0
  );

  const otherUserDelete = await request(`/api/notes/${noteId}`, {
    method: "DELETE",
    cookie: userB.cookie,
  });
  const afterOtherDelete = await request("/api/notes", {
    cookie: userA.cookie,
  });
  record(
    "账号 B 无法删除账号 A 的笔记",
    otherUserDelete.status === 404 &&
      afterOtherDelete.data?.notes?.length === 1
  );

  const deleted = await request(`/api/notes/${noteId}`, {
    method: "DELETE",
    cookie: userA.cookie,
  });
  const deleteAgain = await request(`/api/notes/${noteId}`, {
    method: "DELETE",
    cookie: userA.cookie,
  });
  record(
    "笔记所有者可以删除云端笔记，重复删除返回 404",
    deleted.status === 200 &&
      deleted.data?.ok === true &&
      deleteAgain.status === 404
  );

  const [userRows] = await connection.query(
    "SELECT id, username FROM users WHERE username IN (?, ?)",
    [nicknameA, nicknameB]
  );
  const idByNickname = new Map(
    userRows.map((row) => [row.username, Number(row.id)])
  );
  const userIdA = idByNickname.get(nicknameA);
  const userIdB = idByNickname.get(nicknameB);

  await addSession(
    userIdA,
    `a-low-${suffix}`,
    "Web前端工程师",
    80,
    "2026-01-01 08:00:00.000"
  );
  await addSession(
    userIdA,
    `a-best-late-${suffix}`,
    "Python算法工程师",
    90,
    "2026-01-02 12:00:00.000"
  );
  await addSession(
    userIdA,
    `a-best-early-${suffix}`,
    "Web前端工程师",
    90,
    "2026-01-01 09:00:00.000"
  );
  await addSession(
    userIdB,
    `b-best-${suffix}`,
    "Python算法工程师",
    85,
    "2026-01-03 10:00:00.000"
  );
  await addSession(
    userIdB,
    `b-low-${suffix}`,
    "Web前端工程师",
    70,
    "2026-01-01 07:00:00.000"
  );

  const boardA = await request("/api/leaderboard", {
    cookie: userA.cookie,
  });
  const boardB = await request("/api/leaderboard", {
    cookie: userB.cookie,
  });
  const entries = boardA.data?.entries || [];
  const aEntry = entries.find((entry) => entry.nickname === nicknameA);
  const bEntry = entries.find((entry) => entry.nickname === nicknameB);

  record(
    "排行榜从数据库读取所有账号成绩，每位用户只占一个名次",
    boardA.status === 200 &&
      entries.length === 2 &&
      aEntry?.rank === 1 &&
      bEntry?.rank === 2,
    `status=${boardA.status}, entries=${entries
      .map((entry) => `${entry.rank}:${entry.nickname}:${entry.totalScore}`)
      .join(",")}`
  );
  record(
    "排行榜取每位用户最高分，同分取更早完成的一场",
    aEntry?.totalScore === 90 &&
      aEntry?.position === "Web前端工程师" &&
      bEntry?.totalScore === 85 &&
      aEntry?.isCurrentUser === true &&
      bEntry?.isCurrentUser === false,
    `A=${aEntry?.position}/${aEntry?.totalScore}, B=${bEntry?.totalScore}`
  );
  record(
    "当前用户最佳成绩单独返回",
    boardA.data?.currentUserBest?.totalScore === 90 &&
      boardA.data.currentUserBest.position === "Web前端工程师" &&
      boardB.data?.currentUserBest?.totalScore === 85 &&
      boardB.data.currentUserBest.position === "Python算法工程师"
  );
}

try {
  await main();
} catch (error) {
  record("测试执行未抛出异常", false, error.message);
} finally {
  if (connection && createdUsers.length > 0) {
    try {
      await connection.query("DELETE FROM users WHERE username IN (?)", [
        createdUsers,
      ]);
      console.log("已清理测试账号及其关联数据。");
    } catch (error) {
      console.error(`清理测试账号失败：${error.message}`);
      results.push({ name: "清理测试账号", ok: false });
    }
  }
  if (connection) {
    await connection.end();
  }
}

const failed = results.filter((item) => !item.ok);
console.log(`\n${results.length - failed.length}/${results.length} 项检查通过。`);

if (failed.length > 0) {
  process.exitCode = 1;
}
