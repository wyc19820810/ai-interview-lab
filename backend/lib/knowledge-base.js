import { readFileSync } from "node:fs";
import path from "node:path";
import { normalizePosition } from "../../shared/interview-config.js";

const KNOWLEDGE_BASE_DIR = path.join(
  process.cwd(),
  "backend",
  "data",
  "knowledge-base"
);

const KNOWLEDGE_BASE_SOURCES = Object.freeze({
  "Web前端工程师": [
    {
      file: "web-frontend.md",
      label: "Web前端知识库",
      kind: "direction",
    },
    {
      file: "shared-behavior.md",
      label: "共享行为面知识库",
      kind: "shared",
    },
  ],
  "Python算法工程师": [
    {
      file: "python-algorithm.md",
      label: "Python算法知识库",
      kind: "direction",
    },
    {
      file: "shared-behavior.md",
      label: "共享行为面知识库",
      kind: "shared",
    },
  ],
});

const MAX_CHUNK_CHARACTERS = 1200;
const MAX_DIRECTION_CHUNKS = 2;
const MAX_SHARED_CHUNKS = 2;
const MAX_DIRECTION_BANK_CHUNKS = 3;
const MAX_BRAIN_TEASER_BANK_CHUNKS = 1;

const QUESTION_BANK_DIR = path.join(
  process.cwd(),
  "backend",
  "data",
  "question-banks"
);

const QUESTION_BANK_META = Object.freeze({
  frontend: { label: "前端面试题库" },
  python: { label: "Python 面试题库" },
  brainteaser: { label: "脑洞题库" },
});

const POSITION_QUESTION_BANK = Object.freeze({
  "Web前端工程师": "frontend",
  "Python算法工程师": "python",
});

// 面试问题里经常出现“什么、怎么、区别、有什、么区”等提问套话。
// 这些二元组几乎命中每一条题库标题，会把真正考查的技术名词挤出前几名，
// 因此只在检索分词时过滤掉；题干、答案和用于展示的标题保持原样。
const QUERY_STOP_TOKENS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "to", "of", "and",
  "or", "in", "on", "for", "with", "vs", "what", "how", "why", "which",
  "when", "where", "who", "please", "explain", "difference", "between",
  "can", "could", "you", "do", "does", "did", "it", "this", "that",
  "有什", "什么", "么区", "区别", "别的", "有哪", "哪些", "哪个", "怎么",
  "么样", "怎样", "如何", "为何", "为什", "么是", "是否", "可以", "能够",
  "一下", "说说", "谈谈", "介绍", "不同", "联系", "比较", "具体", "主要",
  "通常", "一般", "常见", "相关", "我们", "你们", "他们", "这个", "那个",
  "以及", "或者", "还是", "一个", "两个", "关于", "对于", "进行", "需要",
  "应该", "可能", "知道", "理解", "告诉", "简单", "详细", "举例", "说明",
]);

