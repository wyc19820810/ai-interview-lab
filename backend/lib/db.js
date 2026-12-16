import mysql from "mysql2/promise";
import parseDatabaseUrl from "./database-url.cjs";

const globalForMySQL = globalThis;

export function getPool() {
  if (!globalForMySQL.__aiInterviewPool) {
    const config = parseDatabaseUrl(process.env.DATABASE_URL);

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
