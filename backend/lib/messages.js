export const MAX_INTERVIEW_MESSAGES = 60;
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
    content: message.content.trim(),
  }));
}
