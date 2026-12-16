"use client";

import { useEffect, useMemo, useState } from "react";
import { LEADERBOARD_STORAGE_KEY } from "../../lib/storage-keys";

function loadRecords() {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (error) {
    return iso;
  }
}

const MEDAL = ["🥇", "🥈", "🥉"];

export default function LeaderboardStep({ onBack }) {
  const [records, setRecords] = useState([]);

  useEffect(() => {
    setRecords(loadRecords());
  }, []);

  const sorted = useMemo(
    () =>
      [...records].sort((a, b) => (b.totalScore || 0) - (a.totalScore || 0)),
    [records]
  );

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-3xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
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
        <p className="mt-1 text-xs text-gray-500">
          按综合得分从高到低排序，数据保存在你的浏览器本地。
        </p>

        {sorted.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-16 text-center">
            <p className="text-sm text-gray-400">暂无数据，快去面试吧</p>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-xl border border-gray-200">
            <table className="w-full text-left text-sm">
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
                {sorted.map((record, index) => (
                  <tr key={index} className={index % 2 === 1 ? "bg-gray-50/60" : ""}>
                    <td className="px-4 py-3">
                      {index < 3 ? (
                        <span className="text-lg" aria-label={`第 ${index + 1} 名`}>
                          {MEDAL[index]}
                        </span>
                      ) : (
                        <span className="text-gray-500">{index + 1}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {record.nickname || "候选人"}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{record.position || "-"}</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-block min-w-[3rem] rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                          (record.totalScore || 0) >= 80
                            ? "bg-green-100 text-green-700"
                            : (record.totalScore || 0) >= 60
                              ? "bg-amber-100 text-amber-700"
                              : "bg-red-100 text-red-700"
                        }`}
                      >
                        {record.totalScore ?? "-"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {record.date ? formatDate(record.date) : "-"}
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
