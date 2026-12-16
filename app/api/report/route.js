import { requireUser } from "../../../lib/auth";

const POSITIONS = ["Web前端工程师", "Python数据工程师"];

function clampScore(value) {
  const score = Number(value);

  if (!Number.isFinite(score)) {
    return null;
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

function parseReport(text) {
  const cleaned = String(text).replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1 || end < start) {
    return null;
  }

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch (error) {
    return null;
  }
}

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
    return Response.json({ error: "对话历史为空，无法生成报告。" }, { status: 400 });
  }

  const history = messages.map((message) => ({
    role: message.role,
    content: message.content.trim(),
  }));

  const systemPrompt = [
    `你是一位资深${position}岗位面试官，现在面试已经结束，请你根据完整面试记录为候选人打分。`,
    "打分维度共 5 个，每个维度都是 0-100 的整数：",
    "- knowledge：专业知识水平",
    "- experience：专业技能经验",
    "- communication：语言表达与沟通",
    "- logic：逻辑思维",
    "- match：岗位适配度",
    "totalScore 为综合得分，按 knowledge 占 30%、experience 占 30%、communication 占 15%、logic 占 15%、match 占 10% 计算，结果保留 1 位小数。",
    "feedback 为一段详细、具体、可执行的中文改进建议，结合候选人的真实回答，指出优点、不足和下一步提升方向。",
    "严格只返回一个 JSON 对象，不要输出任何解释文字，不要使用 markdown 代码块。",
    'JSON 结构必须是：{"knowledge": 数字, "experience": 数字, "communication": 数字, "logic": 数字, "match": 数字, "totalScore": 数字, "feedback": "字符串"}',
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
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `以下是我与候选人的完整面试记录（JSON 格式）：\n${JSON.stringify(history)}`,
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

    const content = data?.choices?.[0]?.message?.content;
    const parsed = parseReport(content);

    if (!parsed) {
      return Response.json({ error: "评分结果解析失败，请重试。" }, { status: 502 });
    }

    const knowledge = clampScore(parsed.knowledge);
    const experience = clampScore(parsed.experience);
    const communication = clampScore(parsed.communication);
    const logic = clampScore(parsed.logic);
    const match = clampScore(parsed.match);
    const feedback = typeof parsed.feedback === "string" ? parsed.feedback.trim() : "";

    if (
      knowledge === null ||
      experience === null ||
      communication === null ||
      logic === null ||
      match === null ||
      !feedback
    ) {
      return Response.json({ error: "评分结果格式不正确，请重试。" }, { status: 502 });
    }

    const totalScore =
      Math.round(
        (knowledge * 0.3 +
          experience * 0.3 +
          communication * 0.15 +
          logic * 0.15 +
          match * 0.1) *
          10
      ) / 10;

    return Response.json({
      knowledge,
      experience,
      communication,
      logic,
      match,
      totalScore,
      feedback,
    });
  } catch (error) {
    return Response.json({ error: "生成面试报告时出错。" }, { status: 500 });
  }
}
