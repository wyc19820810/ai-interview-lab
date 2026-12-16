import { requireUser } from "../../../lib/auth";

const POSITIONS = ["Web前端工程师", "Python数据工程师"];
const DIFFICULTIES = ["低", "中", "高"];

const DIFFICULTY_RULES = {
  低: "聚焦基础概念，问题简单直接，不涉及复杂场景。",
  中: "聚焦项目应用和常见原理，考察候选人对知识的实际运用。",
  高: "聚焦底层源码、复杂场景处理与性能优化，问题要有深度和挑战性。",
};

export async function POST(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  const apiKey = process.env.DEEPSEEK_API_KEY;

  if (!apiKey) {
    return Response.json(
      { error: "服务端未配置 DEEPSEEK_API_KEY，请在 .env.local 中填写。" },
      { status: 500 }
    );
  }

  let position;
  let difficulty;
  let stressMode;
  let brainTeaser;
  let messages;

  try {
    const body = await request.json();
    position = body.position;
    difficulty = body.difficulty;
    stressMode = body.stressMode;
    brainTeaser = body.brainTeaser;
    messages = body.messages;
  } catch (error) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  if (!POSITIONS.includes(position)) {
    return Response.json({ error: "请选择有效的面试岗位。" }, { status: 400 });
  }

  const candidateName = auth.user.nickname;
  const level = DIFFICULTIES.includes(difficulty) ? difficulty : "中";
  const isStress = stressMode === true;
  const hasBrainTeaser = brainTeaser === true;

  const validMessages =
    Array.isArray(messages) &&
    messages.every(
      (message) =>
        message &&
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
    );

  if (!validMessages) {
    return Response.json({ error: "对话历史格式不正确。" }, { status: 400 });
  }

  const history = messages.map((message) => ({
    role: message.role,
    content: message.content.trim(),
  }));

  const toneRule = isStress
    ? "语气要严厉、挑剔，模拟多位面试官的压力面，不断质疑和追问候选人的回答，指出漏洞。"
    : "语气温和、鼓励，对候选人回答得好的地方给予肯定，再自然地继续追问。";

  const brainTeaserRule = hasBrainTeaser
    ? "在专业问题之外，穿插 1-2 道脑筋急转弯或开放性思维题，考察候选人的应变与创新思维。"
    : "";

  const systemPrompt = [
    `你是一位资深${position}岗位面试官，正在面试候选人「${candidateName}」。`,
    `当前面试难度为「${level}」：${DIFFICULTY_RULES[level]}`,
    toneRule,
    brainTeaserRule,
    "面试开始时，请先简短打招呼（称呼候选人昵称），然后提出第一道专业题。",
    "之后根据候选人的每次回答先简短评价，再进行追问。每次只问一个问题，不要一次提出多个问题。",
    "全程使用中文，围绕岗位相关技能提问，并根据完整对话历史保持上下文连贯。",
  ]
    .filter(Boolean)
    .join("\n");

  const interviewMessages =
    history.length === 0
      ? [{ role: "user", content: "你好，请开始面试。" }]
      : history;

  try {
    const response = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: systemPrompt },
          ...interviewMessages,
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        { error: data?.error?.message || "调用 DeepSeek 接口失败。" },
        { status: response.status }
      );
    }

    const reply = data?.choices?.[0]?.message?.content;

    if (!reply) {
      return Response.json({ error: "DeepSeek 未返回有效回复。" }, { status: 502 });
    }

    return Response.json({ reply });
  } catch (error) {
    return Response.json({ error: "调用 DeepSeek 接口时出错。" }, { status: 500 });
  }
}
