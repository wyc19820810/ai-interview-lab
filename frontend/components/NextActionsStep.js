"use client";

export default function NextActionsStep({
  onViewLeaderboard,
  onRestart,
  onOpenNotes,
  historySaveError,
  historySaving,
  onRetrySave,
}) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5 text-center">
        <h1 className="text-2xl font-bold text-gray-900">接下来你想做什么？</h1>

        {historySaveError && (
          <div className="mt-5 flex flex-col gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            <span>面试记录保存失败：{historySaveError}</span>
            {onRetrySave && (
              <button
                type="button"
                onClick={onRetrySave}
                disabled={historySaving}
                className="self-center text-sm underline underline-offset-4 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {historySaving ? "正在保存…" : "重试保存"}
              </button>
            )}
          </div>
        )}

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
