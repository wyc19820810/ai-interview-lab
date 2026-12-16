import mysql from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const password = "TestPass123!";
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const userA = `ha${suffix}`.slice(0, 20);
const userB = `hb${suffix}`.slice(0, 20);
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
    throw new Error(`注册 ${nickname} 失败：${response.status} ${JSON.stringify(response.data)}`);
  }
  createdUsers.push(nickname);
  return cookiePair(response.setCookies);
}

const interviewId = `history-${suffix}`;
const startedAt = "2026-12-16T10:00:00.000Z";
const endedAt = "2026-12-16T10:20:00.000Z";
const report = {
  knowledge: 80,
  experience: 75,
  communication: 70,
  logic: 65,
  match: 60,
  feedback: "基础扎实，项目经历可以继续深挖。",
};
const messages = [
  { role: "assistant", content: "请简单介绍一下你的项目经历。" },
  { role: "user", content: "我做过一个 React 面试练习平台，负责前端和交互。" },
];
const basePayload = {
  interviewId,
  position: "Web前端工程师",
  difficulty: "中",
  stressMode: false,
  brainTeaser: true,
  messages,
  report,
  resumeName: "测试简历.pdf",
  resumeText: "张小明\n熟悉 React 与 Node.js",
  startedAt,
  endedAt,
};

