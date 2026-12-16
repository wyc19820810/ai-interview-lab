import { requireUser } from "../../../lib/auth";

const POSITIONS = ["Web前端工程师", "Python数据工程师"];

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
  let messages;

  try {
    const body = await request.json();
    position = body.position;
    messages = body.messages;
  } catch (error) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  if (!POSITIONS.includes(position)) {
    return Response.json({ error: "请选择有效的面试岗位。" }, { status: 400 });
  }

  const validMessages =
    Array.isArray(messages) &&
    messages.length > 0 &&
    messages.every(
      (message) =>
        message &&
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
    );

  if (!validMessages) {
    return Response.json({ error: "对话历史为空，无法生成提升方案。" }, { status: 400 });
  }

  const history = messages.map((message) => ({
    role: message.role,
    content: message.content.trim(),
  }));

  const systemPrompt = [
    `你是一位资深${position}岗位面试官兼职业导师，面试已经结束。`,
    "请你根据候选人在本次面试中的真实表现，生成一份个性化的提升方案。",
    "要求：",
    "1. 先指出候选人本次面试中暴露的 2-3 个核心薄弱点（结合具体回答，不要空泛）；",
    "2. 针对每个薄弱点给出可执行的学习路径：推荐知识点、练习方向、可操作的下一步行动；",
    "3. 给出 1-2 条鼓励性的总结，帮助候选人建立信心；",
    "4. 全程使用中文，结构清晰，使用小标题和要点列表，便于阅读；",
    "5. 直接返回方案正文，不要输出任何前后解释，不要用 markdown 代码块包裹整体内容。",
  ].join("\n");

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
          {
            role: "user",
            content: `以下是完整面试记录（JSON 格式）：\n${JSON.stringify(history)}`,
          },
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

    const plan = data?.choices?.[0]?.message?.content;

    if (!plan || !plan.trim()) {
      return Response.json({ error: "未生成有效的提升方案，请重试。" }, { status: 502 });
    }

    return Response.json({ plan: plan.trim() });
  } catch (error) {
    return Response.json({ error: "生成提升方案时出错。" }, { status: 500 });
  }
}
