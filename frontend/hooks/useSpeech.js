"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 静音多少毫秒后视为“回答结束”，自动停止识别并提交文字。
 */
const SILENCE_MS = 3000;

function joinTranscript(parts) {
  return parts.filter(Boolean).join(" ").trim();
}

/**
 * 浏览器 Web Speech API 封装：
 * - TTS：优先请求服务端微软 Edge 男性神经语音（/api/tts），返回 MP3 后用 Audio 播放；
 *   网络、接口或自动播放失败时，自动回退到 window.speechSynthesis。
 * - ASR：SpeechRecognition / webkitSpeechRecognition 识别（按 language）
 *   持续识别（continuous + interimResults），检测到停顿 3 秒自动提交；
 *   也可以手动提前提交当前已显示的回答；倒计时到点强制提交已识别文字或兜底文案。
 * 全部做了浏览器兼容与 SSR 安全处理，仅在客户端初始化。
 */
const SERVER_TTS_URL = "/api/tts";
const SERVER_TTS_TIMEOUT_MS = 12_000;

export function useSpeech({
  onFinalResult,
  maxDuration,
  onSpeakEnd,
  language = "zh-CN",
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [status, setStatus] = useState("");
  const [answerRemaining, setAnswerRemaining] = useState(null);
  const [interimText, setInterimText] = useState("");

  const recognitionRef = useRef(null);
  const answerTimerRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const restartTimerRef = useRef(null);
  const answerDeadlineRef = useRef(0);
  const answerActiveRef = useRef(false);
  const answerPausedAtRef = useRef(null);
  const enginePausedRef = useRef(false);
  // 已提交给父组件的文本（跨一次识别实例）
  const committedTranscriptRef = useRef("");
  // 当前识别实例的 final（含 committed）与 interim
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const submittedRef = useRef(false);
  const manuallyStoppedRef = useRef(false);
  const speakingVersionRef = useRef(0);
  const speechFetchAbortRef = useRef(null);
  const speechFetchTimeoutRef = useRef(null);
  const speechAudioRef = useRef(null);
  const speechAudioUrlRef = useRef(null);
  const speechTextRef = useRef("");
  const speechPlaybackTokenRef = useRef(0);

  const onFinalRef = useRef(onFinalResult);
  onFinalRef.current = onFinalResult;
  const onSpeakEndRef = useRef(onSpeakEnd);
  onSpeakEndRef.current = onSpeakEnd;
  const maxDurationRef = useRef(maxDuration);
  maxDurationRef.current = maxDuration;
  const languageRef = useRef(language);
  languageRef.current = language;
  const englishRef = useRef(
    typeof language === "string" && language.toLowerCase().startsWith("en")
  );
  englishRef.current =
    typeof language === "string" && language.toLowerCase().startsWith("en");

  const clearAnswerTimer = useCallback(() => {
    if (answerTimerRef.current) {
      clearInterval(answerTimerRef.current);
      answerTimerRef.current = null;
    }
  }, []);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const getAccumulatedText = useCallback(() => {
    return joinTranscript([
      finalTranscriptRef.current,
      interimTranscriptRef.current,
    ]);
  }, []);

  const stopRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    if (recognition) {
      try {
        recognition.stop();
      } catch (error) {
        // 重复 stop 会抛异常，忽略
      }
    }
  }, []);

  /**
   * 提交本轮识别结果（静音结束 / 超时打断统一入口，幂等）。
   * fallback 为“完全没说话”时的兜底文案。
   */
  const submitTranscript = useCallback(
    (fallback) => {
      if (enginePausedRef.current) return;
      if (submittedRef.current) return;
      submittedRef.current = true;
      answerActiveRef.current = false;
      clearSilenceTimer();
      clearAnswerTimer();
      clearRestartTimer();
      setAnswerRemaining(null);
      const text = getAccumulatedText();
      const toSend = text || fallback || "";
      setInterimText("");
      if (toSend.trim()) {
        onFinalRef.current && onFinalRef.current(toSend.trim());
      }
    },
    [clearAnswerTimer, clearRestartTimer, clearSilenceTimer, getAccumulatedText]
  );

  /**
   * 静音 3 秒：有识别文字则提交并停止；没说话则继续保持监听。
   */
  const handleSilenceEnd = useCallback(() => {
    if (enginePausedRef.current) return;
    clearSilenceTimer();
    const text = getAccumulatedText();
    if (text) {
      submitTranscript();
      stopRecognition();
    } else {
      // 用户还没开口，重新计时，保持持续监听
      resetSilenceTimerRef.current();
    }
  }, [clearSilenceTimer, getAccumulatedText, submitTranscript, stopRecognition]);

  const resetSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(handleSilenceEnd, SILENCE_MS);
  }, [clearSilenceTimer, handleSilenceEnd]);

  // 供 mount 期事件回调安全引用，避免 effect 依赖变化重建识别实例
  const resetSilenceTimerRef = useRef(resetSilenceTimer);
  resetSilenceTimerRef.current = resetSilenceTimer;
  const clearAnswerTimerRef = useRef(clearAnswerTimer);
  clearAnswerTimerRef.current = clearAnswerTimer;
  const clearSilenceTimerRef = useRef(clearSilenceTimer);
  clearSilenceTimerRef.current = clearSilenceTimer;
  const clearRestartTimerRef = useRef(clearRestartTimer);
  clearRestartTimerRef.current = clearRestartTimer;
  const getAccumulatedTextRef = useRef(getAccumulatedText);
  getAccumulatedTextRef.current = getAccumulatedText;
  const beginRecognitionRef = useRef(null);

  /**
   * 答题倒计时到点：立刻强制停止录音，提交已识别文字或兜底文案，触发下一轮。
   */
  const handleTimeout = useCallback(() => {
    clearAnswerTimer();
    if (enginePausedRef.current) return;
    if (submittedRef.current) return;
    setAnswerRemaining(0);
    setStatus("回答时间到，已自动提交");
    submitTranscript(
      englishRef.current
        ? "(No answer was provided before time ran out.)"
        : "（面试者思考超时，未作回答）"
    );
    stopRecognition();
  }, [clearAnswerTimer, submitTranscript, stopRecognition]);

  const startAnswerCountdown = useCallback(() => {
    clearAnswerTimer();
    if (!answerDeadlineRef.current) {
      return;
    }
    answerTimerRef.current = setInterval(() => {
      if (enginePausedRef.current) {
        return;
      }
      const remaining = Math.max(
        0,
        Math.ceil((answerDeadlineRef.current - Date.now()) / 1000)
      );
      setAnswerRemaining(remaining);
      if (remaining <= 0) {
        handleTimeout();
      }
    }, 250);
  }, [clearAnswerTimer, handleTimeout]);

  // 预加载当前语言语音（部分浏览器需要等 voiceschanged）
  const pickVoice = useCallback(() => {
    if (typeof window === "undefined") {
      return null;
    }
    const synth = window.speechSynthesis;
    if (!synth) {
      return null;
    }
    const voices = synth.getVoices() || [];
    const target = (languageRef.current || "zh-CN").toLowerCase();
    const prefix = target.split("-")[0];
    return (
      voices.find((voice) => voice.lang?.toLowerCase() === target) ||
      voices.find((voice) =>
        voice.lang?.toLowerCase().startsWith(prefix)
      ) ||
      null
    );
  }, []);

  const releaseSpeechAudio = useCallback(() => {
    speechPlaybackTokenRef.current += 1;
    const audio = speechAudioRef.current;
    if (audio) {
      speechAudioRef.current = null;
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch (error) {
        // 音频元素已失效时忽略清理异常
      }
    }

    const url = speechAudioUrlRef.current;
    if (url) {
      speechAudioUrlRef.current = null;
      try {
        URL.revokeObjectURL(url);
      } catch (error) {
        // 忽略无法撤销的对象 URL
      }
    }
  }, []);

  const abortSpeechRequest = useCallback(() => {
    if (speechFetchTimeoutRef.current) {
      clearTimeout(speechFetchTimeoutRef.current);
      speechFetchTimeoutRef.current = null;
    }
    const controller = speechFetchAbortRef.current;
    if (controller) {
      speechFetchAbortRef.current = null;
      try {
        controller.abort();
      } catch (error) {
        // 已完成的请求无法再次取消
      }
    }
  }, []);

  const finishSpeaking = useCallback(
    (version) => {
      if (version !== speakingVersionRef.current) return;
      speakingVersionRef.current += 1;
      abortSpeechRequest();
      releaseSpeechAudio();
      setSpeaking(false);
      setStatus("请开始回答");
      onSpeakEndRef.current && onSpeakEndRef.current();
    },
    [abortSpeechRequest, releaseSpeechAudio]
  );

  /**
   * 在线神经语音不可用（断网、接口异常、自动播放受限）时，
   * 自动回退到浏览器自带语音；出错也结束本轮，避免面试流程卡住。
   */
  const speakWithBrowser = useCallback(
    (text, version) => {
      if (version !== speakingVersionRef.current) return;
      const synth =
        typeof window !== "undefined" ? window.speechSynthesis : null;
      const Synthesizer =
        typeof window !== "undefined" ? window.SpeechSynthesisUtterance : null;
      if (!synth || typeof Synthesizer !== "function") {
        finishSpeaking(version);
        return;
      }

      try {
        const utterance = new Synthesizer(text);
        utterance.lang = languageRef.current || "zh-CN";
        const voice = pickVoice();
        if (voice) {
          utterance.voice = voice;
        }
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.volume = 1;
        utterance.onend = () => finishSpeaking(version);
        utterance.onerror = () => finishSpeaking(version);
        synth.cancel();
        synth.speak(utterance);
      } catch (error) {
        finishSpeaking(version);
      }
    },
    [finishSpeaking, pickVoice]
  );

  const startAudioPlayback = useCallback(
    (version, audio, text) => {
      if (version !== speakingVersionRef.current || enginePausedRef.current) {
        return;
      }
      const token = speechPlaybackTokenRef.current + 1;
      speechPlaybackTokenRef.current = token;
      const fallback = () => {
        if (
          version !== speakingVersionRef.current ||
          token !== speechPlaybackTokenRef.current
        ) {
          return;
        }
        releaseSpeechAudio();
        speakWithBrowser(text, version);
      };

      try {
        const playback = audio.play();
        if (playback && typeof playback.catch === "function") {
          playback.catch(() => fallback());
        }
      } catch (error) {
        fallback();
      }
    },
    [releaseSpeechAudio, speakWithBrowser]
  );

  const speak = useCallback(
    (text) => {
      if (
        typeof window === "undefined" ||
        typeof text !== "string" ||
        !text.trim()
      ) {
        return;
      }

      const normalizedText = text.trim();
      const version = speakingVersionRef.current + 1;
      speakingVersionRef.current = version;
      speechTextRef.current = normalizedText;
      abortSpeechRequest();
      releaseSpeechAudio();
      if (window.speechSynthesis) {
        try {
          window.speechSynthesis.cancel();
        } catch (error) {
          // 旧浏览器语音取消失败不影响本轮播报
        }
      }
      setSpeaking(true);
      setStatus("面试官正在说话...");

      if (
        typeof fetch !== "function" ||
        typeof AbortController !== "function" ||
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function" ||
        typeof window.Audio !== "function"
      ) {
        speakWithBrowser(normalizedText, version);
        return;
      }

      const controller = new AbortController();
      speechFetchAbortRef.current = controller;
      const timeoutId = setTimeout(() => {
        if (speechFetchAbortRef.current === controller) {
          controller.abort();
        }
      }, SERVER_TTS_TIMEOUT_MS);
      speechFetchTimeoutRef.current = timeoutId;

      (async () => {
        let objectUrl = null;
        try {
          const response = await fetch(SERVER_TTS_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: normalizedText,
              language: languageRef.current || "zh-CN",
            }),
            signal: controller.signal,
            credentials: "same-origin",
          });
          if (version !== speakingVersionRef.current) return;
          if (!response.ok) {
            throw new Error(`TTS request failed: ${response.status}`);
          }
          const contentType = response.headers.get("content-type") || "";
          if (!contentType.toLowerCase().includes("audio/")) {
            throw new Error("TTS response is not audio");
          }

          const audioBlob = await response.blob();
          if (version !== speakingVersionRef.current) return;
          if (!audioBlob.size) {
            throw new Error("TTS response is empty");
          }

          objectUrl = URL.createObjectURL(audioBlob);
          speechAudioUrlRef.current = objectUrl;
          const audio = new window.Audio(objectUrl);
          speechAudioRef.current = audio;
          audio.onended = () => finishSpeaking(version);
          audio.onerror = () => {
            if (version !== speakingVersionRef.current) return;
            releaseSpeechAudio();
            speakWithBrowser(normalizedText, version);
          };

          if (!enginePausedRef.current) {
            startAudioPlayback(version, audio, normalizedText);
          }
        } catch (error) {
          if (version !== speakingVersionRef.current) return;
          releaseSpeechAudio();
          speakWithBrowser(normalizedText, version);
        } finally {
          if (speechFetchAbortRef.current === controller) {
            clearTimeout(timeoutId);
            speechFetchAbortRef.current = null;
            speechFetchTimeoutRef.current = null;
          }
        }
      })();
    },
    [
      abortSpeechRequest,
      finishSpeaking,
      releaseSpeechAudio,
      speakWithBrowser,
      startAudioPlayback,
    ]
  );

  const cancelSpeak = useCallback(() => {
    speakingVersionRef.current += 1;
    abortSpeechRequest();
    releaseSpeechAudio();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch (error) {
        // 取消失败时仍清理本地播放状态
      }
    }
    setSpeaking(false);
  }, [abortSpeechRequest, releaseSpeechAudio]);

  const beginRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    if (
      !recognition ||
      enginePausedRef.current ||
      !answerActiveRef.current ||
      submittedRef.current ||
      manuallyStoppedRef.current
    ) {
      return;
    }

    try {
      recognition.start();
    } catch (error) {
      // 重复 start 会抛异常，忽略
    }
  }, []);
  beginRecognitionRef.current = beginRecognition;

  const startListening = useCallback(() => {
    if (enginePausedRef.current) {
      return;
    }
    const recognition = recognitionRef.current;
    if (!recognition) {
      setStatus("当前浏览器不支持语音识别，请使用 Chrome 或 Edge。");
      return;
    }
    // 开始监听前先打断 AI 朗读，并清理上一轮状态
    cancelSpeak();
    clearAnswerTimer();
    clearSilenceTimer();
    clearRestartTimer();
    answerActiveRef.current = true;
    answerPausedAtRef.current = null;
    committedTranscriptRef.current = "";
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    submittedRef.current = false;
    manuallyStoppedRef.current = false;
    setInterimText("");
    setStatus("正在聆听你的回答...");

    // 单题回答倒计时：到点强制打断并提交
    const limit = maxDurationRef.current;
    if (limit && limit > 0) {
      answerDeadlineRef.current = Date.now() + limit * 1000;
      setAnswerRemaining(limit);
      startAnswerCountdown();
    } else {
      answerDeadlineRef.current = 0;
      setAnswerRemaining(null);
    }

    beginRecognition();
  }, [
    beginRecognition,
    cancelSpeak,
    clearAnswerTimer,
    clearRestartTimer,
    clearSilenceTimer,
    startAnswerCountdown,
  ]);

  const stopListening = useCallback(() => {
    enginePausedRef.current = false;
    answerPausedAtRef.current = null;
    manuallyStoppedRef.current = true;
    answerActiveRef.current = false;
    clearAnswerTimer();
    clearSilenceTimer();
    clearRestartTimer();
    stopRecognition();
    setListening(false);
    setAnswerRemaining(null);
    setInterimText("");
  }, [
    clearAnswerTimer,
    clearRestartTimer,
    clearSilenceTimer,
    stopRecognition,
  ]);

  /**
   * 结束本次回答：立即提交当前已识别的文字（含尚未变成 final 的 interim），
   * 不用等待倒计时或 3 秒静音。复用 submitTranscript，保证只提交一次。
   */
  const finishAnswer = useCallback(() => {
    if (
      enginePausedRef.current ||
      submittedRef.current ||
      !answerActiveRef.current
    ) {
      return false;
    }
    if (!getAccumulatedText().trim()) {
      setStatus("还没有识别到回答内容，请先说出回答。");
      resetSilenceTimer();
      return false;
    }
    // 先标记停止监听，再提交并关闭识别，避免 onend 在提交后重启识别。
    setListening(false);
    setStatus("回答已结束，正在评判...");
    submitTranscript();
    stopRecognition();
    return true;
  }, [
    getAccumulatedText,
    resetSilenceTimer,
    stopRecognition,
    submitTranscript,
  ]);

  const pausePlayback = useCallback(() => {
    enginePausedRef.current = true;

    const audio = speechAudioRef.current;
    if (audio) {
      speechPlaybackTokenRef.current += 1;
      if (!audio.paused) {
        try {
          audio.pause();
        } catch (error) {
          // 音频尚未开始或已停止时忽略
        }
      }
    }

    if (typeof window !== "undefined" && window.speechSynthesis) {
      const synth = window.speechSynthesis;
      if (synth.speaking && !synth.paused) {
        try {
          synth.pause();
        } catch (error) {
          // 某些浏览器不支持暂停，忽略并保持其他状态
        }
      }
    }

    if (answerActiveRef.current && answerPausedAtRef.current === null) {
      answerPausedAtRef.current = Date.now();
      clearAnswerTimer();
      clearSilenceTimer();
      clearRestartTimer();
      setListening(false);
      stopRecognition();
    }
  }, [clearAnswerTimer, clearRestartTimer, clearSilenceTimer, stopRecognition]);

  const resumePlayback = useCallback(() => {
    enginePausedRef.current = false;

    const audio = speechAudioRef.current;
    if (audio && !audio.ended) {
      startAudioPlayback(
        speakingVersionRef.current,
        audio,
        speechTextRef.current
      );
    }

    if (typeof window !== "undefined" && window.speechSynthesis) {
      const synth = window.speechSynthesis;
      if (synth.paused) {
        try {
          synth.resume();
        } catch (error) {
          // 忽略不支持的暂停恢复
        }
      }
    }

    if (answerActiveRef.current && answerPausedAtRef.current !== null) {
      const pausedFor = Date.now() - answerPausedAtRef.current;
      answerPausedAtRef.current = null;
      if (answerDeadlineRef.current > 0) {
        answerDeadlineRef.current += pausedFor;
      }
      setAnswerRemaining((prev) =>
        prev === null
          ? prev
          : Math.max(
              0,
              Math.ceil((answerDeadlineRef.current - Date.now()) / 1000)
            )
      );
      startAnswerCountdown();
      beginRecognition();
      setStatus("正在聆听你的回答...");
    }
  }, [beginRecognition, setStatus, startAnswerCountdown, startAudioPlayback]);

  // 初始化语音识别实例（仅客户端）
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const SpeechRecognitionCtor =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setSupported(false);
      return;
    }

    setSupported(true);
    manuallyStoppedRef.current = false;
    submittedRef.current = false;
    answerActiveRef.current = false;

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = languageRef.current || "zh-CN";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      if (enginePausedRef.current) {
        setListening(false);
        try {
          recognition.stop();
        } catch (error) {
          // 忽略停止异常
        }
        return;
      }
      setListening(true);
      setStatus("正在聆听你的回答...");
      resetSilenceTimerRef.current();
    };

    recognition.onresult = (event) => {
      if (
        enginePausedRef.current ||
        submittedRef.current ||
        !answerActiveRef.current
      ) {
        return;
      }
      resetSilenceTimerRef.current();
      let finalText = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript || "";
        if (result.isFinal) {
          finalText += transcript;
        } else {
          interim += transcript;
        }
      }

      const combinedFinal = joinTranscript([
        committedTranscriptRef.current,
        finalText,
      ]);
      finalTranscriptRef.current = combinedFinal;
      interimTranscriptRef.current = interim;
      setInterimText(joinTranscript([combinedFinal, interim]));
    };

    recognition.onerror = (event) => {
      const map = {
        "not-allowed": "麦克风权限被拒绝，请在浏览器地址栏允许麦克风后重试。",
        "service-not-allowed": "麦克风服务不可用，请检查浏览器设置。",
        "no-speech": "没有检测到声音，请再试一次。",
        "audio-capture": "未检测到麦克风设备。",
        network: "语音识别网络错误，请检查网络。",
      };
      // 致命错误：停止后不再自动重连，避免死循环
      if (["not-allowed", "service-not-allowed", "audio-capture"].includes(event.error)) {
        manuallyStoppedRef.current = true;
        answerActiveRef.current = false;
        clearAnswerTimerRef.current();
        clearSilenceTimerRef.current();
        clearRestartTimerRef.current();
        setAnswerRemaining(null);
        setListening(false);
      }
      setStatus(map[event.error] || "语音识别出错：" + (event.error || "未知错误"));
    };

    recognition.onend = () => {
      clearSilenceTimerRef.current();
      clearRestartTimerRef.current();
      setListening(false);

      if (answerActiveRef.current) {
        const accumulated = getAccumulatedTextRef.current();
        committedTranscriptRef.current = accumulated;
        finalTranscriptRef.current = accumulated;
        interimTranscriptRef.current = "";
        setInterimText(accumulated);
      }

      if (enginePausedRef.current) {
        return;
      }

      // 非主动停止、未提交、仍处于答题中 → 保留已识别文本并自动重连
      if (
        !manuallyStoppedRef.current &&
        !submittedRef.current &&
        answerActiveRef.current
      ) {
        // 注意：这里不清答题倒计时、不重置答题截止时间
        restartTimerRef.current = setTimeout(() => {
          restartTimerRef.current = null;
          beginRecognitionRef.current();
        }, 250);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      manuallyStoppedRef.current = true;
      answerActiveRef.current = false;
      clearAnswerTimerRef.current();
      clearSilenceTimerRef.current();
      clearRestartTimerRef.current();
      try {
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition.stop();
      } catch (error) {
        // 忽略停止时的异常
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = language || "zh-CN";
    }
  }, [language]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }
    const synth = window.speechSynthesis;
    const handler = () => pickVoice();
    synth.onvoiceschanged = handler;
    return () => {
      synth.onvoiceschanged = null;
    };
  }, [pickVoice]);

  useEffect(() => {
    return () => {
      cancelSpeak();
    };
  }, [cancelSpeak]);

  return {
    supported,
    listening,
    speaking,
    status,
    answerRemaining,
    interimText,
    speak,
    cancelSpeak,
    startListening,
    stopListening,
    pausePlayback,
    resumePlayback,
    finishAnswer,
    setStatus,
  };
}
