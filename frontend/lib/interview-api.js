import { requestJson } from "./api-client";

export async function requestInterviewer(
  position,
  messages,
  config,
  resumeText = ""
) {
  const data = await requestJson("/api/chat", {
    method: "POST",
    body: {
      position,
      difficulty: config.difficulty,
      stressMode: config.stressMode,
      brainTeaser: config.brainTeaser,
      englishMode: Boolean(config.englishMode),
      messages,
      resumeText,
    },
    errorMessage: "请求失败，请稍后再试。",
  });

  if (typeof data?.reply !== "string" || !data.reply.trim()) {
    throw new Error("服务端未返回有效的面试官回复，请重试。");
  }

  return { role: "assistant", content: data.reply };
}

export async function requestReport(
  position,
  messages,
  resumeText = "",
  options = {}
) {
  const { endedAt, excludeInterviewId } = options || {};

  return requestJson("/api/report", {
    method: "POST",
    body: {
      position,
      messages,
      resumeText,
      ...(endedAt ? { endedAt } : {}),
      ...(excludeInterviewId ? { excludeInterviewId } : {}),
    },
    errorMessage: "生成面试报告失败，请稍后再试。",
  });
}

export async function requestPlan(
  position,
  messages,
  resumeText = "",
  report = null,
  options = {}
) {
  const { endedAt, excludeInterviewId } = options || {};

  return requestJson("/api/plan", {
    method: "POST",
    body: {
      position,
      messages,
      resumeText,
      ...(report ? { report } : {}),
      ...(endedAt ? { endedAt } : {}),
      ...(excludeInterviewId ? { excludeInterviewId } : {}),
    },
    errorMessage: "生成提升方案失败，请稍后再试。",
  });
}
