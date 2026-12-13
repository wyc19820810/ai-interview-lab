"use client";

import { useEffect, useState } from "react";
import ReportView from "./ReportView";

export default function ReportStep({
  report,
  initialTab,
  plan,
  planLoading,
  planError,
  onLoadPlan,
  onBack,
  onNext,
}) {
  const [tab, setTab] = useState(initialTab === "plan" ? "plan" : "report");

  // 切换到「提升方案」时懒加载，避免每次都调用大模型
  useEffect(() => {
    if (tab === "plan" && !plan && !planLoading && !planError) {
      onLoadPlan && onLoadPlan();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  if (!report) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
        <div className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5 text-center">
          <p className="text-gray-600">报告尚未生成。</p>
          <button
            type="button"
            onClick={onBack}
            className="mt-6 rounded-lg bg-black px-4 py-2 text-sm text-white transition hover:bg-gray-800"
          >
            返回上一步
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <div
          className="flex items-center rounded-full p-1 bg-gray-100 w-fit"
          role="tablist"
          aria-label="报告与方案切换"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "report"}
            onClick={() => setTab("report")}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              tab === "report"
                ? "bg-black text-white"
                : "text-gray-600 hover:text-black"
            }`}
          >
            评估报告
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "plan"}
            onClick={() => setTab("plan")}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              tab === "plan"
                ? "bg-black text-white"
                : "text-gray-600 hover:text-black"
            }`}
          >
            个性化提升方案
          </button>
        </div>

        <div className="mt-6">
          {tab === "report" ? (
            <ReportView report={report} />
          ) : (
            <div className="plan-panel">
              {planLoading ? (
                <p className="text-sm text-gray-500">正在为你生成个性化提升方案，请稍候...</p>
              ) : planError ? (
                <div className="text-center">
                  <p className="text-sm text-red-600">{planError}</p>
                  <button
                    type="button"
                    onClick={() => onLoadPlan && onLoadPlan()}
                    className="mt-4 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-50"
                  >
                    重试
                  </button>
                </div>
              ) : plan ? (
                <pre className="plan-text">{plan}</pre>
              ) : (
                <p className="text-sm text-gray-500">暂无方案内容。</p>
              )}
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-gray-100 pt-6">
          <button
            type="button"
            onClick={onBack}
            className="text-sm text-gray-500 transition hover:text-black"
          >
            ← 返回上一步
          </button>
          <button
            type="button"
            onClick={onNext}
            className="rounded-lg bg-black px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
          >
            下一步 →
          </button>
        </div>
      </div>
    </div>
  );
}
