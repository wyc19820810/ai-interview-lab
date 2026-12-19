import { requestJson } from "./api-client";

const ADMIN_REQUEST = {
  cache: "no-store",
  timeoutMs: 30_000,
};

export async function fetchAdminQuestions(position, type) {
  return requestJson(
    `/api/admin/question-bank?position=${encodeURIComponent(
      position
    )}&type=${encodeURIComponent(type)}`,
    {
      ...ADMIN_REQUEST,
      errorMessage: "读取题库失败，请稍后再试。",
    }
  );
}

export async function createAdminQuestion(payload) {
  return requestJson("/api/admin/question-bank", {
    ...ADMIN_REQUEST,
    method: "POST",
    body: payload,
    errorMessage: "新增题目失败，请稍后再试。",
  });
}

export async function updateAdminQuestion(id, payload) {
  return requestJson(`/api/admin/question-bank/${id}`, {
    ...ADMIN_REQUEST,
    method: "PATCH",
    body: payload,
    errorMessage: "修改题目失败，请稍后再试。",
  });
}

export async function deleteAdminQuestion(id) {
  return requestJson(`/api/admin/question-bank/${id}`, {
    ...ADMIN_REQUEST,
    method: "DELETE",
    errorMessage: "删除题目失败，请稍后再试。",
  });
}

export async function fetchAdminLeaderboard() {
  const data = await requestJson("/api/admin/leaderboard", {
    ...ADMIN_REQUEST,
    errorMessage: "读取排行榜失败，请稍后再试。",
  });
  return Array.isArray(data?.entries) ? data.entries : [];
}

export async function createAdminLeaderboardEntry(payload) {
  return requestJson("/api/admin/leaderboard", {
    ...ADMIN_REQUEST,
    method: "POST",
    body: payload,
    errorMessage: "新增榜单成绩失败，请稍后再试。",
  });
}

export async function updateAdminLeaderboardEntry(id, payload) {
  return requestJson(`/api/admin/leaderboard/${id}`, {
    ...ADMIN_REQUEST,
    method: "PATCH",
    body: payload,
    errorMessage: "修改榜单成绩失败，请稍后再试。",
  });
}

export async function deleteAdminLeaderboardEntry(id) {
  return requestJson(`/api/admin/leaderboard/${id}`, {
    ...ADMIN_REQUEST,
    method: "DELETE",
    errorMessage: "删除榜单成绩失败，请稍后再试。",
  });
}

export async function fetchAdminUsers() {
  const data = await requestJson("/api/admin/users", {
    ...ADMIN_REQUEST,
    errorMessage: "读取用户列表失败，请稍后再试。",
  });
  return Array.isArray(data?.users) ? data.users : [];
}
