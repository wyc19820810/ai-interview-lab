"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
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

const toolbarOptions = [
  [{ header: [1, 2, 3, false] }],
  ["bold", "italic", "underline", "strike"],
  [{ color: [] }, { background: [] }],
  [{ list: "ordered" }, { list: "bullet" }],
  ["image"],
  ["clean"],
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

  const openImagePicker = useCallback(() => {
    setImageError("");
    imageInputRef.current?.click();
  }, []);

  const modules = useMemo(
    () => ({
      toolbar: {
        container: toolbarOptions,
        handlers: {
          image: openImagePicker,
        },
      },
    }),
    [openImagePicker]
  );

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
