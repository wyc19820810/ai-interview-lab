"use client";

import { useEffect, useState } from "react";
import PositionTabs from "./PositionTabs";
import { requestJson } from "../lib/api-client";
import {
  POSITION_VALUES,
  REFERENCE_BANK_TYPE_OPTIONS,
} from "../../shared/interview-config";

const POSITION_TAB_ITEMS = POSITION_VALUES.map((position) => ({ position }));

export default function QuestionBankStep() {
  const [position, setPosition] = useState(POSITION_VALUES[0] || "");
  const [typeKey, setTypeKey] = useState(
    REFERENCE_BANK_TYPE_OPTIONS[0]?.key || "technical"
  );
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const activeType =
    REFERENCE_BANK_TYPE_OPTIONS.find((option) => option.key === typeKey) ||
    REFERENCE_BANK_TYPE_OPTIONS[0];

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setQuestions([]);

    requestJson(
      `/api/question-bank?position=${encodeURIComponent(
        position
      )}&type=${encodeURIComponent(typeKey)}`,
      {
        cache: "no-store",
        errorMessage: "读取参考题库失败，请稍后再试。",
        timeoutMs: 30_000,
      }
    )
      .then((data) => {
        if (!active) {
          return;
        }

        setQuestions(Array.isArray(data?.questions) ? data.questions : []);
      })
      .catch((requestError) => {
        if (!active) {
          return;
        }

        setError(
          requestError.message || "读取参考题库失败，请稍后再试。"
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [position, typeKey, reloadKey]);

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-6xl rounded-2xl bg-white p-6 shadow-xl ring-1 ring-black/5 sm:p-8">
        <p className="text-sm text-gray-500">面试准备</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
          参考题库
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-gray-600">
          按面试方向和题目类型查看参考题库与标准答案。Web
          前端和 Python 算法方向共用脑洞题库。
        </p>

        <PositionTabs
          items={POSITION_TAB_ITEMS}
          value={position}
          onChange={setPosition}
          ariaLabel="选择题库方向"
        />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside>
            <h2 className="text-sm font-semibold text-gray-900">题目类型</h2>
            <div
              className="mt-3 flex flex-wrap gap-2 lg:flex-col"
              role="group"
              aria-label="选择题目类型"
            >
              {REFERENCE_BANK_TYPE_OPTIONS.map((option) => {
                const active = option.key === typeKey;

                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTypeKey(option.key)}
                    className={`rounded-lg px-3 py-2 text-left text-sm font-medium transition lg:w-full ${
                      active
                        ? "bg-black text-white shadow-sm"
                        : "bg-gray-50 text-gray-600 hover:bg-gray-100 hover:text-black"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {position} · {activeType?.label || "参考题库"}
                </h2>
                {activeType?.description ? (
                  <p className="mt-1 text-sm leading-6 text-gray-500">
                    {activeType.description}
                  </p>
                ) : null}
              </div>
              {!loading && !error ? (
                <p className="text-sm text-gray-500">
                  共 {questions.length} 题
                </p>
              ) : null}
            </div>

            {loading ? (
              <div className="mt-4 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
                正在读取题库…
              </div>
            ) : error ? (
              <div className="mt-4 flex flex-col gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 sm:flex-row sm:items-center sm:justify-between">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setReloadKey((value) => value + 1)}
                  className="shrink-0 underline underline-offset-4 hover:text-red-700"
                >
                  重试
                </button>
              </div>
            ) : questions.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
                该类型下暂无题目。
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {questions.map((question, index) => (
                  <article
                    key={question.id ?? index}
                    className="rounded-xl border border-gray-200 px-4 py-4"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                      {question.category ? (
                        <span className="rounded-full bg-gray-100 px-2 py-0.5">
                          {question.category}
                        </span>
                      ) : null}
                      {question.difficulty ? (
                        <span className="rounded-full bg-gray-100 px-2 py-0.5">
                          难度：{question.difficulty}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-base font-medium leading-7 text-gray-900">
                      {index + 1}. {question.question}
                    </p>
                    <div className="mt-3 rounded-lg bg-gray-50 px-3 py-3">
                      <p className="text-xs font-semibold text-gray-500">
                        标准答案
                      </p>
                      <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">
                        {question.answer || "暂无参考答案。"}
                      </pre>
                      {question.scoring ? (
                        <>
                          <p className="mt-3 text-xs font-semibold text-gray-500">
                            评分标准
                          </p>
                          <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">
                            {question.scoring}
                          </pre>
                        </>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
