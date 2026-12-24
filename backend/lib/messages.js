export const MAX_INTERVIEW_MESSAGES = 500;
export const MAX_MESSAGE_CHARACTERS = 4000;
export const MAX_HISTORY_CHARACTERS = 60000;

export function validateInterviewMessages(
  messages,
  { allowEmpty = false, emptyMessage = "对话历史为空。" } = {}
) {
  if (!Array.isArray(messages)) {
    return "对话历史格式不正确。";
  }

  if (messages.length === 0) {
    return allowEmpty ? "" : emptyMessage;
  }

  if (messages.length > MAX_INTERVIEW_MESSAGES) {
    return "对话历史过长，请精简后重试。";
  }

  let totalCharacters = 0;

  for (const message of messages) {
    if (
      !message ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string"
    ) {
      return "对话历史格式不正确。";
    }

    const content = message.content.trim();

    if (!content) {
      return "对话历史格式不正确。";
    }

    if (content.length > MAX_MESSAGE_CHARACTERS) {
      return "单条对话内容过长，请精简后重试。";
    }

    totalCharacters += content.length;

    if (totalCharacters > MAX_HISTORY_CHARACTERS) {
      return "对话历史过长，请精简后重试。";
    }
  }

  return "";
}

export function normalizeInterviewMessages(messages) {
  return messages.map((message) => ({
    role: message.role,
    content:
      message.role === "assistant"
        ? normalizeInterviewReply(message.content)
        : message.content.trim(),
  }));
}

export const BRAIN_TEASER_ANNOUNCEMENT = "接下来是一道脑洞题";

function normalizeBrainTeaserMatchText(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export function formatChineseBrainTeaserReply(content, brainCandidates = []) {
  const reply = normalizeInterviewReply(content).trim();

  if (!reply) {
    return null;
  }

  const candidates = (Array.isArray(brainCandidates) ? brainCandidates : [])
    .map((item) => String(item?.question || "").trim())
    .filter(Boolean)
    .sort((left, right) => right.length - left.length);
  const normalizedReply = normalizeBrainTeaserMatchText(reply);
  const matchedStem = candidates.find(
    (question) => normalizedReply.includes(normalizeBrainTeaserMatchText(question))
  );

  if (!matchedStem) {
    return null;
  }

  if (/(?:接下来|下面)[^。！？\n]{0,12}脑洞题/.test(reply)) {
    return reply;
  }

  return `${BRAIN_TEASER_ANNOUNCEMENT}：${matchedStem}`;
}

// Interview bubbles render plain text, so Markdown bold markers must not leak
// into the candidate-facing reply. Keep code spans and fenced blocks untouched
// (for example `**kwargs`, `2 ** 3`, or `src/**/*`).
export function normalizeInterviewReply(content) {
  const text = typeof content === "string" ? content : "";

  if (!text.includes("**")) {
    return text;
  }

  return text
    .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
    .map((segment, index) => {
      if (index % 2 === 1) {
        return segment;
      }

      return segment.replace(
        /(?<![\w*])\*\*([^*\n]*?[A-Za-z\u4e00-\u9fff][^*\n]*?)\*\*(?![\w*])/g,
        "$1"
      );
    })
    .join("");
}
