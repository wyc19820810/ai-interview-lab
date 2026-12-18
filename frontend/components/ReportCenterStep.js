"use client";

import { useEffect, useRef, useState } from "react";
import PlanReport from "./PlanReport";
import ReportView from "./ReportView";
import PdfExportButton from "./PdfExportButton";
import {
  getInterviewDetail,
  getInterviews,
  updateInterviewPlan,
} from "../lib/interview-history-api";
import { requestPlan } from "../lib/interview-api";
import { formatDateTime } from "../lib/format";

const TABS = [
  { key: "report", label: "面试报告" },
  { key: "plan", label: "个性化提升报告" },
];

export default function ReportCenterStep({
  tab = "report",
  onTabChange,
  onNewInterview,
}) {
  const [records, setRecords] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [listReloadKey, setListReloadKey] = useState(0);

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailReloadKey, setDetailReloadKey] = useState(0);

  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState("");

  const printRef = useRef(null);
  const activeTab = tab === "plan" ? "plan" : "report";

  useEffect(() => {
    let active = true;

    setListLoading(true);
    setListError("");

    getInterviews()
      .then((items) => {
        if (!active) {
          return;
        }

        setRecords(items);
        setSelectedId((current) => {
          if (items.some((item) => item.id === current)) {
            return current;
          }

          return items[0]?.id ?? null;
        });
      })
      .catch((requestError) => {
        if (active) {
          setListError(
            requestError.message || "读取面试记录失败，请稍后再试。"
          );
        }
      })
      .finally(() => {
        if (active) {
          setListLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [listReloadKey]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return undefined;
    }

    let active = true;

    setDetailLoading(true);
    setDetailError("");
    setPlanError("");
    setDetail(null);

    getInterviewDetail(selectedId)
      .then((record) => {
        if (!active) {
          return;
        }

        if (!record) {
          setDetailError("面试记录不存在。");
          return;
        }

        setDetail(record);
      })
      .catch((requestError) => {
        if (active) {
          setDetailError(
            requestError.message || "读取面试记录详情失败，请稍后再试。"
          );
        }
      })
      .finally(() => {
        if (active) {
          setDetailLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedId, detailReloadKey]);

  async function handleGeneratePlan() {
    if (!detail || planLoading) {
      return;
    }

    setPlanLoading(true);
    setPlanError("");

    try {
      const data = await requestPlan(
        detail.position,
        detail.messages,
        detail.resumeText || "",
        detail.report,
        {
          endedAt: detail.endedAt,
          excludeInterviewId: detail.id,
        }
      );
      const plan = data.plan;

      if (!plan) {
        throw new Error("服务端未返回提升报告，请重试。");
      }

      await updateInterviewPlan(detail.id, plan);
      setDetail((current) =>
        current ? { ...current, plan, hasPlan: true } : current
      );
      setRecords((current) =>
        current.map((item) =>
          item.id === detail.id ? { ...item, hasPlan: true } : item
        )
      );
    } catch (requestError) {
      setPlanError(
        requestError.message || "生成个性化提升报告失败，请稍后再试。"
      );
    } finally {
      setPlanLoading(false);
    }
  }

  const exportName =
    activeTab === "plan"
      ? `个性化提升报告-${detail?.position || "面试"}`
      : `面试报告-${detail?.position || "面试"}`;

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <div ref={printRef}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-gray-500">面试复盘</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
                {activeTab === "plan" ? "个性化提升报告" : "面试报告"}
              </h1>
              <p className="mt-3 text-sm leading-6 text-gray-600">
                选择一场已完成的面试，查看评估结果与针对性的提升建议。
              </p>
            </div>
            <PdfExportButton
              getTarget={() => printRef.current}
              fileName={exportName}
              disabled={
                listLoading ||
                detailLoading ||
                !detail ||
                (activeTab === "plan" &&
                  (!detail.plan || planLoading || Boolean(planError)))
              }
            />
          </div>

          <div
            className="no-pdf mt-6 flex w-fit items-center rounded-full bg-gray-100 p-1"
            role="tablist"
            aria-label="报告类型"
          >
            {TABS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={activeTab === item.key}
                onClick={() => onTabChange && onTabChange(item.key)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  activeTab === item.key
                    ? "bg-black text-white"
                    : "text-gray-600 hover:text-black"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {listLoading ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
              正在读取面试记录…
            </div>
          ) : listError ? (
            <div className="no-pdf mt-6 flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between">
              <span>{listError}</span>
              <button
                type="button"
                onClick={() => setListReloadKey((value) => value + 1)}
                className="shrink-0 underline underline-offset-4 hover:text-red-700"
              >
                重试
              </button>
            </div>
          ) : records.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center">
              <p className="text-sm font-medium text-gray-900">
                还没有已保存的面试
              </p>
              <p className="mt-2 text-sm leading-6 text-gray-500">
                完成一场面试并生成报告后，就可以在这里查看面试报告和提升报告。
              </p>
              <button
                type="button"
                onClick={onNewInterview}
                className="no-pdf mt-5 rounded-lg bg-black px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
              >
                开始一场新面试
              </button>
            </div>
          ) : (
            <>
              <label className="no-pdf mt-5 flex max-w-md flex-col gap-1.5 text-xs font-medium text-gray-500">
                选择一场面试
                <select
                  value={selectedId ?? ""}
                  onChange={(event) => setSelectedId(Number(event.target.value))}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-black"
                >
                  {records.map((record) => (
                    <option key={record.id} value={record.id}>
                      {formatDateTime(record.endedAt)} · {record.position} · 综合{" "}
                      {record.totalScore} 分
                    </option>
                  ))}
                </select>
              </label>

              {detailLoading ? (
                <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
                  正在读取面试报告…
                </div>
              ) : detailError ? (
                <div className="no-pdf mt-6 flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between">
                  <span>{detailError}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDetailReloadKey((value) => value + 1)
                    }
                    className="shrink-0 underline underline-offset-4 hover:text-red-700"
                  >
                    重试
                  </button>
                </div>
              ) : detail ? (
                <div className="mt-6">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-500">
                    <span>{detail.position}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(detail.endedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>难度 {detail.difficulty}</span>
                  </div>

                  {activeTab === "report" ? (
                    <div className="mt-6">
                      <ReportView
                        report={detail.report}
                        position={detail.position}
                      />
                    </div>
                  ) : (
                    <div className="plan-panel mt-6">
                      {planLoading ? (
                        <p className="text-sm text-gray-500">
                          正在为你生成个性化提升报告，请稍候...
                        </p>
                      ) : planError ? (
                        <div className="text-center">
                          <p className="text-sm text-red-600">{planError}</p>
                          <button
                            type="button"
                            onClick={() => handleGeneratePlan()}
                            className="no-pdf mt-4 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-50"
                          >
                            重试
                          </button>
                        </div>
                      ) : detail.plan ? (
                        <>
                          <div className="plan-result-actions no-pdf">
                            <button
                              type="button"
                              onClick={() => handleGeneratePlan()}
                              className="plan-regenerate-button"
                            >
                              重新生成
                            </button>
                          </div>
                          <PlanReport
                            markdown={detail.plan}
                            report={detail.report}
                            position={detail.position}
                          />
                        </>
                      ) : (
                        <div className="no-pdf text-center">
                          <p className="text-sm text-gray-500">
                            本场面试还没有生成个性化提升报告。
                          </p>
                          <button
                            type="button"
                            onClick={() => handleGeneratePlan()}
                            className="mt-4 rounded-lg bg-black px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
                          >
                            生成个性化提升报告
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
