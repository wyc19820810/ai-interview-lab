import bcrypt from "bcryptjs";
import { createConnection } from "mysql2/promise";
import parseDatabaseUrl from "../lib/database-url.cjs";

const TEST_USERNAME = "testuser";
const TEST_PASSWORD = "TestPass123!";

async function main() {
  const config = parseDatabaseUrl(process.env.DATABASE_URL);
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
