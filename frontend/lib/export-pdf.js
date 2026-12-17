function safeFileName(value) {
  const cleaned = String(value || "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .trim()
    .slice(0, 120);

  return cleaned || "export";
}

export async function exportElementToPdf(element, baseFileName) {
  if (!element) {
    throw new Error("没有可导出的内容。");
  }

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = await html2canvas(element, {
    backgroundColor: "#ffffff",
    scale: Math.min(2, Math.max(1.25, window.devicePixelRatio || 1)),
    useCORS: true,
    logging: false,
    ignoreElements: (node) => {
      if (!node?.classList || typeof node.classList.contains !== "function") {
        return false;
      }

      return (
        node.classList.contains("no-pdf") ||
        node.classList.contains("ql-toolbar") ||
        node.classList.contains("ql-tooltip")
      );
    },
  });

  if (!canvas.width || !canvas.height) {
    throw new Error("导出内容为空，请稍后重试。");
  }

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - margin * 2;
  const pxPerMm = canvas.width / contentWidth;
  const pageSliceHeight = Math.max(1, Math.floor(contentHeight * pxPerMm));
  let offset = 0;
  let pageIndex = 0;

  while (offset < canvas.height) {
    const sliceHeight = Math.min(pageSliceHeight, canvas.height - offset);
    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeight;
    const context = pageCanvas.getContext("2d");

    if (!context) {
      throw new Error("浏览器无法创建 PDF 画布。");
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    context.drawImage(
      canvas,
      0,
      offset,
      canvas.width,
      sliceHeight,
      0,
      0,
      canvas.width,
      sliceHeight
    );

    if (pageIndex > 0) {
      pdf.addPage();
    }

    pdf.addImage(
      pageCanvas.toDataURL("image/jpeg", 0.94),
      "JPEG",
      margin,
      margin,
      contentWidth,
      sliceHeight / pxPerMm,
      undefined,
      "FAST"
    );

    offset += sliceHeight;
    pageIndex += 1;
  }

  const title = safeFileName(baseFileName);
  pdf.setProperties({ title });
  pdf.save(`${title}.pdf`);
}
