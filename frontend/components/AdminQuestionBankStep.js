"use client";

import { useEffect, useState } from "react";
import PositionTabs from "./PositionTabs";
import {
  POSITION_VALUES,
  REFERENCE_BANK_TYPE_OPTIONS,
} from "../../shared/interview-config";
import {
  createAdminQuestion,
  deleteAdminQuestion,
  fetchAdminQuestions,
  updateAdminQuestion,
} from "../lib/admin-api";

const POSITION_TAB_ITEMS = POSITION_VALUES.map((position) => ({ position }));
const DIFFICULTY_VALUES = ["", "基础", "进阶", "高级"];

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-black focus:ring-2 focus:ring-black/20 disabled:cursor-not-allowed disabled:bg-gray-100";
const secondaryButtonClass =
  "rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-50";
const primaryButtonClass =
  "rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50";

function newEditor(activeType) {
  return {
    mode: "create",
    id: null,
    question: "",
    answer: "",
    scoring: "",
    category: activeType?.key === "brainteaser" ? "" : activeType?.categories[0] || "",
    difficulty: "",
  };
}

export default function AdminQuestionBankStep() {
  const [position, setPosition] = useState(POSITION_VALUES[0] || "");
  const [typeKey, setTypeKey] = useState(
    REFERENCE_BANK_TYPE_OPTIONS[0]?.key || "technical"
  );
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [editor, setEditor] = useState(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const activeType =
    REFERENCE_BANK_TYPE_OPTIONS.find((option) => option.key === typeKey) ||
    REFERENCE_BANK_TYPE_OPTIONS[0];
  const isBrainteaser = typeKey === "brainteaser";

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setQuestions([]);

    fetchAdminQuestions(position, typeKey)
      .then((data) => {
        if (active) {
          setQuestions(Array.isArray(data?.questions) ? data.questions : []);
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message || "读取题库失败，请稍后再试。");
        }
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

  function switchScope(nextPosition, nextType) {
    if (saving || deleting) {
      return;
    }
    setPosition(nextPosition);
    setTypeKey(nextType);
    setEditor(null);
    setFormError("");
    setNotice("");
    setActionError("");
    setDeleteTarget(null);
  }

  function openCreate() {
    setEditor(newEditor(activeType));
    setFormError("");
    setNotice("");
    setActionError("");
  }

  function openEdit(question) {
    setEditor({
      mode: "edit",
      id: question.id,
      question: question.question || "",
      answer: question.answer || "",
      scoring: question.scoring || "",
      category: question.category || "",
      difficulty: question.difficulty || "",
    });
    setFormError("");
    setNotice("");
    setActionError("");
  }

  function updateField(field, value) {
    setEditor((current) => (current ? { ...current, [field]: value } : current));
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!editor || saving) {
      return;
    }
    if (!editor.question.trim()) {
      setFormError("请填写题目。");
      return;
    }
    if (!editor.answer.trim()) {
      setFormError("请填写参考答案。");
      return;
    }
    if (!isBrainteaser && !editor.category) {
      setFormError("请选择题目分类。");
      return;
    }

    const payload = {
      position,
      type: typeKey,
      question: editor.question.trim(),
      answer: editor.answer.trim(),
      scoring: editor.scoring.trim(),
      category: editor.category.trim(),
      difficulty: editor.difficulty.trim(),
    };
    setSaving(true);
    setFormError("");
    setNotice("");
    setActionError("");
    try {
      if (editor.mode === "edit") {
        await updateAdminQuestion(editor.id, payload);
        setNotice("题目与答案已更新，候选人端将看到最新内容。");
      } else {
        await createAdminQuestion(payload);
        setNotice("新题目已加入参考题库。");
      }
      setEditor(null);
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setFormError(requestError.message || "保存题目失败，请稍后再试。");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) {
      return;
    }
    setDeleting(true);
    setActionError("");
    setNotice("");
    try {
      await deleteAdminQuestion(deleteTarget.id);
      setDeleteTarget(null);
      if (editor?.mode === "edit" && editor.id === deleteTarget.id) {
        setEditor(null);
      }
      setNotice("题目已删除。");
      setReloadKey((value) => value + 1);
    } catch (requestError) {
      setDeleteTarget(null);
      setActionError(requestError.message || "删除题目失败，请稍后再试。");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-6xl rounded-2xl bg-white p-6 shadow-xl ring-1 ring-black/5 sm:p-8">
        <p className="text-sm text-gray-500">管理中心 · 内容维护</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
          参考题库管理
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-gray-600">
          这里维护候选人端「参考题库」展示的题目、标准答案与评分要点。新增和修改会立即生效；内置题目不会因重新导入题库而被覆盖，自建题目在重新导入时也会保留。
        </p>

        <PositionTabs
          items={POSITION_TAB_ITEMS}
          value={position}
          onChange={(next) => switchScope(next, typeKey)}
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
                    disabled={saving || deleting}
                    onClick={() => switchScope(position, option.key)}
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
              <div className="flex flex-wrap items-center justify-end gap-3">
                {!loading && !error ? (
                  <p className="text-sm text-gray-500">共 {questions.length} 题</p>
                ) : null}
                <button
                  type="button"
                  onClick={openCreate}
                  disabled={saving || deleting}
                  className={primaryButtonClass}
                >
                  ＋ 新增题目
                </button>
              </div>
            </div>

            {notice ? (
              <div
                role="status"
                className="mt-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
              >
                {notice}
              </div>
            ) : null}
            {actionError ? (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600"
              >
                {actionError}
              </div>
            ) : null}

            {editor ? (
              <form
                onSubmit={handleSave}
                className="mt-4 rounded-2xl border border-gray-300 bg-gray-50 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-gray-900">
                    {editor.mode === "edit" ? "编辑题目" : "新增题目"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setEditor(null);
                      setFormError("");
                    }}
                    disabled={saving}
                    className="text-sm text-gray-500 hover:text-black disabled:opacity-50"
                  >
                    收起
                  </button>
                </div>
                <p className="mt-1 text-xs leading-5 text-gray-500">
                  当前范围：{position} · {activeType?.label}
                </p>

                <div className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="admin-question-title"
                      className="mb-1.5 block text-sm font-medium text-gray-700"
                    >
                      题目 <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      id="admin-question-title"
                      rows={3}
                      maxLength={2000}
                      value={editor.question}
                      onChange={(event) => updateField("question", event.target.value)}
                      disabled={saving}
                      placeholder="请输入题目内容"
                      className={`${inputClass} resize-y leading-6`}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="admin-question-answer"
                        className="mb-1.5 block text-sm font-medium text-gray-700"
                      >
                        参考答案 <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id="admin-question-answer"
                        rows={7}
                        maxLength={30000}
                        value={editor.answer}
                        onChange={(event) => updateField("answer", event.target.value)}
                        disabled={saving}
                        placeholder="请输入标准答案"
                        className={`${inputClass} resize-y leading-6`}
                      />
                      <p className="mt-1 text-right text-xs text-gray-400">
                        {editor.answer.length} / 30000
                      </p>
                    </div>
                    <div>
                      <label
                        htmlFor="admin-question-scoring"
                        className="mb-1.5 block text-sm font-medium text-gray-700"
                      >
                        评分要点（可选）
                      </label>
                      <textarea
                        id="admin-question-scoring"
                        rows={7}
                        maxLength={12000}
                        value={editor.scoring}
                        onChange={(event) => updateField("scoring", event.target.value)}
                        disabled={saving}
                        placeholder="请输入评分标准或关键词"
                        className={`${inputClass} resize-y leading-6`}
                      />
                      <p className="mt-1 text-right text-xs text-gray-400">
                        {editor.scoring.length} / 12000
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="admin-question-category"
                        className="mb-1.5 block text-sm font-medium text-gray-700"
                      >
                        题目分类{isBrainteaser ? "（可选）" : " *"}
                      </label>
                      {isBrainteaser ? (
                        <input
                          id="admin-question-category"
                          type="text"
                          maxLength={60}
                          value={editor.category}
                          onChange={(event) => updateField("category", event.target.value)}
                          disabled={saving}
                          placeholder="例如：跨界联想"
                          className={inputClass}
                        />
                      ) : (
                        <select
                          id="admin-question-category"
                          value={editor.category}
                          onChange={(event) => updateField("category", event.target.value)}
                          disabled={saving}
                          className={inputClass}
                        >
                          <option value="">请选择分类</option>
                          {activeType?.categories.map((category) => (
                            <option key={category} value={category}>
                              {category}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor="admin-question-difficulty"
                        className="mb-1.5 block text-sm font-medium text-gray-700"
                      >
                        难度{isBrainteaser ? "（可选）" : ""}
                      </label>
                      {isBrainteaser ? (
                        <input
                          id="admin-question-difficulty"
                          type="text"
                          maxLength={20}
                          value={editor.difficulty}
                          onChange={(event) => updateField("difficulty", event.target.value)}
                          disabled={saving}
                          placeholder="例如：进阶"
                          className={inputClass}
                        />
                      ) : (
                        <select
                          id="admin-question-difficulty"
                          value={editor.difficulty}
                          onChange={(event) => updateField("difficulty", event.target.value)}
                          disabled={saving}
                          className={inputClass}
                        >
                          {DIFFICULTY_VALUES.map((value) => (
                            <option key={value || "none"} value={value}>
                              {value || "不设置"}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                </div>

                {formError ? (
                  <p
                    role="alert"
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600"
                  >
                    {formError}
                  </p>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button type="submit" disabled={saving} className={primaryButtonClass}>
                    {saving
                      ? "正在保存…"
                      : editor.mode === "edit"
                        ? "保存修改"
                        : "保存并发布到题库"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditor(null);
                      setFormError("");
                    }}
                    disabled={saving}
                    className={secondaryButtonClass}
                  >
                    取消
                  </button>
                </div>
              </form>
            ) : null}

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
                该类型下暂无题目，点击「新增题目」即可创建。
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
                      {question.isCustom ? (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">
                          管理员自建
                        </span>
                      ) : null}
                      <span className="ml-auto flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(question)}
                          disabled={saving || deleting}
                          className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-black hover:text-black disabled:opacity-50"
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(question);
                            setActionError("");
                            setNotice("");
                          }}
                          disabled={saving || deleting}
                          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          删除
                        </button>
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-base font-medium leading-7 text-gray-900">
                      {index + 1}. {question.question}
                    </p>
                    <div className="mt-3 rounded-lg bg-gray-50 px-3 py-3">
                      <p className="text-xs font-semibold text-gray-500">标准答案</p>
                      <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-gray-700">
                        {question.answer || "暂无参考答案。"}
                      </pre>
                      {question.scoring ? (
                        <>
                          <p className="mt-3 text-xs font-semibold text-gray-500">
                            评分要点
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

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-question-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h2 id="delete-question-title" className="text-lg font-bold text-gray-900">
              删除这道题？
            </h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              删除后它将从参考题库中移除，且无法恢复。内置题目被删除后也不会在重新导入题库时自动恢复。
            </p>
            <p className="mt-3 line-clamp-3 break-words rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
              {deleteTarget.question}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className={secondaryButtonClass}
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? "正在删除…" : "确认删除"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
