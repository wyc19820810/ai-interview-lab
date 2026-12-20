"use client";

import HomeSpotlight from "./HomeSpotlight";
import UserCenterMenu from "./UserCenterMenu";

export default function WelcomeStep({
  onStart,
  onStartInterview,
  loggedIn = false,
  admin = false,
  nickname = "",
  onSwitchAccount,
  onLogout,
  loggingOut = false,
  logoutError = "",
  onProfileUpdated,
}) {
  return (
    <div
      data-welcome-screen
      className="home-welcome relative isolate flex min-h-screen w-full items-center justify-center px-6 py-12"
    >
      {loggedIn && nickname ? (
        <div className="absolute right-4 top-4 z-[10002] flex max-w-[calc(100vw-2rem)] items-center gap-1 whitespace-nowrap text-sm text-gray-500 sm:right-6 sm:top-6">
          <span className="hidden shrink-0 text-gray-400 sm:inline">
            登录账号：
          </span>
          <UserCenterMenu
            nickname={nickname}
            admin={admin}
            onLogout={onLogout}
            loggingOut={loggingOut}
            logoutError={logoutError}
            onSwitchAccount={onSwitchAccount}
            onProfileUpdated={onProfileUpdated}
          />
        </div>
      ) : null}
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <p className="text-xs font-medium tracking-[0.25em] text-gray-400">
          AI MOCK INTERVIEW
        </p>
        <h1
          className="mt-5 whitespace-nowrap font-bold leading-tight text-gray-900"
          style={{ fontSize: "clamp(2.25rem, 8.5vw, 3.75rem)" }}
        >
          挖掘你的更多可能
        </h1>
        <p className="mt-5 font-serif text-xl italic text-gray-500">
          Explore your more possibilities.
        </p>
        {/* 悬停时保持纯黑：鼠标在按钮上时反色圆会把纯黑翻成纯白。 */}
        <button
          type="button"
          onClick={() => onStart()}
          className="mt-10 rounded-full bg-black px-12 py-3.5 text-base font-medium text-white transition"
        >
          {loggedIn ? (admin ? "进入管理" : "进入面试") : "登录"}
        </button>
        {loggedIn && admin && onStartInterview ? (
          <>
            <p className="mt-4 max-w-md text-sm leading-6 text-gray-500">
              也可以直接开始模拟面试，使用面试记录、收藏题、报告与提升方案等全部功能。
            </p>
            <button
              type="button"
              onClick={() => onStartInterview()}
              className="mt-3 rounded-full border border-gray-300 bg-white px-8 py-2.5 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black"
            >
              开始模拟面试
            </button>
          </>
        ) : null}
        {loggedIn && onSwitchAccount ? (
          <button
            type="button"
            onClick={() => onSwitchAccount()}
            className="mt-4 cursor-pointer border-0 bg-transparent p-0 text-sm font-medium text-gray-500 underline underline-offset-4 transition hover:text-gray-900"
          >
            切换账号
          </button>
        ) : null}
      </div>
      <HomeSpotlight />
    </div>
  );
}
