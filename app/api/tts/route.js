import { requireUser } from "../../../backend/lib/auth";
import {
  MAX_SPEECH_TEXT_LENGTH,
  normalizeSpeechText,
  resolveSpeechVoice,
  SpeechSynthesisError,
  synthesizeSpeech,
} from "../../../backend/lib/tts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  let body;

  try {
    body = await request.json();
  } catch (error) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const text = normalizeSpeechText(body?.text);

  if (!text) {
    return Response.json({ error: "请输入要朗读的文本。" }, { status: 400 });
  }

  if (text.length > MAX_SPEECH_TEXT_LENGTH) {
    return Response.json(
      { error: `朗读内容过长，请控制在 ${MAX_SPEECH_TEXT_LENGTH} 字以内。` },
      { status: 400 }
    );
  }

  if (!resolveSpeechVoice(body?.language)) {
    return Response.json({ error: "暂不支持该语言的语音朗读。" }, { status: 400 });
  }

  try {
    const result = await synthesizeSpeech({
      text,
      language: body?.language,
      signal: request.signal,
    });

    return new Response(result.audio, {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": "private, no-store",
        "X-Speech-Voice": result.voice,
      },
    });
  } catch (error) {
    if (error instanceof SpeechSynthesisError) {
      if (error.code === "ABORTED") {
        return Response.json({ error: error.message }, { status: 499 });
      }

      if (error.code === "TIMEOUT") {
        console.error("语音合成超时：", error.cause?.message || error.message);
        return Response.json(
          { error: "语音合成超时，请稍后重试。" },
          { status: 504 }
        );
      }

      console.error("语音合成失败：", error.cause?.message || error.message);
    } else {
      console.error("语音合成失败：", error);
    }

    return Response.json(
      { error: "语音合成暂时不可用，请稍后重试。" },
      { status: 502 }
    );
  }
}
