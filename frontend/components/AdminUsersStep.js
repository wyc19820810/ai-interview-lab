"use client";

import { useEffect, useState } from "react";
import { fetchAdminUsers } from "../lib/admin-api";

const MEDAL = ["🥇", "🥈", "🥉"];

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-xl bg-gray-50 px-4 py-3 ring-1 ring-gray-100">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-gray-900">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-gray-400">{hint}</p> : null}
    </div>
  );
}

export default function AdminUsersStep() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchAdminUsers()
      .then((nextUsers) => {
        if (active) setUsers(nextUsers);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || "读取用户列表失败，请稍后再试。");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const adminCount = users.filter((user) => user.role === "admin").length;
  const ordinaryCount = users.length - adminCount;
  const rankedCount = users.filter((user) => user.leaderboard).length;
  const totalInterviews = users.reduce(
    (sum, user) => sum + (Number(user.interviewCount) || 0),
    0
  );
  const normalizedKeyword = keyword.trim().toLowerCase();
  const visibleUsers = users.filter((user) => {
    if (roleFilter !== "all" && user.role !== roleFilter) return false;
    if (!normalizedKeyword) return true;
    return (
      user.username.toLowerCase().includes(normalizedKeyword) ||
      String(user.id).includes(normalizedKeyword)
    );
  });
  const hasFilters = Boolean(normalizedKeyword) || roleFilter !== "all";

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-6xl rounded-2xl bg-white p-6 shadow-xl ring-1 ring-black/5 sm:p-8">
        <p className="text-sm text-gray-500">管理中心 · 账号总览</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">用户管理</h1>
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            disabled={loading}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "正在刷新…" : "刷新数据"}
          </button>
        </div>
        <p className="mt-3 max-w-4xl text-sm leading-6 text-gray-600">
          查看平台目前已注册的用户、账号身份、注册时间，以及每位用户的使用与成绩概况。此处仅展示账号公开信息与使用统计，不会显示密码等敏感数据。
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="注册用户总数" value={`${users.length} 人`} />
          <StatCard
            label="普通用户 / 管理员"
            value={`${ordinaryCount} / ${adminCount}`}
            hint="管理员也可使用面试与学习功能"
          />
          <StatCard
            label="上榜用户"
            value={`${rankedCount} 人`}
            hint="当前在排行榜展示成绩"
          />
          <StatCard
            label="累计完成面试"
            value={`${totalInterviews} 场`}
            hint="基于云端面试记录统计"
          />
        </div>

        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="min-w-0 flex-1">
            <label htmlFor="admin-user-search" className="sr-only">
              搜索用户
            </label>
            <input
              id="admin-user-search"
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="按用户名或用户编号搜索"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20"
            />
          </div>
          <div
            className="flex flex-wrap items-center gap-1 rounded-full bg-gray-200/70 p-1"
            role="tablist"
            aria-label="按账号身份筛选"
          >
            {[
              { value: "all", label: "全部" },
              { value: "user", label: "普通用户" },
              { value: "admin", label: "管理员" },
            ].map((option) => {
              const active = roleFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRoleFilter(option.value)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-black text-white"
                      : "text-gray-600 hover:text-black"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="mt-6 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-16 text-center text-sm text-gray-500">
            正在读取用户列表…
          </div>
        ) : error ? (
          <div className="mt-6 rounded-xl border border-dashed border-red-200 bg-red-50/50 px-4 py-12 text-center">
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-4 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800"
            >
              重新加载
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-12 text-center text-sm text-gray-500">
            暂无注册用户。
          </div>
        ) : visibleUsers.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-12 text-center">
            <p className="text-sm text-gray-500">没有符合当前搜索或筛选条件的用户。</p>
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setKeyword("");
                  setRoleFilter("all");
                }}
                className="mt-3 text-sm font-medium text-gray-700 underline underline-offset-4 hover:text-black"
              >
                清除筛选条件
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <p className="mt-4 text-xs text-gray-500">
              {hasFilters
                ? `筛选结果：显示 ${visibleUsers.length} / ${users.length} 位用户`
                : `共 ${users.length} 位用户，按管理员优先、注册时间从早到晚排列`}
            </p>
            <div className="mt-2 overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full min-w-[72rem] text-left text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">用户</th>
                    <th className="px-4 py-3 font-medium">身份</th>
                    <th className="px-4 py-3 font-medium">注册时间</th>
                    <th className="px-4 py-3 text-center font-medium">面试记录</th>
                    <th className="px-4 py-3 text-right font-medium">面试最佳分</th>
                    <th className="px-4 py-3 text-center font-medium">笔记</th>
                    <th className="px-4 py-3 text-center font-medium">收藏题</th>
                    <th className="px-4 py-3 text-center font-medium">简历</th>
                    <th className="px-4 py-3 font-medium">排行榜展示</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {visibleUsers.map((user, index) => {
                    const ranked = user.leaderboard;
                    return (
                      <tr
                        key={user.id}
                        className={index % 2 === 1 ? "bg-gray-50/60" : ""}
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-gray-900">{user.username}</p>
                          <p className="mt-0.5 text-xs text-gray-400">用户编号 #{user.id}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              user.role === "admin"
                                ? "bg-black text-white"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {user.role === "admin" ? "管理员" : "普通用户"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                          {formatDate(user.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-center text-gray-700">
                          {user.interviewCount} 场
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-gray-900">
                          {user.bestInterviewScore === null
                            ? "—"
                            : `${user.bestInterviewScore} 分`}
                        </td>
                        <td className="px-4 py-3 text-center text-gray-600">
                          {user.noteCount} 篇
                        </td>
                        <td className="px-4 py-3 text-center text-gray-600">
                          {user.favoriteCount} 题
                        </td>
                        <td className="px-4 py-3 text-center text-gray-600">
                          {user.resumeCount} 份
                        </td>
                        <td className="px-4 py-3">
                          {ranked ? (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="whitespace-nowrap font-medium text-amber-800">
                                {ranked.rank <= 3 ? MEDAL[ranked.rank - 1] : `#${ranked.rank}`}
                                {ranked.rank <= 3 ? ` 第 ${ranked.rank} 名` : " 名"}
                              </span>
                              <span className="font-semibold text-gray-900">
                                {ranked.totalScore} 分
                              </span>
                              <span
                                className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  ranked.source === "admin"
                                    ? "bg-purple-50 text-purple-700"
                                    : "bg-gray-100 text-gray-600"
                                }`}
                              >
                                {ranked.source === "admin" ? "管理员录入" : "面试成绩"}
                              </span>
                              {ranked.position ? (
                                <span className="w-full text-xs text-gray-500 sm:w-auto">
                                  {ranked.position}
                                </span>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-gray-400">未上榜</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="mt-3 text-xs leading-5 text-gray-400">
          统计说明：「面试记录」为该用户在面试记录页保存的场次；「面试最佳分」取这些场次中的最高综合得分；「排行榜展示」为候选人端排行榜当前展示的唯一成绩。管理员本人完成的面试同样计入记录与排名；管理员录入的成绩只计入排行榜展示，不会伪造面试记录。
        </p>
      </div>
    </div>
  );
}
