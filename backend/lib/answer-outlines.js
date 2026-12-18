import { requestDeepSeek } from "./deepseek";

const MAX_OUTLINE_LENGTH = 4000;
const BATCH_SIZE = 6;

const SYSTEM_PROMPT = [
  "你是一名严谨的面试辅导老师，要根据一场模拟面试的岗位、难度和对话情况，为面试官的问题编写供候选人参考的“答题思路”。",
  "输入是一个 JSON 对象，包含 position、difficulty 和 items；每个 item 含 id、interviewerMessage（面试官的完整消息）和 previousUserAnswer（候选人的上一轮回答，可能为空）。",
  "请为每个 item 中面试官最后提出的那个问题生成 3-6 条要点式的答题思路，说明回答这个问题应该覆盖的核心角度、关键步骤、边界与权衡，不需要给出逐字稿或精确标准答案。",
  "只针对最后提出的问题；如果消息里有问候、评价或铺垫，请忽略这些非问题内容。",
  "项目经历或行为题请用 STAR 结构提示组织答案；技术题提示核心概念、机制、步骤、边界与权衡；场景题提示先澄清约束再给方案与验证。",
  "不要编造候选人的个人经历。如果题目需要结合候选人的项目，请写“结合你真实做过的项目举例”。",
  "答题思路必须使用与面试官问题相同的语言输出：中文问题用中文，英文问题用英文。",
  "如果某条消息中没有明确的问题，outline 返回空字符串。",
  "只输出一个合法 JSON 对象，不要输出 Markdown 代码块或任何额外文字，格式为：{\"items\":[{\"id\":0,\"outline\":\"...\"}]}。",
].join("\n");

function normalizeOutline(value) {
  return String(value || "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, MAX_OUTLINE_LENGTH);
}

export function parseAnswerOutlineResponse(content) {
  let text = String(content || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  if (!text) {
    return new Map();
  }

  let data;

  try {
    data = JSON.parse(text);
  } catch (error) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");

    if (start < 0 || end <= start) {
      return new Map();
    }

    try {
      data = JSON.parse(text.slice(start, end + 1));
    } catch (nestedError) {
      return new Map();
    }
  }

  const rawItems = Array.isArray(data?.items)
    ? data.items
    : data?.items && typeof data.items === "object"
      ? Object.entries(data.items).map(([id, outline]) => ({ id, outline }))
      : Array.isArray(data?.outlines)
        ? data.outlines
        : [];
  const outlines = new Map();

  rawItems.forEach((item, index) => {
    const numericId = Number(item?.id);
    const id = Number.isInteger(numericId) ? numericId : index;
    const outline = normalizeOutline(
      item?.outline ?? item?.answerOutline ?? item?.answer ?? item?.content
    );

    if (outline) {
      outlines.set(id, outline);
    }
  });

  return outlines;
}

export async function generateAnswerOutlines({
  position = "",
  difficulty = "",
  targets = [],
  request = requestDeepSeek,
}) {
  const outlines = new Map();

  if (!Array.isArray(targets) || targets.length === 0) {
    return { outlines, error: "" };
  }

  let errorMessage = "";

  for (let offset = 0; offset < targets.length; offset += BATCH_SIZE) {
    const batch = targets.slice(offset, offset + BATCH_SIZE);
    const payload = {
      position,
      difficulty,
      items: batch.map((target) => ({
        id: target.id,
        interviewerMessage: target.message,
        previousUserAnswer: target.previousUser || "",
      })),
    };

    let response;

    try {
      response = await request({
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify(payload) },
        ],
        jsonMode: true,
      });
    } catch (error) {
      errorMessage =
        error?.message || "生成答题思路失败，请稍后再试。";
      break;
    }

    if (!response?.ok) {
      errorMessage =
        response?.error || "生成答题思路失败，请稍后再试。";
      break;
    }

    const parsed = parseAnswerOutlineResponse(response.content);
    let found = 0;

    for (const target of batch) {
      const outline = parsed.get(target.id);

      if (outline) {
        outlines.set(target.id, outline);
        found += 1;
      }
    }

    if (found < batch.length && !errorMessage) {
      errorMessage = "部分题目未能生成答题思路，请稍后再试。";
    }
  }

  return { outlines, error: errorMessage };
}
