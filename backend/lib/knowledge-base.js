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

  return chunks;
}

function tokenize(value) {
  const normalized = String(value || "")
    .normalize("NFKC")
    .toLowerCase();
  const tokens = new Set();
  const words = normalized.match(/[a-z0-9]+|[\u4e00-\u9fff]+/g) || [];

  for (const word of words) {
    if (/^[\u4e00-\u9fff]+$/.test(word)) {
      if (word.length === 1) {
        tokens.add(word);
      }

      for (let index = 0; index < word.length - 1; index += 1) {
        tokens.add(word.slice(index, index + 2));
      }
    } else if (word.length > 1) {
      tokens.add(word);
    }
  }

  return tokens;
}

function scoreChunk(chunk, queryTokens) {
  const titleTokens = tokenize(chunk.title);
  const contentTokens = tokenize(chunk.content);
  let score = 0;

  for (const token of queryTokens) {
    if (titleTokens.has(token)) {
      score += 2;
    }

    if (contentTokens.has(token)) {
      score += 1;
    }
  }

  return score;
}

function selectChunks(chunks, queryTokens) {
  const ranked = chunks
    .map((chunk) => ({ chunk, score: scoreChunk(chunk, queryTokens) }))
    .sort((left, right) => right.score - left.score);
  const directionChunks = ranked
    .filter((item) => item.chunk.kind === "direction")
    .slice(0, MAX_DIRECTION_CHUNKS);
  const sharedChunks = ranked
    .filter((item) => item.chunk.kind === "shared")
    .slice(0, MAX_SHARED_CHUNKS);

  return [...directionChunks, ...sharedChunks].map((item) => item.chunk);
}

export async function getKnowledgeBasePromptContext({
  position,
  messages,
}) {
  const normalizedPosition = normalizePosition(position);
  const chunks = loadKnowledgeBaseChunks(normalizedPosition);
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
    chunks: selectChunks(chunks, tokenize(queryText)),
  };
}

const MODE_INSTRUCTIONS = Object.freeze({
  interview:
    "以下为本地知识库中与岗位和当前对话相关的参考资料，用于设计面试问题、追问和判断回答深度。可参考核心技术栈、常见考点和优秀回答要点，但不要逐字照读，不要把示例回答当成候选人的经历，不要向候选人透露知识库或检索过程。",
  report:
    "以下为本地知识库中的岗位评估参考资料。只把它作为评分尺度与改进建议的依据，不能因为知识库内容给候选人额外加分，也不能改变对其真实回答的评价；不要向候选人透露知识库内容。",
  plan:
    "以下为本地知识库中的学习和回答范例参考。用于制定更有针对性的学习路径和练习建议，但不要虚构候选人经历，也不要整段照抄示例回答。",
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
