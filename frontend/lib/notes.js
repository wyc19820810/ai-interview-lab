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
