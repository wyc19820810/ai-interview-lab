"use client";

import { useEffect, useState } from "react";
import { fetchLeaderboard } from "../lib/leaderboard-api";

function formatDate(value) {
  try {
    return new Date(value).toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (error) {
    return value || "-";
  }
}

const MEDAL = ["🥇", "🥈", "🥉"];

export default function LeaderboardStep({ onBack }) {
  const [entries, setEntries] = useState([]);
  const [currentUserBest, setCurrentUserBest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadLeaderboard() {
      setLoading(true);
      setError("");
      try {
        const data = await fetchLeaderboard();
        if (cancelled) {
          return;
        }
        setEntries(Array.isArray(data?.entries) ? data.entries : []);
        setCurrentUserBest(data?.currentUserBest || null);
      } catch (requestError) {
        if (!cancelled) {
          setError(requestError?.message || "读取排行榜失败，请稍后再试。");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadLeaderboard();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🏆</span>
            <h1 className="text-2xl font-bold text-gray-900">面试排行榜</h1>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="text-sm text-gray-500 transition hover:text-black"
          >
            ← 返回
          </button>
        </div>
        <p className="mt-1 text-xs leading-5 text-gray-500">
          汇总所有已登录用户保存在云端的真实面试成绩，按综合得分从高到低排序；同分时更早完成面试的记录排在前面。每位用户最多显示其最佳成绩一次。
        </p>

        {currentUserBest ? (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <strong>我的最佳成绩：{currentUserBest.totalScore} 分</strong>
            <span>{currentUserBest.position || "未记录岗位"}</span>
            <span className="text-xs text-amber-700">
              {currentUserBest.date ? formatDate(currentUserBest.date) : ""}
            </span>
          </div>
        ) : null}

        {loading ? (
          <div className="mt-8 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-16 text-center text-sm text-gray-500">
            正在读取云端排行榜…
          </div>
        ) : error ? (
          <div className="mt-8 rounded-xl border border-dashed border-red-200 bg-red-50/50 px-4 py-12 text-center">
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
        ) : entries.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-16 text-center">
            <p className="text-sm text-gray-400">暂无数据，快去完成一场面试吧</p>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full min-w-[42rem] text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-medium">排名</th>
                  <th className="px-4 py-3 font-medium">昵称</th>
                  <th className="px-4 py-3 font-medium">面试岗位</th>
                  <th className="px-4 py-3 text-right font-medium">综合得分</th>
                  <th className="px-4 py-3 font-medium">日期</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {entries.map((entry, index) => (
                  <tr
                    key={`${entry.rank}-${entry.nickname}-${entry.date}-${index}`}
                    className={
                      entry.isCurrentUser
                        ? "bg-amber-50/80"
                        : index % 2 === 1
                          ? "bg-gray-50/60"
                          : ""
                    }
                  >
                    <td className="px-4 py-3">
                      {index < 3 ? (
                        <span className="text-lg" aria-label={`第 ${entry.rank} 名`}>
                          {MEDAL[index]}
                        </span>
                      ) : (
                        <span className="text-gray-500">{entry.rank}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {entry.nickname || "候选人"}
                      {entry.isCurrentUser ? (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          我
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {entry.position || "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-block min-w-[3rem] rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                          (entry.totalScore || 0) >= 80
                            ? "bg-green-100 text-green-700"
                            : (entry.totalScore || 0) >= 60
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                        }`}
                      >
                        {entry.totalScore ?? "-"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                      {entry.date ? formatDate(entry.date) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
