"use client";

export default function ReportLandingStep({
  onViewReport,
  onViewPlan,
  onSkip,
  historySaved,
  historySaving,
  historySaveError,
  onRetrySave,
  score = 0,
  answeredCount = 0,
  elapsedSeconds = 0,
}) {
  const numericScore = Number(score);
  const scoreText = Number.isFinite(numericScore)
    ? String(Math.round(numericScore * 100) / 100)
    : "0";
  const safeAnsweredCount = Math.max(0, Math.trunc(Number(answeredCount) || 0));
  const totalSeconds = Math.max(0, Math.round(Number(elapsedSeconds) || 0));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const elapsedText = `${minutes} 分 ${String(seconds).padStart(2, "0")} 秒`;

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5 text-center">
        <div className="text-5xl">🎉</div>
        <h1 className="mt-4 text-2xl font-bold text-gray-900">面试已结束！</h1>
        <p className="mt-2 text-sm text-gray-500">请选择您的下一步操作</p>

        <div className="mt-6 rounded-2xl border border-gray-200 bg-gray-50 px-5 py-6">
          <p className="text-sm font-medium tracking-wide text-gray-500">
            您的得分
          </p>
          <p className="mt-2 text-5xl font-bold leading-none tracking-tight text-gray-900 sm:text-6xl">
            {scoreText}
            <span className="ml-2 align-baseline text-base font-medium text-gray-500">
              / 100
            </span>
          </p>
          <p className="mt-4 text-sm text-gray-600 sm:text-base">
            本次已答{" "}
            <span className="font-semibold text-gray-900">
              {safeAnsweredCount}
            </span>{" "}
            道题，用时{" "}
            <span className="font-semibold text-gray-900">{elapsedText}</span>
          </p>
        </div>

        {historySaveError ? (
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
        ) : historySaving ? (
          <p className="mt-5 text-sm text-gray-500">正在保存面试记录…</p>
        ) : historySaved ? (
          <p className="mt-5 rounded-lg bg-green-50 px-4 py-3 text-sm font-medium text-green-700">
            本轮面试记录已保存，可从顶部“面试记录”查看。
          </p>
        ) : null}

        <div className="mt-8 space-y-3">
          <button
            type="button"
            onClick={onViewReport}
            className="w-full rounded-lg bg-black px-4 py-3 font-medium text-white transition hover:bg-gray-800"
          >
            查看面试报告
          </button>
          <button
            type="button"
            onClick={onViewPlan}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 font-medium text-gray-900 transition hover:bg-gray-50"
          >
            个性化定制提升方案
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="w-full px-4 py-3 text-sm text-gray-500 transition hover:text-black"
          >
            跳过
          </button>
        </div>
      </div>
    </div>
  );
}
