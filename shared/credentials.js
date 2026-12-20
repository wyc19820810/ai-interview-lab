export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 20;
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_BYTES = 72;

const textEncoder = new TextEncoder();

export function normalizeUsername(value) {
  return typeof value === "string" ? value.normalize("NFC").trim() : "";
}

export function validateUsername(username) {
  const name = normalizeUsername(username);
  const nameLength = Array.from(name).length;

  if (nameLength < USERNAME_MIN_LENGTH || nameLength > USERNAME_MAX_LENGTH) {
    return "昵称长度需为 2–20 个字符。";
  }

  return "";
}

export function validatePassword(password) {
  if (typeof password !== "string" || password.length === 0) {
    return "请输入密码。";
  }

  if (Array.from(password).length < PASSWORD_MIN_LENGTH) {
    return "密码至少需要 6 个字符。";
  }

  if (textEncoder.encode(password).length > PASSWORD_MAX_BYTES) {
    return "密码过长，请控制在 72 个字节以内。";
  }

  return "";
}

export function validateCredentials({ username, password }) {
  const usernameError = validateUsername(username);
  return usernameError || validatePassword(password);
}
