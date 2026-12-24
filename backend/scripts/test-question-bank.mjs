import mysql from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const password = "TestPass123!";
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const username = `qb${suffix}`.slice(0, 20);
const results = [];
let createdUsers = [];
let cleanupConnection;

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

async function register() {
  const response = await request("/api/auth/register", {
    method: "POST",
    body: { nickname: username, password, remember: true },
  });

  if (response.status !== 201) {
    throw new Error(
      `注册测试用户失败：${response.status} ${JSON.stringify(response.data)}`
    );
  }

  createdUsers.push(username);
  return cookiePair(response.setCookies);
}

async function getQuestion(connection, where, params) {
  const [rows] = await connection.execute(
    `SELECT question, answer, bank, scoring
       FROM question_bank
      WHERE ${where}
      ORDER BY source_order ASC, id ASC
      LIMIT 1`,
    params
  );

  if (!rows[0]) {
    throw new Error(`题库中没有找到符合条件的题目：${where}`);
  }

  return rows[0];
}

try {
  cleanupConnection = await mysql.createConnection({
    ...parseDatabaseUrl(process.env.DATABASE_URL),
    charset: "utf8mb4",
  });
  const [bankRows] = await cleanupConnection.execute(
    `SELECT bank, COUNT(*) AS total
       FROM question_bank
      WHERE bank IN ('frontend', 'python', 'brainteaser')
      GROUP BY bank`
  );
  const counts = Object.fromEntries(
    bankRows.map((row) => [row.bank, Number(row.total)])
  );

  record(
    "题库数据已导入（前端/Python/脑洞 = 208/110/275）",
    counts.frontend === 208 &&
      counts.python === 110 &&
      counts.brainteaser === 275,
    `frontend=${counts.frontend} python=${counts.python} brainteaser=${counts.brainteaser}`
  );

  const [extraRows] = await cleanupConnection.execute(
    "SELECT COUNT(*) AS total FROM question_bank WHERE bank = 'python' AND is_extra = 1"
  );
  record(
    "Python 题库包含 23 道额外补录题",
    Number(extraRows[0].total) === 23,
    `extra=${extraRows[0].total}`
  );

  const frontQuestion = await getQuestion(
    cleanupConnection,
    "bank = 'frontend' AND difficulty = ?",
    ["进阶"]
  );
  const brainQuestion = await getQuestion(
    cleanupConnection,
    "bank = 'brainteaser' AND scoring IS NOT NULL"
  );
  const pythonQuestion = await getQuestion(
    cleanupConnection,
    "bank = 'python' AND is_extra = 1"
  );
  const secondPythonQuestion = await getQuestion(
    cleanupConnection,
    "bank = 'python' AND is_extra = 0"
  );

  const cookie = await register();
  record("题库测试用户注册成功", Boolean(cookie));

  const frontWithGreeting = await request("/api/favorites", {
    method: "POST",
    cookie,
    body: {
      question: `你好，我们开始面试。\n${frontQuestion.question}`,
      position: "Web前端工程师",
    },
  });
  record(
    "收藏含问候语的前端题目能匹配标准答案",
    frontWithGreeting.status === 200 &&
      frontWithGreeting.data?.favorite?.answer === frontQuestion.answer &&
      frontWithGreeting.data?.favorite?.answerBank === "frontend" &&
      frontWithGreeting.data?.favorite?.matchedQuestion ===
        frontQuestion.question,
    `status=${frontWithGreeting.status} bank=${frontWithGreeting.data?.favorite?.answerBank}`
  );

  const brain = await request("/api/favorites", {
    method: "POST",
    cookie,
    body: {
      question: `请回答：${brainQuestion.question}`,
      position: "Web前端工程师",
    },
  });
  record(
    "前端岗位也能匹配共享脑洞题的标准答案与评分标准",
    brain.status === 200 &&
      brain.data?.favorite?.answer === brainQuestion.answer &&
      brain.data?.favorite?.scoring === brainQuestion.scoring &&
      brain.data?.favorite?.answerBank === "brainteaser",
    `status=${brain.status} bank=${brain.data?.favorite?.answerBank} scoring=${Boolean(brain.data?.favorite?.scoring)}`
  );

  const pythonWithFront = await request("/api/favorites", {
    method: "POST",
    cookie,
    body: {
      question: pythonQuestion.question,
      position: "Web前端工程师",
    },
  });
  record(
    "前端岗位不会匹配 Python 专属题库答案",
    pythonWithFront.status === 200 &&
      pythonWithFront.data?.favorite?.answerBank !== "python",
    `status=${pythonWithFront.status} bank=${pythonWithFront.data?.favorite?.answerBank}`
  );

  const pythonWithPython = await request("/api/favorites", {
    method: "POST",
    cookie,
    body: {
      question: secondPythonQuestion.question,
      position: "Python算法工程师",
    },
  });
  record(
    "Python 岗位能匹配 Python 题库标准答案",
    pythonWithPython.status === 200 &&
      pythonWithPython.data?.favorite?.answer ===
        secondPythonQuestion.answer &&
      pythonWithPython.data?.favorite?.answerBank === "python",
    `status=${pythonWithPython.status} bank=${pythonWithPython.data?.favorite?.answerBank}`
  );

  const unknownQuestion = await request("/api/favorites", {
    method: "POST",
    cookie,
    body: {
      question: "这是一道题库中没有的临时测试题目，请说明你的思路。",
      position: "Web前端工程师",
    },
  });
  record(
    "题库中不存在的收藏题仍可保存且无标准答案",
    unknownQuestion.status === 200 &&
      unknownQuestion.data?.favorite?.answer === null,
    `status=${unknownQuestion.status} answer=${String(unknownQuestion.data?.favorite?.answer)}`
  );

  const list = await request("/api/favorites", { cookie });
  const listItems = list.data?.favorites ?? [];
  record(
    "收藏列表返回所有题目及答案字段",
    list.status === 200 &&
      listItems.length === 5 &&
      listItems.filter((item) => item.answer).length === 3,
    `status=${list.status} count=${listItems.length} withAnswer=${listItems.filter((item) => item.answer).length}`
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
