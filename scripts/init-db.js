const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");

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

function quoteIdentifier(name) {
  return `\`${name.replace(/`/g, "``")}\``;
}

async function main() {
  const config = parseDatabaseUrl();
  const server = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
  });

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
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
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

    console.log(`数据库 ${config.database} 初始化完成。`);
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("数据库初始化失败：", error.message);
  process.exitCode = 1;
});
