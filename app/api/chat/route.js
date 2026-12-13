const POSITIONS = ["Web前端工程师", "Python数据工程师"];

export async function POST(request) {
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

  const systemPrompt = [
    `你是一位专业、严谨的计算机技术面试官，正在面试一名${position}岗位候选人。`,
    "面试开始时，请先简短打招呼并介绍面试岗位，然后直接提出一道简单的专业题。",
    "之后根据候选人的每次回答先简短评价：回答得好就给予肯定；回答不好、有错误或遗漏时，指出关键问题并进行深度追问。",
    "每次只问一个问题，不要一次提出多个问题，也不要一次性输出整套试题。",
    "全程使用中文，围绕岗位相关技能提问，并根据完整对话历史保持上下文连贯。",
  ].join("\n");

  const interviewMessages =
    history.length === 0
      ? [
          {
            role: "user",
            content: "现在请开始面试，先简短打招呼，再提出第一道简单的专业问题。",
          },
        ]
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
