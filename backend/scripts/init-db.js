const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const parseDatabaseUrl = require("../lib/database-url.cjs");

function quoteIdentifier(name) {
  return `\`${name.replace(/`/g, "``")}\``;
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

    console.log(`数据库 ${config.database} 初始化完成。`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("数据库初始化失败：", error.message);
  process.exitCode = 1;
});
