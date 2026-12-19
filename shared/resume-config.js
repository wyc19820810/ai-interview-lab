export const MAX_RESUME_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_RESUME_TEXT_LENGTH = 12000;
export const MAX_RESUME_SOURCE_LENGTH = 6000;
export const AI_GENERATED_RESUME_NAME = "AI 智能生成简历";

export const RESUME_FILE_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".bmp",
];

export const RESUME_ACCEPT = [
  ...RESUME_FILE_EXTENSIONS,
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/bmp",
].join(",");

export function normalizeResumeContext(value) {
  if (value === undefined || value === null) {
    return { ok: true, text: "", error: "" };
  }

  if (typeof value !== "string") {
    return { ok: false, text: "", error: "简历内容格式不正确。" };
  }

  const text = value.replace(/\r\n?/g, "\n").trim();

  if (text.length > MAX_RESUME_TEXT_LENGTH) {
    return {
      ok: false,
      text: "",
      error: `简历内容不能超过 ${MAX_RESUME_TEXT_LENGTH} 个字符。`,
    };
  }

  return { ok: true, text, error: "" };
}

export function normalizeResumeSource(value) {
  if (typeof value !== "string") {
    return { ok: false, text: "", error: "自我描述内容格式不正确。" };
  }

  const text = value.replace(/\r\n?/g, "\n").trim();

  if (text.length > MAX_RESUME_SOURCE_LENGTH) {
    return {
      ok: false,
      text: "",
      error: `自我描述不能超过 ${MAX_RESUME_SOURCE_LENGTH} 个字符。`,
    };
  }

  return { ok: true, text, error: "" };
}
