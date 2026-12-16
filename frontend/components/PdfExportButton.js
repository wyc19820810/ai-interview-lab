"use client";

import { useState } from "react";
import { exportElementToPdf } from "../lib/export-pdf";

const DEFAULT_CLASS =
  "rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-900 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";

export default function PdfExportButton({
  getTarget,
  fileName,
  disabled = false,
  className = DEFAULT_CLASS,
}) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  async function handleExport() {
    if (exporting || disabled) {
      return;
    }

    const element = getTarget?.();
    setExporting(true);
    setError("");

    try {
      await exportElementToPdf(element, fileName);
    } catch (exportError) {
      setError(exportError.message || "导出 PDF 失败，请稍后重试。");
    } finally {
      setExporting(false);
    }
  }

  return (
    <span className="no-pdf inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleExport}
        disabled={disabled || exporting}
        className={className}
      >
        {exporting ? "正在导出…" : "导出 PDF"}
      </button>
      {error ? (
        <span className="text-xs text-red-600">{error}</span>
      ) : null}
    </span>
  );
}
