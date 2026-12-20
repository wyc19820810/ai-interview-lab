import { DIFFICULTY_OPTIONS, normalizeBrainTeaserEvery } from "./interview-config";

export const PHONE_MAX_LENGTH = 30;
export const EMAIL_MAX_LENGTH = 254;
export const BIO_MAX_LENGTH = 160;

export const DEFAULT_ACCOUNT_SETTINGS = Object.freeze({
  difficulty: "中",
  stressMode: false,
  brainTeaser: false,
  brainTeaserEvery: 3,
  englishMode: false,
});

export function normalizePhone(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function validatePhone(value) {
  const phone = normalizePhone(value);

  if (!phone) {
    return "";
  }

  if (Array.from(phone).length > PHONE_MAX_LENGTH) {
    return `联系电话不能超过 ${PHONE_MAX_LENGTH} 个字符。`;
  }

  if (!/^[+0-9() -]+$/.test(phone)) {
    return "联系电话只能包含数字、空格、加号、括号或连字符。";
  }

  return "";
}

export function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function validateEmail(value) {
  const email = normalizeEmail(value);

  if (!email) {
    return "";
  }

  if (email.length > EMAIL_MAX_LENGTH) {
    return `邮箱地址不能超过 ${EMAIL_MAX_LENGTH} 个字符。`;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "请输入有效的邮箱地址。";
  }

  return "";
}

export function normalizeBio(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function validateBio(value) {
  return Array.from(normalizeBio(value)).length > BIO_MAX_LENGTH
    ? `个人简介不能超过 ${BIO_MAX_LENGTH} 个字符。`
    : "";
}

/**
 * 将数据库或接口返回的偏好收敛为前端可安全使用的固定结构。
 * 只接受已知字段；缺失或不合法的值回退到默认值。
 */
export function normalizeAccountSettings(value) {
  const source = value && typeof value === "object" ? value : {};
  const difficulties = DIFFICULTY_OPTIONS.map((option) => option.value);

  return {
    difficulty: difficulties.includes(source.difficulty)
      ? source.difficulty
      : DEFAULT_ACCOUNT_SETTINGS.difficulty,
    stressMode: source.stressMode === true,
    brainTeaser: source.brainTeaser === true,
    brainTeaserEvery: source.brainTeaserEvery === undefined
      ? DEFAULT_ACCOUNT_SETTINGS.brainTeaserEvery
      : normalizeBrainTeaserEvery(source.brainTeaserEvery),
    englishMode: source.englishMode === true,
  };
}
