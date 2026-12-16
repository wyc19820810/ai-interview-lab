import { requestJson } from "./api-client";

export async function getFavorites() {
  const data = await requestJson("/api/favorites", {
    cache: "no-store",
    errorMessage: "读取收藏题失败，请稍后再试。",
    timeoutMs: 30_000,
  });

  return Array.isArray(data?.favorites) ? data.favorites : [];
}

export async function addFavorite(payload) {
  const data = await requestJson("/api/favorites", {
    method: "POST",
    body: payload,
    errorMessage: "收藏题目失败，请稍后再试。",
    timeoutMs: 30_000,
  });

  return data?.favorite || null;
}

export async function deleteFavorite(id) {
  await requestJson(`/api/favorites/${encodeURIComponent(id)}`, {
    method: "DELETE",
    errorMessage: "取消收藏失败，请稍后再试。",
    timeoutMs: 30_000,
  });
}
