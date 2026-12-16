import mysql from "mysql2/promise";

const globalForMySQL = globalThis;

function parseDatabaseUrl() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "服务端未配置 DATABASE_URL，请在 .env.local 中填写 MySQL 连接地址。"
    );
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

export function getPool() {
  if (!globalForMySQL.__aiInterviewPool) {
    const config = parseDatabaseUrl();

    globalForMySQL.__aiInterviewPool = mysql.createPool({
      ...config,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: "utf8mb4",
    });
  }

  return globalForMySQL.__aiInterviewPool;
}