// 题库 JSON 的题干保留了一些原 Word 文档中的 Markdown 转义，例如
// “\*\*init\*\*”。只清洗题干中的格式符号；参考答案里的乘号、指针和
// Python 的 *args / **kwargs 是代码语义，不能一起删除。
export function cleanQuestionText(value) {
  return String(value || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/\\([*`])/g, "$1")
    .replace(/[*`]+/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\s*\n\s*/g, " ")
    .trim();
}

const questionBankCache = new Map();
const tokenCache = new WeakMap();

function buildQuestionBankChunks(bank) {
  if (questionBankCache.has(bank)) {
    return questionBankCache.get(bank);
  }

  const meta = QUESTION_BANK_META[bank];

  if (!meta) {
    return [];
  }

  const filePath = path.join(QUESTION_BANK_DIR, `${bank}.json`);
  const payload = JSON.parse(readFileSync(filePath, "utf8"));
  const questions = Array.isArray(payload.questions) ? payload.questions : [];
  const chunks = questions
    .map((item, index) => {
      const title = cleanQuestionText(item?.question);
      const answer = typeof item?.answer === "string" ? item.answer.trim() : "";
      const scoring =
        typeof item?.scoring === "string" ? item.scoring.trim() : "";
      const metadata = [item?.section, item?.category, item?.difficulty]
        .map((value) => (typeof value === "string" ? value.trim() : ""))
        .filter(Boolean);
      const content = [
        metadata.length > 0 ? `考察信息：${metadata.join(" · ")}` : "",
        answer ? `参考答案要点：\n${answer}` : "",
        scoring ? `评分标准：\n${scoring}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      return {
        id: `question-bank:${bank}:${item?.order ?? index}`,
        bank,
        title,
        content: content.slice(0, MAX_CHUNK_CHARACTERS),
        source: [meta.label, item?.section, item?.category, item?.difficulty]
          .filter((value) => typeof value === "string" && value.trim())
          .join(" · "),
        kind: "question-bank",
      };
    })
    .filter((chunk) => chunk.title && chunk.content);

  questionBankCache.set(bank, chunks);
  return chunks;
}

export function loadQuestionBankChunks(position) {
  const directionBank =
    POSITION_QUESTION_BANK[normalizePosition(position)] || "";
  const banks = directionBank
    ? [directionBank, "brainteaser"]
    : ["frontend", "python", "brainteaser"];

  return banks.flatMap((bank) => buildQuestionBankChunks(bank));
}

function parseChunks(content, source) {
  const chunks = [];
  let current = null;

  for (const line of content.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      if (current) {
        chunks.push(current);
      }

      current = { title: line.slice(3).trim(), lines: [] };
      continue;
    }

    if (current) {
      current.lines.push(line);
    }
  }

  if (current) {
    chunks.push(current);
  }

  return chunks
    .map((chunk) => ({
      title: chunk.title,
      content: chunk.lines.join("\n").trim(),
      source: source.label,
      kind: source.kind,
    }))
    .filter((chunk) => chunk.title && chunk.content)
    .map((chunk) => ({
      ...chunk,
      content: chunk.content.slice(0, MAX_CHUNK_CHARACTERS),
    }));
}

export function getKnowledgeBaseSources(position) {
  return (
    KNOWLEDGE_BASE_SOURCES[normalizePosition(position)] || []
  );
}

export function loadKnowledgeBaseChunks(position) {
  const chunks = [];

  for (const source of getKnowledgeBaseSources(position)) {
    const filePath = path.join(KNOWLEDGE_BASE_DIR, source.file);
    const content = readFileSync(filePath, "utf8");
    chunks.push(...parseChunks(content, source));
  }

  chunks.push(...loadQuestionBankChunks(position));
  return chunks;
}

function tokenize(value) {
  const normalized = String(value || "")
    .normalize("NFKC")
    .toLowerCase();
  const tokens = new Set();
  // 将 Python3 / ES6 / HTTP2 拆成字母与数字，避免“Python”查不到“Python3”。
  const words = normalized.match(/[a-z]+|\d+|[\u4e00-\u9fff]+/g) || [];

  for (const word of words) {
    if (/^[\u4e00-\u9fff]+$/.test(word)) {
      for (let index = 0; index < word.length - 1; index += 1) {
        const token = word.slice(index, index + 2);
        if (!QUERY_STOP_TOKENS.has(token)) {
          tokens.add(token);
        }
      }
    } else if (word.length > 1 && !QUERY_STOP_TOKENS.has(word)) {
      tokens.add(word);
    }
  }

  return tokens;
}

function getChunkTokens(chunk) {
  if (!tokenCache.has(chunk)) {
    tokenCache.set(chunk, {
      titleTokens: tokenize(chunk.title),
      contentTokens: tokenize(chunk.content),
    });
  }

  return tokenCache.get(chunk);
}

function scoreChunk(chunk, queryTokens, documentFrequency, totalDocuments) {
  const { titleTokens, contentTokens } = getChunkTokens(chunk);
  let score = 0;

  for (const token of queryTokens) {
    const idf =
      Math.log(
        (totalDocuments + 1) /
          ((documentFrequency.get(token) || 0) + 1)
      ) + 1;

    if (titleTokens.has(token)) {
      score += 3 * idf;
    } else if (contentTokens.has(token)) {
      score += idf;
    }
  }

  return score;
}

function selectChunks(
  chunks,
  queryTokens,
  directionBank,
  { includeBrainTeaser = false } = {}
) {
  const documentFrequency = new Map();

  for (const chunk of chunks) {
    const { titleTokens, contentTokens } = getChunkTokens(chunk);
    const allTokens = new Set([...titleTokens, ...contentTokens]);

    for (const token of allTokens) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  }

  const ranked = chunks
    .map((chunk) => ({
      chunk,
      score: scoreChunk(
        chunk,
        queryTokens,
        documentFrequency,
        chunks.length
      ),
    }))
    .sort((left, right) => right.score - left.score);
  const directionChunks = ranked
    .filter((item) => item.chunk.kind === "direction")
    .slice(0, MAX_DIRECTION_CHUNKS);
  const sharedChunks = ranked
    .filter((item) => item.chunk.kind === "shared")
    .slice(0, MAX_SHARED_CHUNKS);
  const directionBankChunks = ranked
    .filter(
      (item) =>
        item.score > 0 &&
        item.chunk.kind === "question-bank" &&
        item.chunk.bank === directionBank
    )
    .slice(0, MAX_DIRECTION_BANK_CHUNKS);
  const brainTeaserBankChunks = ranked
    .filter(
      (item) =>
        item.score > 0 &&
        item.chunk.kind === "question-bank" &&
        item.chunk.bank === "brainteaser" &&
        includeBrainTeaser
    )
    .slice(0, MAX_BRAIN_TEASER_BANK_CHUNKS);

  return [
    ...directionChunks,
    ...sharedChunks,
    ...directionBankChunks,
    ...brainTeaserBankChunks,
  ].map((item) => item.chunk);
}

export async function getKnowledgeBasePromptContext({
  position,
  messages,
  brainTeaser = false,
}) {
  const normalizedPosition = normalizePosition(position);
  const chunks = loadKnowledgeBaseChunks(normalizedPosition);
  const directionBank = POSITION_QUESTION_BANK[normalizedPosition] || "";
  const history = Array.isArray(messages) ? messages.slice(-6) : [];
  const historyText = history
    .map((message) => message?.content || "")
    .join(" ");
  const queryText = `${normalizedPosition} ${
    historyText ||
    "核心技术栈 常见面试考点 优秀回答范例 项目经历 场景题 行为题 评估关注点"
  }`;

  return {
    position: normalizedPosition,
    chunks: selectChunks(
      chunks,
      tokenize(queryText),
      directionBank,
      { includeBrainTeaser: brainTeaser === true }
    ),
  };
}

const MODE_INSTRUCTIONS = Object.freeze({
  interview:
    "以下为本地知识库（含岗位资料、共享行为面和岗位方向题库）中与岗位和当前对话相关的参考资料，用于设计面试问题、追问和判断回答深度。可参考核心技术栈、常见考点、参考要点与评分标准，但不要逐字照读，不要把示例回答或题库答案当成候选人的经历，不要向候选人透露知识库或检索过程。题库参考答案只作考察参考，不要求候选人逐字复述；只有本场已开启脑洞题模式时，才能主动穿插脑洞题，否则检索到脑洞题也不代表需要改变面试模式。",
  report:
    "以下为本地知识库中的岗位评估参考资料，其中可能包含题库的参考要点与评分标准。只把它作为评分尺度与改进建议的依据，不能因为知识库内容给候选人额外加分，也不能改变对其真实回答的评价；不要向候选人透露知识库内容。",
  plan:
    "以下为本地知识库中的学习资料、题库参考答案与评分标准参考。用于制定更有针对性的学习路径和练习建议，但不要虚构候选人经历，也不要整段照抄示例回答或题库答案。",
});

export function buildKnowledgeBasePrompt(
  context,
  { mode = "interview" } = {}
) {
  const chunks = Array.isArray(context?.chunks) ? context.chunks : [];

  if (chunks.length === 0) {
    return [];
  }

  const instruction =
    MODE_INSTRUCTIONS[mode] || MODE_INSTRUCTIONS.interview;

  return [
    instruction,
    ...chunks.map(
      (chunk) => `### ${chunk.title}（${chunk.source}）\n${chunk.content}`
    ),
  ];
}
