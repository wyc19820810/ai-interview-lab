const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";
const DEEPSEEK_MODEL = "deepseek-chat";
const DEEPSEEK_TIMEOUT_MS = 60_000;

export async function requestDeepSeek({ messages, jsonMode = false }) {
  const apiKey = process.env.DEEPSEEK_API_KEY;

  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      error: "服务端未配置 DEEPSEEK_API_KEY，请在 .env.local 中填写。",
    };
  }

  let response;

  try {
    response = await fetch(DEEPSEEK_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(DEEPSEEK_TIMEOUT_MS),
    });
  } catch (error) {
    console.error("调用 DeepSeek 接口失败：", error);
    const timedOut =
      error?.name === "TimeoutError" || error?.name === "AbortError";

    return {
      ok: false,
      status: timedOut ? 504 : 502,
      error: timedOut
        ? "调用 DeepSeek 接口超时，请稍后再试。"
        : "调用 DeepSeek 接口失败，请稍后再试。",
    };
  }

  let data;

  try {
    data = await response.json();
  } catch (error) {
    console.error("解析 DeepSeek 响应失败：", error);
    return {
      ok: false,
      status: 502,
      error: "调用 DeepSeek 接口失败，请稍后再试。",
    };
  }

  if (!response.ok) {
    console.error(
      "DeepSeek 接口返回错误：",
      response.status,
      data?.error?.message || ""
    );
    return {
      ok: false,
      status: 502,
      error: "调用 DeepSeek 接口失败，请稍后再试。",
    };
  }

  const content = data?.choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    return {
      ok: false,
      status: 502,
      error: "DeepSeek 未返回有效内容，请重试。",
    };
  }

  return { ok: true, content: content.trim() };
}
