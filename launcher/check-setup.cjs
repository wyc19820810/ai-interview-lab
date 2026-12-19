/*
 * AI 模拟面试启动器自检脚本。
 *
 * 退出码：
 *   0  - 数据库、表结构、默认账号、题库均已就绪
 *   10 - 需要运行 npm run db:init
 *   11 - 需要运行 npm run db:seed-questions
 *   2  - 配置无效、缺少依赖或数据库连接失败
 */
const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

const projectRoot = process.cwd();
const parseDatabaseUrl = require(
  path.join(projectRoot, "backend", "lib", "database-url.cjs")
);
const { DEFAULT_ACCOUNTS } = require(
  path.join(projectRoot, "backend", "lib", "default-accounts.cjs")
);

const REQUIRED_TABLES = [
  "users",
  "auth_sessions",
  "resumes",
  "interview_sessions",
  "interview_messages",
  "favorites",
  "question_bank",
];

const REQUIRED_COLUMNS = [
  "users.role",
  "interview_messages.answer_outline",
  "interview_sessions.history_comparison",
  "interview_sessions.report_analysis",
  "favorites.answer",
  "favorites.scoring",
  "favorites.answer_source",
  "favorites.answer_bank_label",
  "favorites.answer_category",
  "favorites.answer_difficulty",
];

const BANKS = ["frontend", "python", "brainteaser"];

function loadExpectedBankCounts() {
  const expected = {};

  for (const bank of BANKS) {
    const file = path.join(
      projectRoot,
      "backend",
      "data",
      "question-banks",
      `${bank}.json`
    );
    const data = JSON.parse(fs.readFileSync(file, "utf8"));

    if (!data || !Array.isArray(data.questions)) {
      throw new Error(`题库文件格式不正确：${file}`);
    }

    expected[bank] = data.questions.length;
  }

  return expected;
}

function isPlaceholderApiKey(value) {
  const key = String(value || "").trim();
  return !key || key === "sk-xxxxxxxxxxxxxxxx";
}

function connectOptions(config) {
  return {
    ...config,
    charset: "utf8mb4",
    connectTimeout: 5000,
  };
}

async function areDefaultAccountsReady(connection) {
  const [rows] = await connection.query(
    `SELECT username, role, password_hash
       FROM users
      WHERE username IN (${DEFAULT_ACCOUNTS.map(() => "?").join(", ")})`,
    DEFAULT_ACCOUNTS.map((account) => account.username)
  );
  const accountsByUsername = new Map(
    rows.map((row) => [row.username, row])
  );

  for (const account of DEFAULT_ACCOUNTS) {
    const current = accountsByUsername.get(account.username);

    if (
      !current ||
      current.role !== account.role ||
      typeof current.password_hash !== "string"
    ) {
      return false;
    }

    try {
      if (!(await bcrypt.compare(account.password, current.password_hash))) {
        return false;
      }
    } catch (error) {
      return false;
    }
  }

  return true;
}

async function selfCheck() {
  const apiKey = String(process.env.DEEPSEEK_API_KEY || "").trim();

  if (isPlaceholderApiKey(apiKey)) {
    console.error(
      "自检失败：.env.local 中的 DEEPSEEK_API_KEY 尚未填写，请重新配置。"
    );
    return 2;
  }

  let config;

  try {
    config = parseDatabaseUrl(process.env.DATABASE_URL);
  } catch (error) {
    console.error(`自检失败：${error.message}`);
    return 2;
  }

  if (config.password === "your_password") {
    console.error(
      "自检失败：DATABASE_URL 中仍是示例密码，请在启动器中重新填写 MySQL 密码。"
    );
    return 2;
  }

  let connection;

  try {
    connection = await mysql.createConnection(connectOptions(config));
  } catch (error) {
    if (error && error.code === "ER_BAD_DB_ERROR") {
      console.log("自检：数据库尚未创建，需要运行 npm run db:init。");
      return 10;
    }

    console.error(
      `自检失败：无法连接 MySQL：${(error && error.message) || error}`
    );
    return 2;
  }

  try {
    const [tableRows] = await connection.query("SHOW TABLES");
    const existingTables = new Set(
      tableRows.map((row) => String(Object.values(row)[0]))
    );
    const missingTables = REQUIRED_TABLES.filter(
      (name) => !existingTables.has(name)
    );

    if (missingTables.length > 0) {
      console.log(
        `自检：缺少数据表 ${missingTables.join(", ")}，需要运行 npm run db:init。`
      );
      return 10;
    }

    const [columnRows] = await connection.query(
      "SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ?",
      [config.database]
    );
    const existingColumns = new Set(
      columnRows.map((row) => `${row.TABLE_NAME}.${row.COLUMN_NAME}`)
    );
    const missingColumns = REQUIRED_COLUMNS.filter(
      (name) => !existingColumns.has(name)
    );

    if (missingColumns.length > 0) {
      console.log(
        `自检：表结构需要升级（缺少 ${missingColumns.join(
          ", "
        )}），需要运行 npm run db:init。`
      );
      return 10;
    }

    if (!(await areDefaultAccountsReady(connection))) {
      console.log(
        "自检：默认账号缺失、角色或密码不符合初始化配置，需要运行 npm run db:init。"
      );
      return 10;
    }

    let expected;

    try {
      expected = loadExpectedBankCounts();
    } catch (error) {
      console.error(`自检失败：${error.message}`);
      return 2;
    }

    const [countRows] = await connection.query(
      "SELECT bank, COUNT(*) AS total FROM question_bank WHERE bank IN (?, ?, ?) GROUP BY bank",
      BANKS
    );
    const actual = {};

    for (const row of countRows) {
      actual[row.bank] = Number(row.total);
    }

    const mismatches = BANKS.filter(
      (bank) => actual[bank] !== expected[bank]
    );

    if (mismatches.length > 0) {
      const detail = BANKS.map(
        (bank) => `${bank} ${actual[bank] || 0}/${expected[bank]}`
      ).join("，");
      console.log(
        `自检：题库尚未完整导入（${detail}），需要运行 npm run db:seed-questions。`
      );
      return 11;
    }

    console.log("自检通过：数据库、表结构、题库已就绪。");
    return 0;
  } catch (error) {
    if (error && error.code === "ER_NO_SUCH_TABLE") {
      console.log("自检：数据表不存在，需要运行 npm run db:init。");
      return 10;
    }

    console.error(`自检失败：${(error && error.message) || error}`);
    return 2;
  } finally {
    await connection.end().catch(() => {});
  }
}

selfCheck()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error(`自检异常：${(error && error.stack) || error}`);
    process.exitCode = 2;
  });
