import { requestJson } from "./api-client";

export async function getResume() {
  const data = await requestJson("/api/resume", {
    cache: "no-store",
    errorMessage: "读取简历失败，请稍后再试。",
    timeoutMs: 30_000,
  });

  return data?.resume || null;
}

export async function uploadResume(file) {
  const formData = new FormData();
  formData.append("file", file);

  const data = await requestJson("/api/resume", {
    method: "POST",
    body: formData,
    errorMessage: "上传简历失败，请稍后再试。",
    timeoutMs: 180_000,
  });

  return data?.resume || null;
}

export async function saveResumeText(text, source) {
  const data = await requestJson("/api/resume", {
    method: "PUT",
    body: { text, ...(source === "ai" ? { source: "ai" } : {}) },
    errorMessage: "保存简历失败，请稍后再试。",
    timeoutMs: 30_000,
  });

  return data?.resume || null;
}

export async function generateResumeText(source) {
  const data = await requestJson("/api/resume/generate", {
    method: "POST",
    body: { source },
    errorMessage: "AI 生成简历失败，请稍后再试。",
    timeoutMs: 90_000,
  });

  if (typeof data?.text !== "string" || !data.text.trim()) {
    throw new Error("AI 未生成有效的简历内容，请补充描述后重试。");
  }

  return data.text;
}

export async function deleteResume() {
  return requestJson("/api/resume", {
    method: "DELETE",
    errorMessage: "删除简历失败，请稍后再试。",
    timeoutMs: 30_000,
  });
}
