"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FavoriteButton from "./FavoriteButton";
import PdfExportButton from "./PdfExportButton";
import PositionTabs from "./PositionTabs";
import { useFavorites } from "../hooks/useFavorites";
import { getInterviewDetail, getInterviews } from "../lib/interview-history-api";
import { formatDateTime } from "../lib/format";
import {
  POSITION_VALUES,
  normalizePosition,
} from "../../shared/interview-config";
import {
  UNCATEGORIZED_POSITION,
  getPositionBucket,
  getPositionTabs,
} from "../lib/position-groups";

function StandardAnswer({
  answer,
  scoring,
  answerBankLabel,
  answerCategory,
  answerDifficulty,
  answerSource,
}) {
  const [open, setOpen] = useState(false);
  const hasAnswer = Boolean(answer);
  const answerLabel = answerSource === "outline" ? "答题思路" : "标准答案";
  const source = [answerBankLabel, answerCategory, answerDifficulty]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mt-3 border-t border-gray-200 pt-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="no-pdf inline-flex items-center gap-1 text-xs font-medium text-gray-500 transition hover:text-gray-800"
      >
        <span aria-hidden="true">{open ? "▾" : "▸"}</span>
        {open ? "收起" : "展开"}
        {answerLabel}
      </button>
      {open ? (
        <div className="mt-2 rounded-lg bg-white px-3 py-2">
          {hasAnswer ? (
            <>
              <p className="text-xs font-semibold text-gray-500">
                {answerLabel}
              </p>
              <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">
                {answer}
              </pre>
              {scoring ? (
                <>
                  <p className="mt-3 text-xs font-semibold text-gray-500">
                    评分标准
                  </p>
                  <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">
                    {scoring}
                  </pre>
                </>
              ) : null}
              {answerSource === "outline" ? (
                <p className="mt-3 text-xs text-gray-400">
                  根据当前面试内容生成的答题思路
                </p>
              ) : source ? (
                <p className="mt-3 text-xs text-gray-400">{source}</p>
              ) : null}
            </>
          ) : (
            <p className="text-xs text-gray-500">
              题库中暂未匹配到标准答案。
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function HistoryStep() {
  const [records, setRecords] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [listReloadKey, setListReloadKey] = useState(0);

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailReloadKey, setDetailReloadKey] = useState(0);
  const [positionFilter, setPositionFilter] = useState(
    POSITION_VALUES[0] || ""
  );

  const printRef = useRef(null);
  const {
    error: favoriteError,
    isFavorite,
    isPending,
    toggleFavorite,
  } = useFavorites();

  const positionTabs = getPositionTabs(records);
  const activePosition = positionTabs.some(
    (tab) => tab.value === positionFilter
  )
    ? positionFilter
    : POSITION_VALUES[0] || positionTabs[0]?.value || "";
  const activePositionLabel =
    positionTabs.find((tab) => tab.value === activePosition)?.label ||
    activePosition;
  const visibleRecords = useMemo(
    () =>
      records.filter(
        (record) => getPositionBucket(record.position) === activePosition
      ),
    [records, activePosition]
  );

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
    if (listLoading) {
      return;
    }

    setSelectedId((current) => {
      if (visibleRecords.some((record) => record.id === current)) {
        return current;
      }

      return visibleRecords[0]?.id ?? null;
    });
  }, [listLoading, visibleRecords]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailError("");
      setDetailLoading(false);
      return undefined;
    }

    let active = true;

    setDetailLoading(true);
    setDetailError("");
    setDetail(null);

    getInterviewDetail(selectedId, { withOutlines: true })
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

  function handlePositionChange(nextPosition) {
    if (nextPosition === activePosition) {
      return;
    }

    const nextRecords = records.filter(
      (record) => getPositionBucket(record.position) === nextPosition
    );
    setPositionFilter(nextPosition);
    setSelectedId(nextRecords[0]?.id ?? null);
    setDetail(null);
    setDetailError("");
    setDetailLoading(nextRecords.length > 0);
  }

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <div ref={printRef}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-gray-500">面试复盘</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
                面试记录
              </h1>
              <p className="mt-3 text-sm leading-6 text-gray-600">
                这里只呈现面试中的提问与回答，语音回答会转成文字记录。
              </p>
            </div>
            <PdfExportButton
              getTarget={() => printRef.current}
              fileName={`面试记录-${detail?.position || "面试"}-${formatDateTime(
                detail?.endedAt
              )}`}
              disabled={!detail || detailLoading}
            />
          </div>

          {!listLoading && !listError && records.length > 0 ? (
            <PositionTabs
              items={records}
              value={activePosition}
              onChange={handlePositionChange}
              ariaLabel="按面试方向筛选面试记录"
            />
          ) : null}

          {listLoading ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
              正在读取面试记录…
            </div>
          ) : listError ? (
            <div className="mt-6 flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between">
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
                还没有面试记录
              </p>
              <p className="mt-2 text-sm leading-6 text-gray-500">
                完成一场面试并生成报告后，问答记录会自动保存在这里。
              </p>
            </div>
          ) : visibleRecords.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center">
              <p className="text-sm font-medium text-gray-900">
                {activePosition === UNCATEGORIZED_POSITION
                  ? "未分类中暂无面试记录"
                  : `${activePositionLabel}方向暂无面试记录`}
              </p>
              <p className="mt-2 text-sm leading-6 text-gray-500">
                可以切换到其他方向查看面试记录。
              </p>
            </div>
          ) : (
            <>
              <label className="no-pdf mt-6 flex max-w-md flex-col gap-1.5 text-xs font-medium text-gray-500">
                选择一场面试
                <select
                  value={selectedId ?? ""}
                  onChange={(event) => setSelectedId(Number(event.target.value))}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-black"
                >
                  {visibleRecords.map((record) => (
                    <option key={record.id} value={record.id}>
                      {formatDateTime(record.endedAt)} ·{" "}
                      {normalizePosition(record.position) || "未分类"} ·{" "}
                      {record.messageCount} 条对话
                    </option>
                  ))}
                </select>
              </label>

              {favoriteError ? (
                <p className="no-pdf mt-4 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-700">
                  {favoriteError}
                </p>
              ) : null}

              {detailLoading ? (
                <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
                  正在读取面试记录…
                </div>
              ) : detailError ? (
                <div className="mt-6 flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between">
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
                    <span>{normalizePosition(detail.position) || "未分类"}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(detail.endedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{detail.messages.length} 条对话</span>
                  </div>

                  <div className="mt-4 space-y-3">
                    {detail.messages.length === 0 ? (
                      <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-500">
                        暂无对话内容。
                      </p>
                    ) : (
                      detail.messages.map((message, index) => {
                        const isAssistant = message.role === "assistant";

                        return (
                          <div
                            key={`${detail.id}-${message.role}-${index}`}
                            className={`rounded-xl border px-4 py-3 ${
                              isAssistant
                                ? "border-gray-200 bg-gray-50"
                                : "border-gray-200 bg-white"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-xs font-medium text-gray-500">
                                {isAssistant ? "面试官" : "我的回答"}
                              </p>
                              {isAssistant ? (
                                <FavoriteButton
                                  active={isFavorite(message.content)}
                                  pending={isPending(message.content)}
                                  onClick={() =>
                                    toggleFavorite(message.content, {
                                      position: detail.position,
                                      interviewId: detail.clientId,
                                      messageIndex: index,
                                      answer: message.answer || "",
                                      scoring: message.scoring || "",
                                      answerSource: message.answerSource || "",
                                      answerBankLabel:
                                        message.answerBankLabel || "",
                                      answerCategory:
                                        message.answerCategory || "",
                                      answerDifficulty:
                                        message.answerDifficulty || "",
                                    })
                                  }
                                />
                              ) : null}
                            </div>
                            <pre className="mt-1 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">
                              {message.content}
                            </pre>
                            {isAssistant ? (
                              <StandardAnswer
                                answer={message.answer}
                                scoring={message.scoring}
                                answerBankLabel={message.answerBankLabel}
                                answerCategory={message.answerCategory}
                                answerDifficulty={message.answerDifficulty}
                                answerSource={message.answerSource}
                              />
                            ) : null}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
