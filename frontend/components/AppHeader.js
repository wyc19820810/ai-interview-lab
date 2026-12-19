"use client";

const NAV_ITEMS = [
  { key: "home", label: "首页", handler: "onGoHome" },
  { key: "new", label: "新面试", handler: "onNewInterview" },
  { key: "history", label: "面试记录", handler: "onOpenHistory" },
  { key: "favorites", label: "收藏题", handler: "onOpenFavorites" },
  { key: "questionBank", label: "参考题库", handler: "onOpenQuestionBank" },
  { key: "report", label: "面试报告", handler: "onOpenReport" },
  { key: "plan", label: "提升报告", handler: "onOpenPlan" },
  { key: "notes", label: "笔记", handler: "onOpenNotes" },
  { key: "leaderboard", label: "排行榜", handler: "onOpenLeaderboard" },
];

const ADMIN_NAV_ITEMS = [
  { key: "home", label: "首页", handler: "onGoHome" },
  { key: "questionBank", label: "参考题库", handler: "onOpenQuestionBank" },
  { key: "notes", label: "笔记", handler: "onOpenNotes" },
  { key: "leaderboard", label: "排行榜", handler: "onOpenLeaderboard" },
  { key: "users", label: "用户管理", handler: "onOpenUsers" },
];

export default function AppHeader({
  nickname,
  admin = false,
  active,
  loggingOut,
  logoutError,
  onGoHome,
  onNewInterview,
  onOpenHistory,
  onOpenFavorites,
  onOpenQuestionBank,
  onOpenReport,
  onOpenPlan,
  onOpenNotes,
  onOpenLeaderboard,
  onOpenUsers,
  onLogout,
}) {
  const handlers = {
    onGoHome,
    onNewInterview,
    onOpenHistory,
    onOpenFavorites,
    onOpenQuestionBank,
    onOpenReport,
    onOpenPlan,
    onOpenNotes,
    onOpenLeaderboard,
    onOpenUsers,
  };
  const items = admin ? ADMIN_NAV_ITEMS : NAV_ITEMS;

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <div className="order-1 shrink-0">
          <p className="text-sm font-black tracking-tight text-gray-900">
            {admin ? "AI 模拟面试 · 管理中心" : "AI 模拟面试"}
          </p>
          <p className="hidden text-[11px] text-gray-400 sm:block">
            面试复盘与提升
          </p>
        </div>

        <nav
          className="order-3 flex w-full min-w-0 flex-wrap items-center gap-1 sm:order-2 sm:w-auto sm:flex-1"
          aria-label="主导航"
        >
          {items.map((item) => {
            const onClick = handlers[item.handler];
            const isActive = active === item.key;

            return (
              <button
                key={item.key}
                type="button"
                onClick={onClick}
                aria-current={isActive ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-black text-white"
                    : "text-gray-600 hover:bg-gray-100 hover:text-black"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="order-2 ml-auto flex shrink-0 items-center gap-3 sm:order-3">
          <span
            className="max-w-32 truncate text-sm text-gray-500"
            title={nickname}
          >
            {nickname}
          </span>
          {admin ? (
            <span className="rounded-full bg-black px-2 py-1 text-[11px] font-semibold text-white">
              管理员
            </span>
          ) : null}
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-gray-500 transition hover:bg-gray-100 hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loggingOut ? "退出中…" : "退出登录"}
          </button>
        </div>
      </div>

      {logoutError ? (
        <p className="border-t border-red-100 bg-red-50 px-4 py-2 text-center text-sm font-medium text-red-600">
          {logoutError}
        </p>
      ) : null}
    </header>
  );
}
