"use client";

import { useState } from "react";

export default function LoginStep({ onLogin }) {
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();

    if (!nickname.trim()) {
      setError("请输入昵称");
      return;
    }
    if (!password.trim()) {
      setError("请输入密码");
      return;
    }

    setError("");
    onLogin(nickname.trim());
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20";

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5"
      >
        <h1 className="text-center text-2xl font-bold text-gray-900">
          AI 模拟面试与能力提升平台
        </h1>
        <p className="mt-2 text-center text-sm text-gray-500">登录后开始你的模拟面试</p>

        <div className="mt-8 space-y-5">
          <div>
            <label htmlFor="nickname" className="mb-1.5 block text-sm font-medium text-gray-700">
              昵称
            </label>
            <input
              id="nickname"
              type="text"
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              placeholder="请输入昵称"
              className={inputClass}
              autoComplete="off"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-gray-700">
              密码
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="请输入密码"
              className={inputClass}
              autoComplete="new-password"
            />
          </div>

          {error && <p className="text-sm font-medium text-red-600">{error}</p>}

          <button
            type="submit"
            className="w-full rounded-lg bg-black px-4 py-2.5 font-medium text-white transition hover:bg-gray-800"
          >
            登录并开始
          </button>
        </div>
      </form>
    </div>
  );
}
