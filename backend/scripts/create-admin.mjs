import { parseArgs } from "node:util";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import databaseUrl from "../lib/database-url.cjs";
import defaultAccounts from "../lib/default-accounts.cjs";

const { DEFAULT_ADMIN_ACCOUNT } = defaultAccounts;

let values;

try {
  ({ values } = parseArgs({
    options: {
      username: { type: "string" },
      password: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
    allowPositionals: false,
  }));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

if (values.help) {
  console.log(
    "创建管理员或重置管理员密码：npm run db:admin -- --username 你的管理员名 --password '你的新密码'\n" +
      `未传入参数时使用默认管理员账号 ${DEFAULT_ADMIN_ACCOUNT.username} / ${DEFAULT_ADMIN_ACCOUNT.password}。\n` +
      "用户名 2–20 个字符，密码至少 6 个字符且不超过 72 个字节；建议为自己的新管理员设置独立密码。"
  );
  process.exit(0);
}

const username = (values.username || DEFAULT_ADMIN_ACCOUNT.username)
  .normalize("NFC")
  .trim();
const password = values.password || DEFAULT_ADMIN_ACCOUNT.password;
const usernameLength = Array.from(username).length;
const passwordBytes = Buffer.byteLength(password, "utf8");

if (usernameLength < 2 || usernameLength > 20) {
  console.error("管理员用户名长度需为 2–20 个字符。");
  process.exit(1);
}

if (password.length < 6 || passwordBytes > 72) {
  console.error("管理员密码至少 6 个字符，且不能超过 72 个字节。");
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("缺少 DATABASE_URL，请先在 .env.local 中配置数据库连接。");
  process.exit(1);
}

let connection;

try {
  const config = {
    ...databaseUrl(process.env.DATABASE_URL),
    decimalNumbers: true,
  };
  connection = await mysql.createConnection(config);
  await connection.beginTransaction();
  const passwordHash = await bcrypt.hash(password, 10);
  await connection.execute(
    `INSERT INTO users (username, password_hash, role)
     VALUES (?, ?, 'admin')
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = 'admin'`,
    [username, passwordHash]
  );
  const [rows] = await connection.execute(
    "SELECT id, role FROM users WHERE username = ? LIMIT 1",
    [username]
  );
  const user = rows[0];
  // 改密或提权后撤销该账号已有的登录会话，需用新密码重新登录。
  await connection.execute("DELETE FROM auth_sessions WHERE user_id = ?", [
    user.id,
  ]);
  await connection.commit();
  console.log(
    `管理员账号 ${username} 已就绪（密码已按本次设置更新，原有登录会话已失效）。`
  );
} catch (error) {
  if (connection) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      // 忽略回滚失败
    }
  }
  console.error("设置管理员账号失败：", error.message || error);
  process.exitCode = 1;
} finally {
  if (connection) {
    await connection.end();
  }
}
