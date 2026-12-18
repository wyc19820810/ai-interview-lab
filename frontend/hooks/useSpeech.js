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
 * - TTS：window.speechSynthesis 朗读（按 language）
 * - ASR：SpeechRecognition / webkitSpeechRecognition 识别（按 language）
 *   持续识别（continuous + interimResults），检测到停顿 3 秒自动提交；
 *   也可以手动提前提交当前已显示的回答；倒计时到点强制提交已识别文字或兜底文案。
 * 全部做了浏览器兼容与 SSR 安全处理，仅在客户端初始化。
 */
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

  const speak = useCallback(
    (text) => {
      if (typeof window === "undefined" || !window.speechSynthesis || !text) {
        return;
      }
      const synth = window.speechSynthesis;
      const version = speakingVersionRef.current + 1;
      speakingVersionRef.current = version;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = languageRef.current || "zh-CN";
      const voice = pickVoice();
      if (voice) {
        utterance.voice = voice;
      }
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;

      utterance.onstart = () => {
        if (version !== speakingVersionRef.current) return;
        setSpeaking(true);
        setStatus("面试官正在说话...");
      };
      utterance.onend = () => {
        if (version !== speakingVersionRef.current) return;
        setSpeaking(false);
        setStatus("请开始回答");
        onSpeakEndRef.current && onSpeakEndRef.current();
      };
      utterance.onerror = () => {
        if (version !== speakingVersionRef.current) return;
        setSpeaking(false);
      };

      setSpeaking(true);
      setStatus("面试官正在说话...");
      try {
        synth.speak(utterance);
      } catch (error) {
        if (version === speakingVersionRef.current) {
          setSpeaking(false);
        }
      }
    },
    [pickVoice]
  );

  const cancelSpeak = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }
    speakingVersionRef.current += 1;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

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
  }, [beginRecognition, setStatus, startAnswerCountdown]);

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
