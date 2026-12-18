const PREAMBLE_PATTERN =
  /(?:你好|您好|嗨|哈喽|早上好|上午好|下午好|晚上好|很高兴|认识你|认识您|聊一聊|聊起|聊聊|打个招呼|面试官|简历我看了|先别紧张|直接开问|收到的回复|连续两次|误触|手误|发错|没关系|没有关系|重新开始|重新进入正题|换个更聚焦|回到刚才|这个回答|我猜你.*(?:输入|发错)|别硬凑|压力会比较大|问题开始|开始吧)/i;

export function extractQuestionText(value) {
  if (typeof value !== "string") {
    return "";
  }

  const normalized = value.normalize("NFC").replace(/\r\n?/g, "\n").trim();

  if (!normalized) {
    return "";
  }

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  if (paragraphs.length <= 1) {
    return normalized;
  }

  let questionIndex = 0;

  while (
    questionIndex < paragraphs.length - 1 &&
    PREAMBLE_PATTERN.test(paragraphs[questionIndex])
  ) {
    questionIndex += 1;
  }

  return paragraphs.slice(questionIndex).join("\n\n");
}
