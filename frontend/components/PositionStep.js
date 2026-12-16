"use client";

import { POSITIONS } from "../../shared/interview-config";

export default function PositionStep({
  onSelect,
  onBack,
  nickname,
  onLogout,
  loggingOut,
  logoutError,
}) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        {nickname && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-xl bg-gray-50 px-4 py-3 text-sm">
            <span className="min-w-0 truncate text-gray-600">
              已登录：
              <span className="font-medium text-gray-900">{nickname}</span>
            </span>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                disabled={loggingOut}
                className="shrink-0 font-medium text-gray-500 transition hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loggingOut ? "退出中…" : "退出登录"}
              </button>
            )}
          </div>
        )}
        {logoutError && (
          <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            {logoutError}
          </p>
        )}

        <h1 className="text-center text-2xl font-bold text-gray-900">请选择面试岗位</h1>
        <p className="mt-2 text-center text-sm text-gray-500">选择后可在下一步配置面试难度与模式</p>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {POSITIONS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => onSelect(item.value)}
              className="group rounded-xl border border-gray-200 p-6 text-left transition hover:border-black hover:shadow-md"
            >
              <h2 className="text-lg font-semibold text-gray-900 transition group-hover:text-black">
                {item.value}
              </h2>
              <p className="mt-2 text-sm text-gray-500">{item.desc}</p>
            </button>
          ))}
        </div>

        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={onBack}
            className="text-sm text-gray-500 transition hover:text-black"
          >
            ← 返回上一步
          </button>
        </div>
      </div>
    </div>
  );
}