let cleanupConnection;
try {
  // 未登录接口必须被拒绝。
  const unauth = [
    ["GET /api/interviews", await request("/api/interviews")],
    ["POST /api/interviews", await request("/api/interviews", { method: "POST", body: {} })],
    ["GET /api/interviews/1", await request("/api/interviews/1")],
    ["PATCH /api/interviews/1", await request("/api/interviews/1", { method: "PATCH", body: {} })],
  ];
  for (const [label, response] of unauth) {
    record(`未登录 ${label} 返回 401`, response.status === 401, `status=${response.status}`);
  }

  const cookieA = await register(userA);
  const cookieB = await register(userB);
  record("两个测试用户注册成功并取得 Cookie", Boolean(cookieA && cookieB));

  // 空列表。
  const emptyList = await request("/api/interviews", { cookie: cookieA });
  record(
    "新用户历史列表为空",
    emptyList.status === 200 && Array.isArray(emptyList.data?.interviews) && emptyList.data.interviews.length === 0,
    `status=${emptyList.status} body=${JSON.stringify(emptyList.data)}`
  );

  // 参数校验。
  const invalidId = await request("/api/interviews", {
    method: "POST",
    cookie: cookieA,
    body: { ...basePayload, interviewId: "bad id" },
  });
  record("非法记录标识返回 400", invalidId.status === 400, `status=${invalidId.status} error=${invalidId.data?.error ?? ""}`);

  const invalidMessages = await request("/api/interviews", {
    method: "POST",
    cookie: cookieA,
    body: { ...basePayload, messages: [] },
  });
  record("空对话返回 400", invalidMessages.status === 400, `status=${invalidMessages.status} error=${invalidMessages.data?.error ?? ""}`);

  const invalidReport = await request("/api/interviews", {
    method: "POST",
    cookie: cookieA,
    body: { ...basePayload, report: { ...report, knowledge: 101 } },
  });
  record("非法报告分数返回 400", invalidReport.status === 400, `status=${invalidReport.status} error=${invalidReport.data?.error ?? ""}`);

  // 首次保存。
  const created = await request("/api/interviews", {
    method: "POST",
    cookie: cookieA,
    body: basePayload,
  });
  const recordId = created.data?.interview?.id;
  record(
    "保存面试记录返回 201 且重算总分",
    created.status === 201 &&
      Number.isInteger(recordId) &&
      created.data?.interview?.report?.totalScore === 72.8,
    `status=${created.status} id=${recordId} totalScore=${created.data?.interview?.report?.totalScore}`
  );

  // 列表。
  const list = await request("/api/interviews", { cookie: cookieA });
  const item = list.data?.interviews?.[0];
  record(
    "历史列表返回当前用户记录及摘要",
    list.status === 200 &&
      list.data?.interviews?.length === 1 &&
      item?.id === recordId &&
      item?.position === "Web前端工程师" &&
      item?.totalScore === 72.8 &&
      item?.messageCount === 2 &&
      item?.hasPlan === false &&
      item?.stressMode === false &&
      item?.brainTeaser === true,
    `status=${list.status} item=${JSON.stringify(item)}`
  );

  // 详情：对话、简历、时间。
  const detail = await request(`/api/interviews/${recordId}`, { cookie: cookieA });
  const detailData = detail.data?.interview;
  record(
    "详情返回完整对话、报告与简历快照",
    detail.status === 200 &&
      detailData?.messages?.length === 2 &&
      detailData.messages[0].role === "assistant" &&
      detailData.messages[1].role === "user" &&
      detailData.report?.feedback === report.feedback &&
      detailData.report?.totalScore === 72.8 &&
      detailData.resumeName === "测试简历.pdf" &&
      detailData.resumeText.includes("React") &&
      detailData.plan === "" &&
      detailData.startedAt === startedAt &&
      detailData.endedAt === endedAt,
    `status=${detail.status} messages=${detailData?.messages?.length} plan=${JSON.stringify(detailData?.plan)}`
  );

  // 同一 clientId 再次保存应为更新，不新增记录。
  const extendedMessages = [
    ...messages,
    { role: "assistant", content: "你遇到的最大困难是什么？" },
    { role: "user", content: "我解决了语音识别中断的问题。" },
  ];
  const updated = await request("/api/interviews", {
    method: "POST",
    cookie: cookieA,
    body: {
      ...basePayload,
      messages: extendedMessages,
      report: { ...report, feedback: "更新后的评价：更具体。" },
    },
  });
  record(
    "同 clientId 再次保存返回 200 并更新记录",
    updated.status === 200 &&
      updated.data?.interview?.id === recordId &&
      updated.data?.interview?.messages?.length === 4 &&
      updated.data?.interview?.report?.feedback === "更新后的评价：更具体。",
    `status=${updated.status} id=${updated.data?.interview?.id} messages=${updated.data?.interview?.messages?.length}`
  );

  const listAfterUpdate = await request("/api/interviews", { cookie: cookieA });
  record(
    "幂等更新后列表仍只有一条记录",
    listAfterUpdate.data?.interviews?.length === 1 && listAfterUpdate.data?.interviews?.[0]?.messageCount === 4,
    `count=${listAfterUpdate.data?.interviews?.length} messages=${listAfterUpdate.data?.interviews?.[0]?.messageCount}`
  );

  // PATCH 提升方案。
  const plan = "继续梳理项目中的技术难点，并用 STAR 结构表达。";
  const patched = await request(`/api/interviews/${recordId}`, {
    method: "PATCH",
    cookie: cookieA,
    body: { plan },
  });
  record("PATCH 保存提升方案返回 200", patched.status === 200 && patched.data?.ok === true && patched.data?.plan === plan, `status=${patched.status} body=${JSON.stringify(patched.data)}`);

  const detailWithPlan = await request(`/api/interviews/${recordId}`, { cookie: cookieA });
  record("详情能读到更新后的提升方案", detailWithPlan.data?.interview?.plan === plan, `plan=${JSON.stringify(detailWithPlan.data?.interview?.plan)}`);

  // 再次 POST 不传 plan 时应保留已有方案。
  const preserve = await request("/api/interviews", {
    method: "POST",
    cookie: cookieA,
    body: basePayload,
  });
  record("再次保存未传 plan 时保留旧方案", preserve.status === 200 && preserve.data?.interview?.plan === plan, `status=${preserve.status} plan=${JSON.stringify(preserve.data?.interview?.plan)}`);

  // 用户 B 只看到自己的记录，不能读/改 A 的记录。
  const listB = await request("/api/interviews", { cookie: cookieB });
  record("用户 B 的列表不包含用户 A 的记录", listB.status === 200 && listB.data?.interviews?.length === 0, `status=${listB.status} count=${listB.data?.interviews?.length}`);

  const detailB = await request(`/api/interviews/${recordId}`, { cookie: cookieB });
  record("用户 B 读取用户 A 的详情返回 404", detailB.status === 404, `status=${detailB.status}`);

  const patchB = await request(`/api/interviews/${recordId}`, {
    method: "PATCH",
    cookie: cookieB,
    body: { plan: "越权尝试" },
  });
  record("用户 B 修改用户 A 的方案返回 404", patchB.status === 404, `status=${patchB.status}`);

  record("不同用户数据隔离通过", listB.data?.interviews?.length === 0 && detailB.status === 404 && patchB.status === 404);

  // 非法详情编号。
  const invalidDetailId = await request("/api/interviews/0", { cookie: cookieA });
  record("非法详情编号返回 400", invalidDetailId.status === 400, `status=${invalidDetailId.status}`);

  // 清理并确认级联删除。
  cleanupConnection = await mysql.createConnection(parseDatabaseUrl(process.env.DATABASE_URL));
  if (createdUsers.length > 0) {
    await cleanupConnection.query("DELETE FROM users WHERE username IN (?)", [createdUsers]);
  }
  const [remaining] = await cleanupConnection.execute(
    "SELECT COUNT(*) AS n FROM interview_sessions WHERE client_id = ?",
    [interviewId]
  );
  record("删除测试用户后面试记录级联清除", Number(remaining[0].n) === 0, `remaining=${remaining[0].n}`);
} catch (error) {
  console.error(error);
  results.push({ name: "测试脚本未抛出异常", ok: false });
} finally {
  if (cleanupConnection) {
    try {
      if (createdUsers.length > 0) {
        await cleanupConnection.query("DELETE FROM users WHERE username IN (?)", [createdUsers]);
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
