"use client";

import dynamic from "next/dynamic";
// 静态引入样式，确保被打包进客户端 bundle
import "react-quill-new/dist/quill.snow.css";

// react-quill 依赖 window/document，必须禁用 SSR
const ReactQuill = dynamic(() => import("react-quill-new"), {
  ssr: false,
  loading: () => (
    <p className="text-sm text-gray-400">富文本编辑器加载中...</p>
  ),
});

const modules = {
  toolbar: [
    [{ header: [1, 2, 3, false] }],
    ["bold", "italic", "underline", "strike"],
    [{ list: "ordered" }, { list: "bullet" }],
    ["clean"],
  ],
};

const formats = [
  "header",
  "bold",
  "italic",
  "underline",
  "strike",
  "list",
];

export default function RichTextEditor({ value, onChange, placeholder }) {
  return (
    <div className="rich-editor">
      <ReactQuill
        theme="snow"
        value={value || ""}
        onChange={onChange}
        modules={modules}
        formats={formats}
        placeholder={placeholder || "开始记录..."}
      />
    </div>
  );
}
