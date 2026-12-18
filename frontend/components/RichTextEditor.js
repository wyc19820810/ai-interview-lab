"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
// 静态引入样式，确保被打包进客户端 bundle
import "react-quill-new/dist/quill.snow.css";
import { NOTE_IMAGE_ACCEPT, prepareNoteImage } from "../lib/note-images";
import { isValidListStart, syncListStartStyles } from "../lib/note-list-start";

// 编辑器包装组件依赖 window/document，必须禁用 SSR
const NoteQuillEditor = dynamic(() => import("./NoteQuillEditor"), {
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
  "size",
  "bold",
  "italic",
  "underline",
  "strike",
  "color",
  "background",
  "list",
  "list-start",
  "image",
];

const FONT_SIZE_OPTIONS = [
  { value: "", label: "默认" },
  { value: "small", label: "小" },
  { value: "large", label: "大" },
  { value: "huge", label: "特大" },
];

const TEXT_COLOR_OPTIONS = [
  { value: "#000000", label: "黑色" },
  { value: "#e60000", label: "红色" },
  { value: "#ff9900", label: "橙色" },
  { value: "#ffff00", label: "黄色" },
  { value: "#008a00", label: "绿色" },
  { value: "#0066cc", label: "蓝色" },
  { value: "#9933ff", label: "紫色" },
  { value: "#ffffff", label: "白色" },
];

const HIGHLIGHT_COLOR_OPTIONS = [
  { value: "#ffff00", label: "黄色" },
  { value: "#cce8cc", label: "绿色" },
  { value: "#cce0f5", label: "蓝色" },
  { value: "#ebd6ff", label: "紫色" },
  { value: "#ffebcc", label: "橙色" },
  { value: "#f06666", label: "红色" },
  { value: "#bbbbbb", label: "灰色" },
];

const INLINE_FORMAT_OPTIONS = [
  { name: "bold", label: "加粗", glyph: "B", className: "font-bold" },
  { name: "italic", label: "斜体", glyph: "I", className: "font-serif italic" },
  { name: "underline", label: "下划线", glyph: "U", className: "underline" },
  { name: "strike", label: "删除线", glyph: "S", className: "line-through" },
];

function matchesFormat(value, expected) {
  if (
    expected === false ||
    expected === "" ||
    expected === null ||
    expected === undefined
  ) {
    return value === false || value === "" || value === null || value === undefined;
  }

  if (Array.isArray(value)) {
    return value.length > 0 && value.every((item) => item === expected);
  }

  return value === expected;
}

function isPointInEditorRange(editor, range, clientX, clientY) {
  if (!range || range.length <= 0) {
    return false;
  }

  let bounds;

  try {
    bounds = editor.getBounds(range.index, range.length);
  } catch {
    return false;
  }

  if (!bounds) {
    return false;
  }

  const containerBounds = editor.container.getBoundingClientRect();
  const tolerance = 4;
  const left = containerBounds.left + bounds.left - tolerance;
  const top = containerBounds.top + bounds.top - tolerance;
  const right =
    containerBounds.left + bounds.left + bounds.width + tolerance;
  const bottom =
    containerBounds.top + bounds.top + bounds.height + tolerance;

  return (
    clientX >= left &&
    clientX <= right &&
    clientY >= top &&
    clientY <= bottom
  );
}

function preserveEditorSelection(event) {
  event.preventDefault();
}

export default function RichTextEditor({ value, onChange, placeholder }) {
  const quillRef = useRef(null);
  const imageInputRef = useRef(null);
  const selectionRef = useRef(null);
  const contextMenuRef = useRef(null);
  const rightClickRangeRef = useRef(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState("");
  const [contextMenu, setContextMenu] = useState(null);
  const [contextMenuPosition, setContextMenuPosition] = useState({
    left: 0,
    top: 0,
  });
  const [listStartValue, setListStartValue] = useState("1");
  const toolbarId = `note-toolbar-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const openImagePicker = useCallback(() => {
    setImageError("");
    imageInputRef.current?.click();
  }, []);

  const handleToolbarMouseDown = useCallback((event) => {
    if (event.button !== 0) {
      return;
    }

    const target = event.target;

    if (!(target instanceof Element)) {
      return;
    }

    if (!target.closest("button, .ql-picker-label, .ql-picker-item")) {
      return;
    }

    event.preventDefault();

    const editor = quillRef.current?.getEditor?.();

    if (editor && !editor.getSelection() && selectionRef.current) {
      editor.setSelection(
        selectionRef.current.index,
        selectionRef.current.length,
        "silent"
      );
    }
  }, []);

  const handleToolbarList = useCallback((value) => {
    const editor = quillRef.current?.getEditor?.();

    if (!editor) {
      return;
    }

    const range = editor.getSelection() || selectionRef.current;

    if (!range) {
      return;
    }

    if (!editor.getSelection()) {
      editor.setSelection(range.index, range.length, "silent");
    }

    const formats = editor.getFormat(range.index, range.length);

    if (value !== "ordered" || formats.list !== "ordered") {
      editor.formatLine(
        range.index,
        range.length,
        "list-start",
        false,
        "user"
      );
    }

    editor.format("list", value, "user");
    syncListStartStyles(editor.root);
    editor.setSelection(range.index, range.length, "user");
  }, []);

  const handleToolbarFormat = useCallback((format, value) => {
    const editor = quillRef.current?.getEditor?.();

    if (!editor) {
      return;
    }

    const range = editor.getSelection() || selectionRef.current;

    if (!range) {
      return;
    }

    if (!editor.getSelection()) {
      editor.setSelection(range.index, range.length, "silent");
    }

    if (format === "clean") {
      if (range.length === 0) {
        const formats = editor.getFormat(range.index, 0);

        Object.keys(formats).forEach((name) => {
          editor.format(name, false, "user");
        });
      } else {
        editor.removeFormat(range.index, range.length, "user");
      }

      editor.formatLine(
        range.index,
        range.length,
        "list-start",
        false,
        "user"
      );
    } else {
      editor.format(format, value, "user");
    }

    syncListStartStyles(editor.root);
    editor.setSelection(range.index, range.length, "user");
  }, []);

  const toolbarHandlers = useMemo(() => {
    const formatHandler = (format) => (value) =>
      handleToolbarFormat(format, value);

    return {
      header: formatHandler("header"),
      size: formatHandler("size"),
      bold: formatHandler("bold"),
      italic: formatHandler("italic"),
      underline: formatHandler("underline"),
      strike: formatHandler("strike"),
      color: formatHandler("color"),
      background: formatHandler("background"),
      clean: formatHandler("clean"),
    };
  }, [handleToolbarFormat]);

  const modules = useMemo(
    () => ({
      toolbar: {
        container: `#${toolbarId}`,
        handlers: {
          image: openImagePicker,
          list: handleToolbarList,
          ...toolbarHandlers,
        },
      },
    }),
    [handleToolbarList, openImagePicker, toolbarHandlers, toolbarId]
  );

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
    rightClickRangeRef.current = null;
  }, []);

  const finishContextAction = useCallback(
    (editor, range, lineIndex) => {
      if (editor) {
        if (range) {
          editor.setSelection(range.index, range.length, "user");
        } else if (typeof lineIndex === "number") {
          editor.setSelection(lineIndex, 0, "user");
        }
      }

      closeContextMenu();
    },
    [closeContextMenu]
  );

  const handleEditorMouseDown = useCallback((event) => {
    if (event.button !== 2) {
      return;
    }

    const target = event.target;

    if (!(target instanceof Element) || !target.closest(".ql-editor")) {
      return;
    }

    const editor = quillRef.current?.getEditor?.();

    if (!editor) {
      return;
    }

    rightClickRangeRef.current = editor.getSelection();
  }, []);

  const handleEditorContextMenu = useCallback((event) => {
    const target = event.target;

    if (!(target instanceof Element) || !target.closest(".ql-editor")) {
      return;
    }

    const editor = quillRef.current?.getEditor?.();

    if (!editor) {
      return;
    }

    const currentSelection = editor.getSelection();
    let range =
      currentSelection && currentSelection.length > 0 ? currentSelection : null;

    if (!range) {
      const savedRange = rightClickRangeRef.current;

      if (
        savedRange &&
        savedRange.length > 0 &&
        isPointInEditorRange(
          editor,
          savedRange,
          event.clientX,
          event.clientY
        )
      ) {
        range = savedRange;
      }
    }

    const listElement = target.closest("li[data-list]");
    let list = null;

    if (listElement && editor.root.contains(listElement)) {
      const blot = editor.scroll.find(listElement, true);

      if (blot) {
        const lineIndex = editor.getIndex(blot);

        if (Number.isFinite(lineIndex)) {
          const lineFormats = editor.getFormat(lineIndex, 1);
          const startValue = lineFormats["list-start"];

          list = {
            lineIndex,
            type: lineFormats.list || "",
            start: startValue ? String(startValue) : "",
          };
        }
      }
    }

    if (!range && !list) {
      return;
    }

    event.preventDefault();
    setContextMenu({
      range,
      formats: range
        ? editor.getFormat(range.index, range.length)
        : {},
      list,
    });
    setContextMenuPosition({
      left: event.clientX,
      top: event.clientY,
    });
    setListStartValue(list?.start ? String(list.start) : "1");
  }, []);

  useEffect(() => {
    if (!contextMenu) {
      return undefined;
    }

    const handlePointerDown = (event) => {
      if (contextMenuRef.current?.contains(event.target)) {
        return;
      }

      closeContextMenu();
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeContextMenu();
      }
    };

    const handleDismiss = () => {
      closeContextMenu();
    };

    document.addEventListener("mousedown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleDismiss);
    window.addEventListener("blur", handleDismiss);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleDismiss);
      window.removeEventListener("blur", handleDismiss);
    };
  }, [contextMenu, closeContextMenu]);

  useEffect(() => {
    if (!contextMenu) {
      return;
    }

    const menu = contextMenuRef.current;

    if (!menu) {
      return;
    }

    const bounds = menu.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - bounds.width - 8);
    const maxTop = Math.max(8, window.innerHeight - bounds.height - 8);

    setContextMenuPosition((current) => {
      const left = Math.min(Math.max(8, current.left), maxLeft);
      const top = Math.min(Math.max(8, current.top), maxTop);

      if (left === current.left && top === current.top) {
        return current;
      }

      return { left, top };
    });
  }, [contextMenu]);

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

  const applyInlineFormat = (name, nextValue) => {
    const editor = quillRef.current?.getEditor?.();
    const context = contextMenu;

    if (!editor || !context?.range) {
      return;
    }

    editor.formatText(
      context.range.index,
      context.range.length,
      name,
      nextValue,
      "user"
    );
    finishContextAction(editor, context.range, context.list?.lineIndex);
  };

  const clearSelectedFormatting = () => {
    const editor = quillRef.current?.getEditor?.();
    const context = contextMenu;

    if (!editor || !context?.range) {
      return;
    }

    editor.formatText(
      context.range.index,
      context.range.length,
      {
        bold: false,
        italic: false,
        underline: false,
        strike: false,
        color: false,
        background: false,
        size: false,
      },
      "user"
    );
    finishContextAction(editor, context.range, context.list?.lineIndex);
  };

  const applyListType = (type) => {
    const editor = quillRef.current?.getEditor?.();
    const context = contextMenu;
    const list = context?.list;

    if (!editor || !list) {
      return;
    }

    const current = editor.getFormat(list.lineIndex, 1);

    if (type !== "ordered" || current.list !== "ordered") {
      editor.formatLine(list.lineIndex, 0, "list-start", false, "user");
    }

    editor.formatLine(list.lineIndex, 0, "list", type, "user");
    syncListStartStyles(editor.root);
    finishContextAction(editor, context.range, list.lineIndex);
  };

  const applyListStart = (startValue) => {
    const editor = quillRef.current?.getEditor?.();
    const context = contextMenu;
    const list = context?.list;

    if (!editor || !list || !isValidListStart(startValue)) {
      return;
    }

    const start = Number(startValue);
    const current = editor.getFormat(list.lineIndex, 1);

    if (current.list !== "ordered") {
      editor.formatLine(list.lineIndex, 0, "list", "ordered", "user");
    }

    editor.formatLine(
      list.lineIndex,
      0,
      "list-start",
      String(start),
      "user"
    );
    syncListStartStyles(editor.root);
    finishContextAction(editor, context.range, list.lineIndex);
  };

  const clearListStart = () => {
    const editor = quillRef.current?.getEditor?.();
    const context = contextMenu;
    const list = context?.list;

    if (!editor || !list) {
      return;
    }

    editor.formatLine(list.lineIndex, 0, "list-start", false, "user");
    syncListStartStyles(editor.root);
    finishContextAction(editor, context.range, list.lineIndex);
  };

  const activeFormats = contextMenu?.formats || {};

  return (
    <div
      className="rich-editor"
      onMouseDown={handleEditorMouseDown}
      onContextMenu={handleEditorContextMenu}
    >
      <div
        id={toolbarId}
        className="ql-toolbar ql-snow"
        role="toolbar"
        aria-label="笔记格式工具栏"
        onMouseDown={handleToolbarMouseDown}
      >
        <span className="ql-formats">
          <select className="ql-header" aria-label="标题级别" />
        </span>
        <span className="ql-formats">
          <select className="ql-size" aria-label="字体大小">
            <option value="">默认</option>
            <option value="small">小</option>
            <option value="large">大</option>
            <option value="huge">特大</option>
          </select>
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
      <NoteQuillEditor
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
      {contextMenu
        ? createPortal(
            <div
              ref={contextMenuRef}
              className="no-pdf fixed z-[120] w-72 max-w-[calc(100vw-16px)] max-h-[calc(100vh-16px)] overflow-y-auto rounded-xl border border-gray-200 bg-white p-2 text-sm text-gray-800 shadow-2xl"
              style={{
                left: contextMenuPosition.left,
                top: contextMenuPosition.top,
              }}
              role="menu"
              aria-label="笔记格式菜单"
              onContextMenu={(event) => event.preventDefault()}
            >
              {contextMenu.range ? (
                <>
                  <div className="px-1 pb-1 text-[11px] font-medium text-gray-400">
                    文字格式
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {INLINE_FORMAT_OPTIONS.map((format) => {
                      const active = matchesFormat(
                        activeFormats[format.name],
                        true
                      );

                      return (
                        <button
                          key={format.name}
                          type="button"
                          role="menuitem"
                          aria-label={format.label}
                          aria-pressed={active}
                          title={format.label}
                          onMouseDown={preserveEditorSelection}
                          onClick={() =>
                            applyInlineFormat(format.name, !active)
                          }
                          className={`flex h-8 w-8 items-center justify-center rounded-md text-sm transition ${
                            active
                              ? "bg-gray-900 text-white"
                              : "text-gray-700 hover:bg-gray-100"
                          } ${format.className}`}
                        >
                          {format.glyph}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 px-1 pb-1 text-[11px] font-medium text-gray-400">
                    字号
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {FONT_SIZE_OPTIONS.map((option) => {
                      const active = matchesFormat(
                        activeFormats.size,
                        option.value
                      );

                      return (
                        <button
                          key={option.value || "default"}
                          type="button"
                          role="menuitem"
                          aria-label={`字号 ${option.label}`}
                          aria-pressed={active}
                          onMouseDown={preserveEditorSelection}
                          onClick={() =>
                            applyInlineFormat("size", option.value || false)
                          }
                          className={`rounded-md px-1 py-1.5 text-xs transition ${
                            active
                              ? "bg-gray-900 text-white"
                              : "text-gray-700 hover:bg-gray-100"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 px-1 pb-1 text-[11px] font-medium text-gray-400">
                    文字颜色
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 px-1">
                    <button
                      type="button"
                      role="menuitem"
                      aria-label="恢复默认文字颜色"
                      title="恢复默认文字颜色"
                      onMouseDown={preserveEditorSelection}
                      onClick={() => applyInlineFormat("color", false)}
                      className="h-6 rounded-md border border-gray-300 px-2 text-[11px] text-gray-600 transition hover:bg-gray-100"
                    >
                      自动
                    </button>
                    {TEXT_COLOR_OPTIONS.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        role="menuitem"
                        aria-label={`文字颜色 ${color.label}`}
                        title={`文字颜色：${color.label}`}
                        onMouseDown={preserveEditorSelection}
                        onClick={() =>
                          applyInlineFormat("color", color.value)
                        }
                        className="h-6 w-6 rounded-md border border-gray-300 transition hover:scale-110"
                        style={{ backgroundColor: color.value }}
                      />
                    ))}
                  </div>

                  <div className="mt-2 px-1 pb-1 text-[11px] font-medium text-gray-400">
                    高亮颜色
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 px-1">
                    <button
                      type="button"
                      role="menuitem"
                      aria-label="取消高亮"
                      title="取消高亮"
                      onMouseDown={preserveEditorSelection}
                      onClick={() => applyInlineFormat("background", false)}
                      className="h-6 rounded-md border border-gray-300 px-2 text-[11px] text-gray-600 transition hover:bg-gray-100"
                    >
                      无高亮
                    </button>
                    {HIGHLIGHT_COLOR_OPTIONS.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        role="menuitem"
                        aria-label={`高亮颜色 ${color.label}`}
                        title={`高亮颜色：${color.label}`}
                        onMouseDown={preserveEditorSelection}
                        onClick={() =>
                          applyInlineFormat("background", color.value)
                        }
                        className="h-6 w-6 rounded-md border border-gray-300 transition hover:scale-110"
                        style={{ backgroundColor: color.value }}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    aria-label="清除选中文字格式"
                    onMouseDown={preserveEditorSelection}
                    onClick={clearSelectedFormatting}
                    className="mt-2 w-full rounded-md px-2 py-1.5 text-left text-xs text-gray-600 transition hover:bg-gray-100"
                  >
                    清除选中文字格式
                  </button>
                </>
              ) : null}

              {contextMenu.list ? (
                <div
                  className={
                    contextMenu.range
                      ? "mt-2 border-t border-gray-100 pt-2"
                      : ""
                  }
                >
                  <div className="px-1 pb-1 text-[11px] font-medium text-gray-400">
                    列表
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      role="menuitem"
                      aria-label="有序列表"
                      onMouseDown={preserveEditorSelection}
                      onClick={() => applyListType("ordered")}
                      className={`rounded-md px-2 py-1.5 text-left text-xs transition hover:bg-gray-100 ${
                        contextMenu.list.type === "ordered"
                          ? "bg-gray-100 font-medium text-gray-900"
                          : "text-gray-700"
                      }`}
                    >
                      有序列表
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      aria-label="无序列表"
                      onMouseDown={preserveEditorSelection}
                      onClick={() => applyListType("bullet")}
                      className={`rounded-md px-2 py-1.5 text-left text-xs transition hover:bg-gray-100 ${
                        contextMenu.list.type === "bullet"
                          ? "bg-gray-100 font-medium text-gray-900"
                          : "text-gray-700"
                      }`}
                    >
                      无序列表
                    </button>
                  </div>

                  {contextMenu.list.type === "ordered" ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        aria-label="从 1 重新编号"
                        onMouseDown={preserveEditorSelection}
                        onClick={() => applyListStart(1)}
                        className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-xs text-gray-700 transition hover:bg-gray-100"
                      >
                        从 1 重新编号
                      </button>

                      <div className="mt-1.5 flex items-center gap-1.5 px-1">
                        <label
                          htmlFor={`list-start-${toolbarId}`}
                          className="shrink-0 text-[11px] text-gray-500"
                        >
                          起始编号
                        </label>
                        <input
                          id={`list-start-${toolbarId}`}
                          type="number"
                          min="1"
                          max="9999"
                          step="1"
                          inputMode="numeric"
                          aria-label="列表起始编号"
                          value={listStartValue}
                          onChange={(event) =>
                            setListStartValue(event.target.value)
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              applyListStart(listStartValue);
                            }
                          }}
                          className="w-16 rounded-md border border-gray-300 px-2 py-1 text-xs outline-none transition focus:border-gray-500"
                        />
                        <button
                          type="button"
                          role="menuitem"
                          aria-label="应用起始编号"
                          disabled={!isValidListStart(listStartValue)}
                          onMouseDown={preserveEditorSelection}
                          onClick={() => applyListStart(listStartValue)}
                          className="rounded-md bg-gray-900 px-2 py-1 text-xs text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          应用
                        </button>
                      </div>

                      {contextMenu.list.start ? (
                        <button
                          type="button"
                          role="menuitem"
                          aria-label="取消重新编号"
                          onMouseDown={preserveEditorSelection}
                          onClick={clearListStart}
                          className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-xs text-gray-500 transition hover:bg-gray-100"
                        >
                          取消重新编号
                        </button>
                      ) : null}
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
