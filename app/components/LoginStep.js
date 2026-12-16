"use client";

import { useState } from "react";

export default function LoginStep({ onLogin, onBack }) {
  const [mode, setMode] = useState("login"); // login | register
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function switchMode(next) {
    if (submitting) {
      return;
    }

    setMode(next);
    setError("");
    setHint("");
    setConfirmPassword("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    const trimmedNickname = nickname.trim();

    if (
      Array.from(trimmedNickname).length < 2 ||
      Array.from(trimmedNickname).length > 20
    ) {
      setError("昵称长度需为 2–20 个字符。");
      return;
    }
    if (!password) {
      setError("请输入密码");
      return;
    }
    if (Array.from(password).length < 6) {
      setError("密码至少需要 6 个字符。");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError("密码过长，请控制在 72 个字节以内。");
      return;
    }
    if (mode === "register" && confirmPassword !== password) {
      setError("两次输入的密码不一致");
      return;
    }

    setError("");
    setHint("");
    setSubmitting(true);

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: trimmedNickname,
          password,
          remember,
        }),
        cache: "no-store",
      });

      let data = null;

      try {
        data = await response.json();
      } catch (parseError) {
        // 服务端返回了非 JSON 响应，下面按通用错误处理
      }

      if (!response.ok) {
        setError(data?.error || "操作失败，请稍后再试。");
        return;
      }

      if (!data?.user?.nickname) {
        setError("服务端返回的登录信息不完整，请重试。");
        return;
      }

      onLogin(data.user);
    } catch (requestError) {
      setError("网络错误，请确认服务已启动后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  function showHint(text) {
    setError("");
    setHint(text);
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20";

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5"
      >
        <h1 className="text-center text-2xl font-bold text-gray-900">
          AI 模拟面试与能力提升平台
        </h1>
        <p className="mt-2 text-center text-sm text-gray-500">登录后开始你的模拟面试</p>

        <div className="mt-7 flex rounded-full bg-gray-100 p-1" role="tablist" aria-label="登录或注册">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => switchMode("login")}
            disabled={submitting}
            className={`flex-1 rounded-full py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
              mode === "login" ? "bg-black text-white" : "text-gray-500 hover:text-black"
            }`}
          >
            登录
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => switchMode("register")}
            disabled={submitting}
            className={`flex-1 rounded-full py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
              mode === "register" ? "bg-black text-white" : "text-gray-500 hover:text-black"
            }`}
          >
            注册
          </button>
        </div>

        <div className="mt-7 space-y-5">
          <div>
            <label htmlFor="nickname" className="mb-1.5 block text-sm font-medium text-gray-700">
              昵称（登录账号）
            </label>
            <input
              id="nickname"
              type="text"
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              placeholder="请输入昵称"
              className={inputClass}
              autoComplete="username"
            />
            <p className="mt-1.5 text-xs text-gray-400">
              2–20 个字符，将作为登录账号，注册后不可修改。
            </p>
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
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </div>

          {mode === "register" && (
            <div>
              <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-medium text-gray-700">
                确认密码
              </label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="请再次输入密码"
                className={inputClass}
                autoComplete="new-password"
              />
            </div>
          )}

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              记住我
            </label>
            <button
              type="button"
              onClick={() => showHint("演示版本暂未接入密码找回功能。")}
              className="text-sm text-gray-500 transition hover:text-black"
            >
              忘记密码？
            </button>
          </div>

          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
          {hint && <p className="text-sm font-medium text-amber-600">{hint}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-black px-4 py-2.5 font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? mode === "login"
                ? "登录中…"
                : "注册中…"
              : mode === "login"
                ? "登录并开始"
                : "注册并开始"}
          </button>
        </div>

        <div className="mt-7">
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-gray-200" />
            <span className="text-xs text-gray-400">其他登录方式</span>
            <span className="h-px flex-1 bg-gray-200" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => showHint("微信登录为演示按钮，暂未接入。")}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black"
            >
              微信登录
            </button>
            <button
              type="button"
              onClick={() => showHint("QQ 登录为演示按钮，暂未接入。")}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black"
            >
              QQ 登录
            </button>
          </div>
        </div>

        {onBack && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={onBack}
              className="text-sm text-gray-500 transition hover:text-black"
            >
              ← 返回首页
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
