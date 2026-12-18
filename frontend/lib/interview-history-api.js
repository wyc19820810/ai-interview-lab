import { requestJson } from "./api-client";

export async function getInterviews() {
  const data = await requestJson("/api/interviews", {
    cache: "no-store",
    errorMessage: "读取面试记录失败，请稍后再试。",
    timeoutMs: 30_000,
  });

  return Array.isArray(data?.interviews) ? data.interviews : [];
}

export async function getInterviewDetail(
  id,
  { withOutlines = false } = {}
) {
  const query = withOutlines ? "?withOutlines=1" : "";
  const data = await requestJson(
    `/api/interviews/${encodeURIComponent(id)}${query}`,
    {
      cache: "no-store",
      errorMessage: "读取面试记录详情失败，请稍后再试。",
      timeoutMs: withOutlines ? 120_000 : 30_000,
    }
  );

  return data?.interview || null;
}

export async function saveInterview(payload) {
  const data = await requestJson("/api/interviews", {
    method: "POST",
    body: payload,
    errorMessage: "保存面试记录失败，请稍后再试。",
    timeoutMs: 60_000,
  });

  return data?.interview || null;
}

export async function updateInterviewPlan(id, plan) {
  const data = await requestJson(
    `/api/interviews/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: { plan },
      errorMessage: "保存提升方案失败，请稍后再试。",
      timeoutMs: 30_000,
    }
  );

  return data?.plan ?? plan;
}
