import { requireUser } from "../lib/auth";
import { generateResumeFromSource } from "../lib/resume-generator";

function noStoreJson(data, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return Response.json(data, { ...init, headers });
}

export async function POST(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  let body;

  try {
    body = await request.json();
  } catch (error) {
    return noStoreJson(
      { error: "请求内容格式不正确。" },
      { status: 400 }
    );
  }

  try {
    const result = await generateResumeFromSource(body?.source);

    if (!result.ok) {
      return noStoreJson({ error: result.error }, { status: result.status });
    }

    return noStoreJson({ text: result.text });
  } catch (error) {
    console.error("AI 生成简历失败：", error);
    return noStoreJson(
      { error: "AI 生成简历失败，请稍后再试。" },
      { status: 503 }
    );
  }
}
