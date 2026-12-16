"use client";

import { useEffect, useState } from "react";
import RichTextEditor from "./RichTextEditor";

export default function NotesStep({ value, onSave, onBack }) {
  const [draft, setDraft] = useState(value || "");
  const [saved, setSaved] = useState(false);

  // 外部内容变化（如在面试间新增心得）时同步到编辑器
  useEffect(() => {
    setDraft(value || "");
    setSaved(false);
  }, [value]);

  const changed = draft !== (value || "");

  function handleSave() {
    onSave && onSave(draft);
    setSaved(true);
  }

  return (
    <div className="min-h-screen w-full bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-3xl rounded-2xl bg-white p-8 shadow-xl ring-1 ring-black/5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">我的笔记</h1>
          <button
            type="button"
            onClick={onBack}
            className="text-sm text-gray-500 transition hover:text-black"
          >
            ← 返回
          </button>
        </div>
        <p className="mt-1 text-xs text-gray-500">
          支持加粗、斜体、下划线、列表等富文本格式；在面试间点击“记心得”记录的内容会自动出现在这里，
          保存后内容存储在浏览器本地。收藏题请在顶部“收藏题”中查看。
        </p>

        <div className="mt-6">
          <RichTextEditor
            value={draft}
            onChange={(html) => {
              setDraft(html);
              setSaved(false);
            }}
            placeholder="在这里记录你的面试心得，或查看上方自动收集的题目心得..."
          />
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-gray-400">
            {saved ? "已保存到本地" : changed ? "有未保存的修改" : "暂无修改"}
          </span>
          <button
            type="button"
            onClick={handleSave}
            disabled={!changed}
            className="rounded-lg bg-black px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
          >
            保存笔记
          </button>
        </div>
      </div>
    </div>
  );
}
