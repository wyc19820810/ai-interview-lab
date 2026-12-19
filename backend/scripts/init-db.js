const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const parseDatabaseUrl = require("../lib/database-url.cjs");
const { DEFAULT_ACCOUNTS } = require("../lib/default-accounts.cjs");

const LEADERBOARD_MIGRATION = "leaderboard_entries_v1";

function quoteIdentifier(name) {
  return `\`${name.replace(/`/g, "``")}\``;
}

async function addColumnIfMissing(connection, table, column, definition) {
  try {
    await connection.query(
      `ALTER TABLE ${quoteIdentifier(table)} ADD COLUMN ${quoteIdentifier(column)} ${definition}`
    );
  } catch (error) {
    if (error.code !== "ER_DUP_FIELDNAME") {
      throw error;
    }
  }
}

async function migrateLeaderboard(connection) {
  const [applied] = await connection.execute(
    "SELECT name FROM schema_migrations WHERE name = ? LIMIT 1",
    [LEADERBOARD_MIGRATION]
  );

  if (applied.length > 0) {
    return;
  }

  await connection.beginTransaction();

  try {
    // 从旧版“按最佳面试记录实时计算”的排行榜迁入一份数据；
    // 只执行一次，管理员之后删除的榜单条目不会因再次初始化而恢复。
    await connection.query(
      `INSERT INTO leaderboard_entries
         (user_id, position, total_score, recorded_at, source, source_session_id)
       SELECT s.user_id, s.position, s.total_score,
              COALESCE(s.ended_at, s.created_at), 'interview', s.id
         FROM interview_sessions s
        WHERE s.total_score IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM leaderboard_entries e WHERE e.user_id = s.user_id
          )
          AND NOT EXISTS (
            SELECT 1
              FROM interview_sessions better
             WHERE better.user_id = s.user_id
               AND better.total_score IS NOT NULL
               AND (
                 better.total_score > s.total_score
                 OR (
                   better.total_score = s.total_score
                   AND (
                     COALESCE(better.ended_at, better.created_at) <
                       COALESCE(s.ended_at, s.created_at)
                     OR (
                       COALESCE(better.ended_at, better.created_at) =
                         COALESCE(s.ended_at, s.created_at)
                       AND better.id < s.id
                     )
                   )
                 )
               )
          )
        ORDER BY s.user_id ASC, s.total_score DESC,
                 COALESCE(s.ended_at, s.created_at) ASC, s.id ASC`
    );
    await connection.execute(
      "INSERT INTO schema_migrations (name) VALUES (?)",
      [LEADERBOARD_MIGRATION]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

async function ensureDefaultAccounts(connection) {
  // 不在事务中做 bcrypt 计算，尽量缩短事务持锁时间。
  const accounts = await Promise.all(
    DEFAULT_ACCOUNTS.map(async (account) => ({
      ...account,
      passwordHash: await bcrypt.hash(account.password, 10),
    }))
  );

  await connection.beginTransaction();

  try {
    for (const account of accounts) {
      // 固定默认账号：缺失则创建；已存在则恢复为规定的角色与密码，
      // 使新电脑、新数据库以及旧版本升级后的数据库都能直接使用同一组账号。
      await connection.execute(
        `INSERT INTO users (username, password_hash, role)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           password_hash = VALUES(password_hash),
           role = VALUES(role)`,
        [account.username, account.passwordHash, account.role]
      );

      // 改密或调整角色后撤销旧会话，避免继续沿用之前的登录状态。
      await connection.execute(
        `DELETE s
           FROM auth_sessions s
           JOIN users u ON u.id = s.user_id
          WHERE u.username = ?`,
        [account.username]
      );
      console.log(
        `已写入默认${account.role === "admin" ? "管理员" : "普通用户"}账号 ${account.username}（角色 ${account.role}）。`
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}

async function main() {
  const config = parseDatabaseUrl(process.env.DATABASE_URL);
  const { database, ...serverConfig } = config;
  // 建库前数据库可能还不存在，因此服务器级连接不能带 database 字段。
  const server = await mysql.createConnection(serverConfig);

  try {
    try {
      await server.query(
        `CREATE DATABASE IF NOT EXISTS ${quoteIdentifier(config.database)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } catch (error) {
      // 受限账号可能只有数据库内权限而没有建库权限；此时继续尝试初始化已建好的库。
      if (
        error.code !== "ER_DBACCESS_DENIED_ERROR" &&
        error.code !== "ER_SPECIFIC_ACCESS_DENIED_ERROR"
      ) {
        throw error;
      }

      console.warn(
        `当前账号没有创建数据库的权限，将尝试使用已创建的数据库 ${config.database}。`
      );
    }
  } finally {
    await server.end();
  }

  const connection = await mysql.createConnection({
    ...config,
    charset: "utf8mb4",
    multipleStatements: true,
  });

  try {
    const sqlDirectory = path.join(__dirname, "..", "sql");
    const files = fs
      .readdirSync(sqlDirectory)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const sql = fs.readFileSync(path.join(sqlDirectory, file), "utf8");
      console.log(`执行 ${file} ...`);
      await connection.query(sql);
    }

    try {
      await connection.query(
        "ALTER TABLE interview_messages ADD COLUMN answer_outline LONGTEXT NULL AFTER content"
      );
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") {
        throw error;
      }
    }

    try {
      await connection.query(
        "ALTER TABLE interview_sessions ADD COLUMN history_comparison LONGTEXT NULL AFTER feedback"
      );
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") {
        throw error;
      }
    }

    try {
      await connection.query(
        "ALTER TABLE interview_sessions ADD COLUMN report_analysis LONGTEXT NULL AFTER feedback"
      );
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") {
        throw error;
      }
    }

    const favoriteColumns = [
      ["answer", "LONGTEXT NULL"],
      ["scoring", "LONGTEXT NULL"],
      ["answer_source", "VARCHAR(20) NULL"],
      ["answer_bank_label", "VARCHAR(100) NULL"],
      ["answer_category", "VARCHAR(100) NULL"],
      ["answer_difficulty", "VARCHAR(50) NULL"],
    ];

    for (const [column, definition] of favoriteColumns) {
      try {
        await connection.query(
          `ALTER TABLE favorites ADD COLUMN ${quoteIdentifier(column)} ${definition}`
        );
      } catch (error) {
        if (error.code !== "ER_DUP_FIELDNAME") {
          throw error;
        }
      }
    }

    // 旧库升级：为新功能补齐字段；新库已包含这些字段，重复添加会被安全忽略。
    await addColumnIfMissing(
      connection,
      "users",
      "role",
      "ENUM('user', 'admin') NOT NULL DEFAULT 'user' AFTER password_hash"
    );
    await addColumnIfMissing(
      connection,
      "question_bank",
      "is_custom",
      "TINYINT(1) NOT NULL DEFAULT 0 AFTER is_extra"
    );

    await migrateLeaderboard(connection);
    await ensureDefaultAccounts(connection);

    console.log(`数据库 ${config.database} 初始化完成。`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("数据库初始化失败：", error.message);
  process.exitCode = 1;
});
