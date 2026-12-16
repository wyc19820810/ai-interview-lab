import bcrypt from "bcryptjs";
import { createConnection } from "mysql2/promise";

const TEST_USERNAME = "testuser";
const TEST_PASSWORD = "TestPass123!";

function parseDatabaseUrl() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("未配置 DATABASE_URL，请先在 .env.local 中填写。");
  }

  let url;

  try {
    url = new URL(connectionString);
  } catch (error) {
    throw new Error("DATABASE_URL 格式不正确。");
  }

  if (url.protocol !== "mysql:") {
    throw new Error("DATABASE_URL 必须使用 mysql:// 协议。");
  }

  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));

  if (!url.hostname || !url.username || !database) {
    throw new Error("DATABASE_URL 需要包含用户名、主机名和数据库名。");
  }

  return {
    host: url.hostname.replace(/^\[|\]$/g, ""),
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password || ""),
    database,
  };
}

async function main() {
  const config = parseDatabaseUrl();
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
  const connection = await createConnection({
    ...config,
    charset: "utf8mb4",
  });

  try {
    await connection.execute(
      "INSERT INTO users (username, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = ?",
      [TEST_USERNAME, passwordHash, passwordHash]
    );
    await connection.execute(
      "DELETE FROM auth_sessions WHERE user_id = (SELECT id FROM users WHERE username = ?)",
      [TEST_USERNAME]
    );

    console.log(`本地测试账号已就绪：${TEST_USERNAME}`);
    console.log(`测试密码：${TEST_PASSWORD}`);
    console.log("该账号仅用于本地开发与演示，请勿在生产环境保留。");
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("创建测试账号失败：", error.message);
  console.error(
    "请确认已运行 npm run db:init，且 .env.local 中的 DATABASE_URL 可以连接。"
  );
  process.exitCode = 1;
});
