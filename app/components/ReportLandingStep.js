"use client";

export default function ReportLandingStep({
  reportLoading,
  onViewReport,
  onViewPlan,
  onSkip,
}) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5 text-center">
        <div className="text-5xl">🎉</div>
        <h1 className="mt-4 text-2xl font-bold text-gray-900">面试已结束！</h1>
        <p className="mt-2 text-sm text-gray-500">请选择您的下一步操作</p>

        {reportLoading ? (
          <p className="mt-8 text-sm text-gray-500">正在生成面试报告，请稍候...</p>
        ) : (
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
        )}
      </div>
    </div>
  );
}
