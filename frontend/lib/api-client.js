const DEFAULT_TIMEOUT_MS = 75_000;

export async function requestJson(
  url,
  {
    method = "GET",
    body,
    errorMessage = "请求失败，请稍后再试。",
    timeoutMs = DEFAULT_TIMEOUT_MS,
    cache,
  } = {}
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const isFormData =
      typeof FormData !== "undefined" && body instanceof FormData;
    let response;

    try {
      response = await fetch(url, {
        method,
        headers:
          body === undefined || isFormData
            ? undefined
            : { "Content-Type": "application/json" },
        body:
          body === undefined
            ? undefined
            : isFormData
              ? body
              : JSON.stringify(body),
        cache,
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error("请求超时，请稍后再试。");
      }

      throw new Error("网络错误，请确认服务已启动后重试。");
    }

    let text;

    try {
      text = await response.text();
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error("请求超时，请稍后再试。");
      }

      throw new Error("读取服务端响应失败，请稍后再试。");
    }

    let data = null;

    if (text) {
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = null;
      }
    }

    if (!response.ok) {
      const serverMessage =
        typeof data?.error === "string" ? data.error.trim() : "";
      const error = new Error(serverMessage || errorMessage);
      error.status = response.status;
      throw error;
    }

    if (data === null) {
      throw new Error("服务端返回格式异常，请稍后再试。");
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
}
