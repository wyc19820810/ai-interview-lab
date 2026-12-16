export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// 把心得弹窗里的纯文本转成安全的富文本 HTML
export function plainToHtml(text) {
  const escaped = escapeHtml(text).replace(/\n/g, "<br>");
  return `<p>${escaped || "<br>"}</p>`;
}

// 每条星标笔记在富文本里渲染为一个带 data-note-id 的块，便于后续定位更新
export function buildNoteBlock(note) {
  return (
    `<div class="note-block" data-note-id="${escapeHtml(note.id)}">` +
    `<h3>${escapeHtml(note.question)}</h3>` +
    `<div class="note-content">${note.content || "<p><br></p>"}</div>` +
    `</div>`
  );
}

// 用 DOM 定位笔记块，避免正则无法处理嵌套 div 或把内容中的 $ 当成替换模式
export function updateNoteBlock(html, id, contentHtml) {
  if (typeof DOMParser === "undefined") {
    return html;
  }

  const parser = new DOMParser();
  const documentNode = parser.parseFromString(html, "text/html");
  const block = Array.from(
    documentNode.body.querySelectorAll(".note-block")
  ).find((item) => item.getAttribute("data-note-id") === id);
  const content = block?.querySelector(".note-content");

  if (!content) {
    return html;
  }

  content.innerHTML = contentHtml || "<p><br></p>";
  return documentNode.body.innerHTML;
}
