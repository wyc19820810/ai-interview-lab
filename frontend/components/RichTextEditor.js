"use client";

import dynamic from "next/dynamic";
import { useCallback, useId, useMemo, useRef, useState } from "react";
// 静态引入样式，确保被打包进客户端 bundle
import "react-quill-new/dist/quill.snow.css";
import { NOTE_IMAGE_ACCEPT, prepareNoteImage } from "../lib/note-images";

// react-quill 依赖 window/document，必须禁用 SSR
const ReactQuill = dynamic(() => import("react-quill-new"), {
  ssr: false,
  loading: () => (
    <p className="text-sm text-gray-400">富文本编辑器加载中...</p>
  ),
});

// 与 Quill Snow 主题默认调色板保持一致；背景选择单独列出以便追加“无高亮”选项
const NOTE_BACKGROUND_COLORS = [
  "#000000",
  "#e60000",
  "#ff9900",
  "#ffff00",
  "#008a00",
  "#0066cc",
  "#9933ff",
  "#ffffff",
  "#facccc",
  "#ffebcc",
  "#ffffcc",
  "#cce8cc",
  "#cce0f5",
  "#ebd6ff",
  "#bbbbbb",
  "#f06666",
  "#ffc266",
  "#ffff66",
  "#66b966",
  "#66a3e0",
  "#c285ff",
  "#888888",
  "#a10000",
  "#b26b00",
  "#b2b200",
  "#006100",
  "#0047b2",
  "#6b24b2",
  "#444444",
  "#5c0000",
  "#663d00",
  "#666600",
  "#003700",
  "#002966",
  "#3d1466",
];

const formats = [
  "header",
  "bold",
  "italic",
  "underline",
  "strike",
  "color",
  "background",
  "list",
  "image",
];

export default function RichTextEditor({ value, onChange, placeholder }) {
  const quillRef = useRef(null);
  const imageInputRef = useRef(null);
  const selectionRef = useRef(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");
  const toolbarId = `note-toolbar-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const openImagePicker = useCallback(() => {
    setImageError("");
    imageInputRef.current?.click();
  }, []);

  const modules = useMemo(
    () => ({
      toolbar: {
        container: `#${toolbarId}`,
        handlers: {
          image: openImagePicker,
        },
      },
    }),
    [openImagePicker, toolbarId]
  );

  const handleHistory = useCallback((action) => {
    const editor = quillRef.current?.getEditor?.();
    if (!editor?.history?.[action]) {
      return;
    }

    editor.history[action]();
    editor.focus();
  }, []);

  const handleSelectionChange = useCallback((range) => {
    if (range) {
      selectionRef.current = range;
    }
  }, []);

  const handleImageChange = useCallback(async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    setImageBusy(true);
    setImageError("");

    try {
      const dataUrl = await prepareNoteImage(file);
      const editor = quillRef.current?.getEditor?.();

      if (!editor) {
        throw new Error("编辑器尚未准备好，请稍后重试。");
      }

      const savedRange = selectionRef.current;
      const fallbackIndex = Math.max(0, editor.getLength() - 1);
      const index = savedRange
        ? Math.min(Math.max(0, savedRange.index), editor.getLength())
        : fallbackIndex;

      editor.insertEmbed(index, "image", dataUrl, "user");
      editor.setSelection(Math.min(index + 1, editor.getLength()), 0, "silent");
      selectionRef.current = {
        index: Math.min(index + 1, editor.getLength()),
        length: 0,
      };
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "图片处理失败，请重试。");
    } finally {
      setImageBusy(false);
    }
  }, []);

  return (
    <div className="rich-editor">
      <div
        id={toolbarId}
        className="ql-toolbar ql-snow"
        role="toolbar"
        aria-label="笔记格式工具栏"
      >
        <span className="ql-formats">
          <select className="ql-header" aria-label="标题级别" />
        </span>
        <span className="ql-formats">
          <button type="button" className="ql-bold" aria-label="加粗" />
          <button type="button" className="ql-italic" aria-label="斜体" />
          <button type="button" className="ql-underline" aria-label="下划线" />
          <button type="button" className="ql-strike" aria-label="删除线" />
        </span>
        <span className="ql-formats">
          <select className="ql-color" aria-label="文字颜色" />
          <select
            className="ql-background"
            aria-label="突出显示颜色"
            defaultValue=""
          >
            {NOTE_BACKGROUND_COLORS.map((color) => (
              <option key={color} value={color} />
            ))}
            <option value="">无高亮</option>
          </select>
        </span>
        <span className="ql-formats">
          <button
            type="button"
            className="ql-list"
            value="ordered"
            aria-label="有序列表"
          />
          <button
            type="button"
            className="ql-list"
            value="bullet"
            aria-label="无序列表"
          />
        </span>
        <span className="ql-formats">
          <button type="button" className="ql-image" aria-label="插入图片" />
        </span>
        <span className="ql-formats">
          <button
            type="button"
            className="note-history-button note-undo"
            aria-label="撤销"
            title="撤销（Ctrl+Z）"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => handleHistory("undo")}
          >
            <svg viewBox="0 0 18 18" aria-hidden="true">
              <polyline
                className="ql-stroke"
                points="7 4 3 8 7 12"
              />
              <path
                className="ql-stroke"
                d="M3 8h7a4 4 0 0 1 0 8H7"
              />
            </svg>
          </button>
          <button
            type="button"
            className="note-history-button note-redo"
            aria-label="重做"
            title="重做（Ctrl+Y）"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => handleHistory("redo")}
          >
            <svg viewBox="0 0 18 18" aria-hidden="true">
              <polyline
                className="ql-stroke"
                points="11 4 15 8 11 12"
              />
              <path
                className="ql-stroke"
                d="M15 8H8a4 4 0 0 0 0 8h3"
              />
            </svg>
          </button>
        </span>
        <span className="ql-formats">
          <button type="button" className="ql-clean" aria-label="清除格式" />
        </span>
      </div>
      <ReactQuill
        ref={quillRef}
        theme="snow"
        value={value || ""}
        onChange={onChange}
        onChangeSelection={handleSelectionChange}
        modules={modules}
        formats={formats}
        placeholder={placeholder || "开始记录..."}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept={NOTE_IMAGE_ACCEPT}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleImageChange}
      />
      {imageBusy ? (
        <p role="status" className="no-pdf mt-2 text-xs text-gray-500">
          正在处理图片…
        </p>
      ) : null}
      {imageError ? (
        <p role="alert" className="no-pdf mt-2 text-xs text-red-600">
          {imageError}
        </p>
      ) : null}
    </div>
  );
}
