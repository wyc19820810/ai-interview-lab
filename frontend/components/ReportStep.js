"use client";

import { useEffect, useRef, useState } from "react";
import PdfExportButton from "./PdfExportButton";
import PlanReport from "./PlanReport";
import ReportView from "./ReportView";

export default function ReportStep({
  report,
  position,
  initialTab,
  plan,
  planLoading,
  planError,
  onLoadPlan,
  onRegeneratePlan,
  onTabChange,
  onBack,
  onNext,
  historySaveError,
  historySaving,
  onRetrySave,
}) {
  const [tab, setTab] = useState(initialTab === "plan" ? "plan" : "report");
  const printRef = useRef(null);

  // 切换到「提升方案」时懒加载，避免每次都调用大模型
  useEffect(() => {
    if (tab === "plan" && !plan && !planLoading && !planError) {
      onLoadPlan && onLoadPlan();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  function selectTab(nextTab) {
    setTab(nextTab);
    onTabChange && onTabChange(nextTab);
  }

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

  const activeTitle =
    tab === "plan" ? "个性化提升报告" : "面试报告";
  const exportDisabled =
    tab === "plan" && (!plan || planLoading || Boolean(planError));

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <div ref={printRef}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-gray-500">面试复盘</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
                {activeTitle}
              </h1>
              {position ? (
                <p className="mt-2 text-sm text-gray-500">
                  面试岗位：{position}
                </p>
              ) : null}
            </div>
            <PdfExportButton
              getTarget={() => printRef.current}
              fileName={`${activeTitle}-${position || "面试"}`}
              disabled={exportDisabled}
            />
          </div>

          <div
            className="no-pdf mt-6 flex items-center rounded-full p-1 bg-gray-100 w-fit"
            role="tablist"
            aria-label="报告与方案切换"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "report"}
              onClick={() => selectTab("report")}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                tab === "report"
                  ? "bg-black text-white"
                  : "text-gray-600 hover:text-black"
              }`}
            >
              面试报告
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "plan"}
              onClick={() => selectTab("plan")}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                tab === "plan"
                  ? "bg-black text-white"
                  : "text-gray-600 hover:text-black"
              }`}
            >
              个性化提升报告
            </button>
          </div>

          {historySaveError && (
            <div className="no-pdf mt-4 flex flex-col gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between">
              <span>面试记录保存失败：{historySaveError}</span>
              {onRetrySave && (
                <button
                  type="button"
                  onClick={onRetrySave}
                  disabled={historySaving}
                  className="shrink-0 underline underline-offset-4 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {historySaving ? "正在保存…" : "重试保存"}
                </button>
              )}
            </div>
          )}

          <div className="mt-6">
            {tab === "report" ? (
              <ReportView report={report} position={position} />
            ) : (
              <div className="plan-panel">
                {planLoading ? (
                  <p className="text-sm text-gray-500">正在为你生成个性化提升报告，请稍候...</p>
                ) : planError ? (
                  <div className="no-pdf text-center">
                    <p className="text-sm text-red-600">{planError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        if (plan && onRegeneratePlan) {
                          onRegeneratePlan();
                        } else if (onLoadPlan) {
                          onLoadPlan();
                        }
                      }}
                      className="mt-4 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-50"
                    >
                      重试
                    </button>
                  </div>
                ) : plan ? (
                  <>
                    {onRegeneratePlan ? (
                      <div className="plan-result-actions no-pdf">
                        <button
                          type="button"
                          onClick={() => onRegeneratePlan()}
                          className="plan-regenerate-button"
                        >
                          重新生成
                        </button>
                      </div>
                    ) : null}
                    <PlanReport
                      markdown={plan}
                      report={report}
                      position={position}
                    />
                  </>
                ) : (
                  <p className="text-sm text-gray-500">暂无方案内容。</p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="no-pdf mt-8 flex items-center justify-between border-t border-gray-100 pt-6">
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
