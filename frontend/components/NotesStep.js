"use client";

import { useMemo, useRef } from "react";
import PdfExportButton from "./PdfExportButton";
import RichTextEditor from "./RichTextEditor";
import { formatDateTime } from "../lib/format";
import {
  getNotePreview,
  getNoteQuestionHeading,
  getNoteTitle,
  noteHasContent,
} from "../lib/memo-store";

export default function NotesStep({
  notes = [],
  activeNoteId,
  ready = true,
  saving = false,
  loadError = "",
  saveError = "",
  onRetryLoad,
  onRetrySave,
  onSelect,
  onCreate,
  onRenameNote,
  onDeleteNote,
  onChangeContent,
  onBack,
}) {
  const printRef = useRef(null);
  const sortedNotes = useMemo(
    () =>
      [...notes].sort(
        (left, right) =>
          (right.updatedAt || right.createdAt || 0) -
          (left.updatedAt || left.createdAt || 0)
      ),
    [notes]
  );
  const activeNote =
    notes.find((note) => note.id === activeNoteId) || sortedNotes[0] || null;
  const questionHeading = activeNote
    ? getNoteQuestionHeading(activeNote)
    : "";

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-6xl rounded-2xl bg-white p-6 shadow-xl ring-1 ring-black/5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">面试复盘</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
              我的笔记
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
              左侧是过往笔记，点击即可打开继续编辑；所有修改都会自动保存到你的账号，可在不同设备上继续使用。
              支持文字颜色、背景高亮和插入图片；选中文字或列表序号后右键可设置格式。
              导出 PDF 时只包含当前打开的笔记。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <PdfExportButton
              getTarget={() => printRef.current}
              fileName={activeNote ? getNoteTitle(activeNote) : "我的笔记"}
              disabled={!ready || !activeNote || !noteHasContent(activeNote)}
            />
            <button
              type="button"
              onClick={onBack}
              className="text-sm text-gray-500 transition hover:text-black"
            >
              ← 返回
            </button>
          </div>
        </div>

        {!ready ? (
          <div className="mt-7 rounded-xl border border-dashed border-gray-300 px-4 py-12 text-center text-sm text-gray-500">
            {loadError ? (
              <>
                <p role="alert" className="text-red-600">
                  读取云端笔记失败：{loadError}
                </p>
                {onRetryLoad ? (
                  <button
                    type="button"
                    onClick={onRetryLoad}
                    className="mt-4 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800"
                  >
                    重新加载
                  </button>
                ) : null}
              </>
            ) : (
              "正在读取云端笔记…"
            )}
          </div>
        ) : (
          <div className="mt-7 grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
            <aside className="no-pdf min-w-0 rounded-xl border border-gray-200 bg-gray-50 p-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-gray-900">
                  过往笔记
                </h2>
                <span className="text-xs text-gray-400">
                  {sortedNotes.length} 条
                </span>
              </div>

              <button
                type="button"
                onClick={onCreate}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-black px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
              >
                <span aria-hidden="true" className="text-base leading-none">
                  ＋
                </span>
                新建笔记
              </button>

              {sortedNotes.length === 0 ? (
                <p className="mt-5 rounded-lg border border-dashed border-gray-300 px-3 py-5 text-center text-xs leading-5 text-gray-500">
                  还没有笔记，点击“新建笔记”开始记录。
                </p>
              ) : (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1 lg:max-h-[calc(100vh-22rem)]">
                  {sortedNotes.map((note) => {
                    const isActive = activeNote?.id === note.id;
                    const noteTitle = getNoteTitle(note);

                    return (
                      <div
                        key={note.id}
                        className={`rounded-lg border px-3 py-2.5 transition ${
                          isActive
                            ? "border-black bg-white shadow-sm"
                            : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="text"
                            value={note.title ? note.title : noteTitle}
                            maxLength={32}
                            readOnly={!onRenameNote}
                            aria-label={`笔记标题：${noteTitle}`}
                            title="点击修改笔记标题"
                            onFocus={() => onSelect && onSelect(note.id)}
                            onChange={(event) =>
                              onRenameNote &&
                              onRenameNote(note.id, event.target.value)
                            }
                            className="min-w-0 flex-1 rounded border-0 bg-transparent px-1 py-0.5 text-sm font-semibold text-gray-900 outline-none transition focus:bg-gray-100"
                          />
                          {onDeleteNote ? (
                            <button
                              type="button"
                              aria-label="删除笔记"
                              title={`删除笔记：${noteTitle}`}
                              onClick={() => {
                                if (
                                  typeof window !== "undefined" &&
                                  window.confirm(
                                    `确定删除笔记“${noteTitle}”吗？此操作不可撤销。`
                                  )
                                ) {
                                  onDeleteNote(note.id);
                                }
                              }}
                              className="shrink-0 text-xs text-gray-400 transition hover:text-red-600"
                            >
                              删除
                            </button>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelect && onSelect(note.id)}
                          aria-label={`打开笔记：${noteTitle}`}
                          aria-current={isActive ? "true" : undefined}
                          className="mt-1 block w-full text-left"
                        >
                          <span className="block truncate text-xs text-gray-500">
                            {getNotePreview(note)}
                          </span>
                          <span className="mt-1.5 block text-[11px] text-gray-400">
                            {formatDateTime(note.updatedAt || note.createdAt)}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>

            <section className="min-w-0">
              {activeNote ? (
                <>
                  <div ref={printRef}>
                    {questionHeading ? (
                      <div className="mb-4 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                        <p className="text-xs font-medium text-gray-400">
                          面试题目
                        </p>
                        <h2 className="mt-1 break-words text-lg font-semibold leading-7 text-gray-900">
                          {questionHeading}
                        </h2>
                      </div>
                    ) : null}

                    <RichTextEditor
                      key={activeNote.id}
                      value={activeNote.content || ""}
                      onChange={(html) =>
                        onChangeContent && onChangeContent(activeNote.id, html)
                      }
                      placeholder="在这里记录你的面试心得、复盘要点或任何想记下来的内容..."
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        role={saveError ? "alert" : "status"}
                        className={`text-xs ${
                          saveError ? "text-red-600" : "text-gray-400"
                        }`}
                      >
                        {saveError ||
                          (saving
                            ? "正在保存到云端…"
                            : "已自动保存到云端")}
                      </span>
                      {saveError && onRetrySave ? (
                        <button
                          type="button"
                          onClick={onRetrySave}
                          className="rounded border border-red-200 px-2 py-1 text-xs text-red-600 transition hover:bg-red-50"
                        >
                          重试保存
                        </button>
                      ) : null}
                    </div>
                    <span className="no-pdf text-xs text-gray-400">
                      导出 PDF 仅包含当前笔记及其标题
                    </span>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-gray-300 px-4 py-16 text-center">
                  <p className="text-sm text-gray-500">
                    还没有打开任何笔记。
                  </p>
                  <button
                    type="button"
                    onClick={onCreate}
                    className="mt-4 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800"
                  >
                    新建笔记
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
