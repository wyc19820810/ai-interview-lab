function parseDatabaseUrl(connectionString) {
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

  const host = url.hostname.replace(/^\[|\]$/g, "");
  const allowPublicKeyRetrieval = resolveAllowPublicKeyRetrieval(host);

  return {
    host,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password || ""),
    database,
    allowPublicKeyRetrieval,
  };
}

function resolveAllowPublicKeyRetrieval(host) {
  const configured = process.env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL;

  if (configured !== undefined) {
    const normalized = configured.trim().toLowerCase();

    if (["1", "true", "yes"].includes(normalized)) {
      return true;
    }

    if (["0", "false", "no"].includes(normalized)) {
      return false;
    }

    throw new Error(
      "MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL 只能是 true 或 false。"
    );
  }

  // mysql2 3.27 默认禁止在非 TLS 连接上向服务器索取 RSA 公钥。
  // 本机开发库默认允许；远程库必须通过环境变量显式开启，避免在不可信网络上泄露凭据。
  return ["127.0.0.1", "localhost", "::1"].includes(host.toLowerCase());
}

module.exports = parseDatabaseUrl;
