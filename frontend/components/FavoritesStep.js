"use client";

import { useRef, useState } from "react";
import FavoriteButton from "./FavoriteButton";
import PdfExportButton from "./PdfExportButton";
import PositionTabs from "./PositionTabs";
import { useFavorites } from "../hooks/useFavorites";
import { formatDateTime } from "../lib/format";
import { POSITION_VALUES } from "../../shared/interview-config";
import {
  UNCATEGORIZED_POSITION,
  getPositionBucket,
  getPositionTabs,
} from "../lib/position-groups";

export default function FavoritesStep() {
  const printRef = useRef(null);
  const [positionFilter, setPositionFilter] = useState(
    POSITION_VALUES[0] || ""
  );
  const {
    favorites,
    loading,
    error,
    isPending,
    toggleFavorite,
    reload,
  } = useFavorites();

  const positionTabs = getPositionTabs(favorites);
  const activePosition = positionTabs.some(
    (tab) => tab.value === positionFilter
  )
    ? positionFilter
    : POSITION_VALUES[0] || positionTabs[0]?.value || "";
  const activePositionLabel =
    positionTabs.find((tab) => tab.value === activePosition)?.label ||
    activePosition;
  const visibleFavorites = favorites.filter(
    (favorite) => getPositionBucket(favorite.position) === activePosition
  );

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <div ref={printRef}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-gray-500">面试复盘</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
                收藏题
              </h1>
              <p className="mt-3 text-sm leading-6 text-gray-600">
                在文字面试或面试记录中收藏的题目会保存在这里，方便集中复习；
                命中题库的题目会同时显示标准答案。
              </p>
            </div>
            <PdfExportButton
              getTarget={() => printRef.current}
              fileName="收藏题"
              disabled={loading || visibleFavorites.length === 0}
            />
          </div>

          {!loading && !error && favorites.length > 0 ? (
            <PositionTabs
              items={favorites}
              value={activePosition}
              onChange={setPositionFilter}
              ariaLabel="按面试方向筛选收藏题"
            />
          ) : null}

          {loading ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
              正在读取收藏题…
            </div>
          ) : error ? (
            <div className="no-pdf mt-6 flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={reload}
                className="shrink-0 underline underline-offset-4 hover:text-red-700"
              >
                重试
              </button>
            </div>
          ) : favorites.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center">
              <p className="text-sm font-medium text-gray-900">
                还没有收藏题目
              </p>
              <p className="mt-2 text-sm leading-6 text-gray-500">
                在文字面试中点击考官问题旁的 ☆，或在面试记录中收藏题目后，这里会显示对应内容。
              </p>
            </div>
          ) : visibleFavorites.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center">
              <p className="text-sm font-medium text-gray-900">
                {activePosition === UNCATEGORIZED_POSITION
                  ? "未分类中暂无收藏题"
                  : `${activePositionLabel}方向暂无收藏题`}
              </p>
              <p className="mt-2 text-sm leading-6 text-gray-500">
                切换到其他方向查看已收藏的题目。
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {visibleFavorites.map((favorite) => (
                <div
                  key={favorite.id}
                  className="rounded-xl border border-gray-200 px-4 py-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-800">
                        {favorite.question}
                      </pre>
                      <p className="mt-2 text-xs text-gray-500">
                        {formatDateTime(favorite.createdAt)}
                        {favorite.position
                          ? ` · ${favorite.position}`
                          : ""}
                      </p>
                    </div>
                    <FavoriteButton
                      active
                      pending={isPending(favorite.question)}
                      onClick={() => toggleFavorite(favorite.question)}
                    />
                  </div>
                  {favorite.answer ? (
                    <div className="mt-4 rounded-xl bg-gray-50 px-4 py-3">
                      <p className="text-xs font-semibold text-gray-500">
                        {favorite.answerSource === "outline"
                          ? "答题思路"
                          : "标准答案"}
                      </p>
                      <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">
                        {favorite.answer}
                      </pre>
                      {favorite.scoring ? (
                        <>
                          <p className="mt-4 text-xs font-semibold text-gray-500">
                            评分标准
                          </p>
                          <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">
                            {favorite.scoring}
                          </pre>
                        </>
                      ) : null}
                      {favorite.answerSource === "outline" ? (
                        <p className="mt-3 text-xs text-gray-400">
                          根据当前面试内容生成的答题思路
                        </p>
                      ) : favorite.answerBankLabel ||
                        favorite.answerCategory ||
                        favorite.answerDifficulty ? (
                        <p className="mt-3 text-xs text-gray-400">
                          {[
                            favorite.answerBankLabel,
                            favorite.answerCategory,
                            favorite.answerDifficulty,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-gray-400">
                      题库中暂未匹配到标准答案。
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
