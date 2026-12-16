"use client";

export default function NextActionsStep({
  onViewLeaderboard,
  onRestart,
  onOpenNotes,
}) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5 text-center">
        <h1 className="text-2xl font-bold text-gray-900">接下来你想做什么？</h1>

        <div className="mt-8 space-y-3">
          <button
            type="button"
            onClick={onViewLeaderboard}
            className="w-full rounded-lg bg-black px-4 py-3 font-medium text-white transition hover:bg-gray-800"
          >
            查看排行榜
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 font-medium text-gray-900 transition hover:bg-gray-50"
          >
            再来一次
          </button>
          <button
            type="button"
            onClick={onOpenNotes}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 font-medium text-gray-900 transition hover:bg-gray-50"
          >
            进入笔记模式
          </button>
        </div>
      </div>
    </div>
  );
}
