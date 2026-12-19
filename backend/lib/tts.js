import { EdgeTTS } from "@andresaya/edge-tts";

// 微软 Edge 在线“朗读”神经语音：普通话默认使用沉稳的男声云扬，英文使用男声 Andrew。
const DEFAULT_VOICE_ZH = "zh-CN-YunyangNeural";
const DEFAULT_VOICE_EN = "en-US-AndrewNeural";
const VOICE_NAME_PATTERN = /^[A-Za-z]{2,3}-[A-Za-z0-9-]+Neural$/;

export const MAX_SPEECH_TEXT_LENGTH = 4000;
const SYNTHESIS_TIMEOUT_MS = 15_000;

function normalizeConfiguredVoice(value, fallback) {
  const candidate = typeof value === "string" ? value.trim() : "";

  if (candidate && VOICE_NAME_PATTERN.test(candidate)) {
    return candidate;
  }

  return fallback;
}

/**
 * 只允许项目支持的两种面试语言，并始终由服务端决定具体音色。
 */
export function resolveSpeechVoice(language) {
  const normalized =
    typeof language === "string" ? language.trim().toLowerCase() : "";

  if (!normalized || normalized === "zh" || normalized.startsWith("zh-")) {
    return {
      language: "zh-CN",
      voice: normalizeConfiguredVoice(
        process.env.TTS_VOICE_ZH,
        DEFAULT_VOICE_ZH
      ),
    };
  }

  if (normalized === "en" || normalized.startsWith("en-")) {
    return {
      language: "en-US",
      voice: normalizeConfiguredVoice(
        process.env.TTS_VOICE_EN,
        DEFAULT_VOICE_EN
      ),
    };
  }

  return null;
}

/**
 * 清理不能朗读的控制字符并规范空白；XML 特殊字符由 TTS 客户端负责转义。
 */
export function normalizeSpeechText(text) {
  if (typeof text !== "string") {
    return "";
  }

  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export class SpeechSynthesisError extends Error {
  constructor(code, message, cause) {
    super(message, cause ? { cause } : undefined);
    this.name = "SpeechSynthesisError";
    this.code = code;
  }
}

/**
 * 使用微软 Edge 在线神经语音合成一整段 MP3，返回可直接播放的音频字节。
 */
export async function synthesizeSpeech({ text, language, signal }) {
  const normalizedText = normalizeSpeechText(text);

  if (!normalizedText) {
    throw new SpeechSynthesisError("INVALID_TEXT", "请输入要朗读的文本。");
  }

  if (normalizedText.length > MAX_SPEECH_TEXT_LENGTH) {
    throw new SpeechSynthesisError(
      "TEXT_TOO_LONG",
      `朗读内容过长，请控制在 ${MAX_SPEECH_TEXT_LENGTH} 字以内。`
    );
  }

  const selection = resolveSpeechVoice(language);

  if (!selection) {
    throw new SpeechSynthesisError(
      "UNSUPPORTED_LANGUAGE",
      "暂不支持该语言的语音朗读。"
    );
  }

  const tts = new EdgeTTS({ timeout: SYNTHESIS_TIMEOUT_MS });
  let result;

  try {
    result = await tts.generate(normalizedText, selection.voice, {
      rate: "0%",
      pitch: "0Hz",
      volume: "100%",
      timeout: SYNTHESIS_TIMEOUT_MS,
      signal,
    });
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") {
      throw new SpeechSynthesisError("ABORTED", "语音合成已取消。", error);
    }

    if (error?.code === "TIMEOUT" || error?.name === "TimeoutError") {
      throw new SpeechSynthesisError("TIMEOUT", "语音合成超时。", error);
    }

    throw new SpeechSynthesisError(
      "UPSTREAM_FAILED",
      "语音合成服务暂时不可用。",
      error
    );
  }

  if (!result?.audio?.byteLength) {
    throw new SpeechSynthesisError("EMPTY_AUDIO", "语音合成服务未返回音频。");
  }

  return {
    audio: Buffer.from(
      result.audio.buffer,
      result.audio.byteOffset,
      result.audio.byteLength
    ),
    contentType: "audio/mpeg",
    voice: selection.voice,
    language: selection.language,
  };
}
