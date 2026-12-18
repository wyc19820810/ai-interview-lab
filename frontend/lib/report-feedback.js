const SECTION_CUES = [
  "主要不足与下一步提升方向",
  "主要不足",
  "下一步提升方向",
  "优点方面",
  "优势方面",
  "优点",
  "不足之处",
  "岗位定位",
  "项目复盘",
  "表达与沟通",
  "性能与稳定性",
  "基础原理",
]
  .filter(Boolean)
  .sort((left, right) => right.length - left.length);

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const SECTION_CUE_SOURCE = SECTION_CUES.map(escapeRegExp).join("|");
const SECTION_BREAK_PATTERN = new RegExp(
  `([。！？；])\\s*(${SECTION_CUE_SOURCE})\\s*：`,
  "g"
);
const SECTION_START_PATTERN = new RegExp(
  `^(${SECTION_CUE_SOURCE})\\s*：`
);
const ITEM_BREAK_PATTERN = /([：:；。！？])\s*(\d+[）)])/g;
const ITEM_LABEL_PATTERN = /(^|\n+)(\d+[）)])([^：\n]{1,24})：/g;

function hasMarkdownFormatting(text) {
  return (
    /\*\*|__|==|`/.test(text) ||
    /\n\s*\n/.test(text) ||
    /^\s{0,3}(?:#{1,6}\s|>\s|[-*+]\s|\d+[.)]\s)/m.test(text)
  );
}

function splitIntoSentences(text) {
  const sentences = [];
  let start = 0;

  for (let index = 0; index < text.length; index += 1) {
    if (!"…。！？".includes(text[index])) {
      continue;
    }

    let end = index + 1;

    while (end < text.length && "”’」』）)]】".includes(text[end])) {
      end += 1;
    }

    sentences.push(text.slice(start, end));
    start = end;
    index = end - 1;
  }

  if (start < text.length) {
    sentences.push(text.slice(start));
  }

  return sentences;
}

function splitLongParagraphs(text) {
  return text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .flatMap((paragraph) => {
      if (paragraph.length <= 260 || paragraph.startsWith("**")) {
        return [paragraph];
      }

      const sentences = splitIntoSentences(paragraph);
      const chunks = [];
      let current = "";

      for (const sentence of sentences) {
        if (current && current.length + sentence.length > 180) {
          chunks.push(current.trim());
          current = sentence;
        } else {
          current += sentence;
        }
      }

      if (current.trim()) {
        chunks.push(current.trim());
      }

      return chunks;
    })
    .join("\n\n");
}

export function formatReportFeedback(value) {
  const text = String(value || "")
    .replace(/\r\n?/g, "\n")
    .trim();

  if (!text) {
    return "";
  }

  if (hasMarkdownFormatting(text)) {
    return text;
  }

  let formatted = text;

  formatted = formatted.replace(SECTION_BREAK_PATTERN, "$1\n\n**$2**：");
  formatted = formatted.replace(SECTION_START_PATTERN, "**$1**：");
  formatted = formatted.replace(ITEM_BREAK_PATTERN, "$1\n\n$2");
  formatted = formatted.replace(ITEM_LABEL_PATTERN, "$1$2**$3**：");
  formatted = formatted.replace(/\n{3,}/g, "\n\n");

  return splitLongParagraphs(formatted);
}
