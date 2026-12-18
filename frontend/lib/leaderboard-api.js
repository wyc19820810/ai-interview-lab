import { requestJson } from "./api-client";

export async function fetchLeaderboard() {
  const data = await requestJson("/api/leaderboard", {
    cache: "no-store",
    timeoutMs: 20_000,
    errorMessage: "读取排行榜失败，请稍后再试。",
  });

  return {
    entries: Array.isArray(data?.entries) ? data.entries : [],
    currentUserBest: data?.currentUserBest || null,
  };
}
