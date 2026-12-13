"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 静音多少毫秒后视为“回答结束”，自动停止识别并提交文字。
 */
const SILENCE_MS = 3000;

/**
 * 浏览器 Web Speech API 封装：
 * - TTS：window.speechSynthesis 朗读（中文 zh-CN）
 * - ASR：SpeechRecognition / webkitSpeechRecognition 识别（中文 zh-CN）
 *   持续识别（continuous + interimResults），检测到停顿 3 秒自动提交；
 *   答题倒计时到点强制打断，提交已识别文字或兜底文案。
 * 全部做了浏览器兼容与 SSR 安全处理，仅在客户端初始化。
 */
export function useSpeech({ onFinalResult, maxDuration, onSpeakEnd }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [status, setStatus] = useState("");
  const [answerRemaining, setAnswerRemaining] = useState(null);
  const [interimText, setInterimText] = useState("");

  const recognitionRef = useRef(null);
  const answerTimerRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const submittedRef = useRef(false);
  const manuallyStoppedRef = useRef(false);

  const onFinalRef = useRef(onFinalResult);
  onFinalRef.current = onFinalResult;
  const onSpeakEndRef = useRef(onSpeakEnd);
  onSpeakEndRef.current = onSpeakEnd;
  const maxDurationRef = useRef(maxDuration);
  maxDurationRef.current = maxDuration;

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

  const getAccumulatedText = useCallback(() => {
    return (finalTranscriptRef.current + " " + interimTranscriptRef.current).trim();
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
      if (submittedRef.current) return;
      submittedRef.current = true;
      clearSilenceTimer();
      clearAnswerTimer();
      setAnswerRemaining(null);
      const text = getAccumulatedText();
      const toSend = text || fallback || "";
      setInterimText("");
      if (toSend.trim()) {
        onFinalRef.current && onFinalRef.current(toSend.trim());
      }
    },
    [clearAnswerTimer, clearSilenceTimer, getAccumulatedText]
  );

  /**
   * 静音 3 秒：有识别文字则提交并停止；没说话则继续保持监听。
   */
  const handleSilenceEnd = useCallback(() => {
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
  const startRef = useRef(null);

  /**
   * 答题倒计时到点：立刻强制停止录音，提交已识别文字或兜底文案，触发下一轮。
   */
  const handleTimeout = useCallback(() => {
    clearAnswerTimer();
    if (submittedRef.current) return;
    setAnswerRemaining(0);
    setStatus("回答时间到，已自动提交");
    submitTranscript("（面试者思考超时，未作回答）");
    stopRecognition();
  }, [clearAnswerTimer, submitTranscript, stopRecognition]);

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

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "zh-CN";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
      setStatus("正在聆听你的回答...");
      resetSilenceTimerRef.current();
    };

    recognition.onresult = (event) => {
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
      finalTranscriptRef.current = finalText;
      interimTranscriptRef.current = interim;
      setInterimText(finalText + interim);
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
      }
      setStatus(map[event.error] || "语音识别出错：" + (event.error || "未知错误"));
    };

    recognition.onend = () => {
      clearAnswerTimerRef.current();
      clearSilenceTimerRef.current();
      setInterimText("");
      setListening(false);
      // 非主动停止、未提交、仍在答题时限内 → 重新开始监听，保持持续识别
      if (!manuallyStoppedRef.current && !submittedRef.current && answerTimerRef.current) {
        setTimeout(() => {
          if (!submittedRef.current && !manuallyStoppedRef.current) {
            startRef.current && startRef.current();
          }
        }, 250);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      manuallyStoppedRef.current = true;
      clearAnswerTimerRef.current();
      clearSilenceTimerRef.current();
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
  }, []);

  // 预加载中文语音（部分浏览器需要等 voiceschanged）
  const pickChineseVoice = useCallback(() => {
    if (typeof window === "undefined") {
      return null;
    }
    const synth = window.speechSynthesis;
    if (!synth) {
      return null;
    }
    const voices = synth.getVoices() || [];
    return (
      voices.find((voice) => voice.lang === "zh-CN") ||
      voices.find((voice) => voice.lang && voice.lang.toLowerCase().startsWith("zh")) ||
      null
    );
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }
    const handler = () => pickChineseVoice();
    window.speechSynthesis.onvoiceschanged = handler;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [pickChineseVoice]);

  const speak = useCallback(
    (text) => {
      if (typeof window === "undefined" || !window.speechSynthesis || !text) {
        return;
      }
      const synth = window.speechSynthesis;
      synth.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "zh-CN";
      const voice = pickChineseVoice();
      if (voice) {
        utterance.voice = voice;
      }
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;

      utterance.onstart = () => {
        setSpeaking(true);
        setStatus("面试官正在说话...");
      };
      utterance.onend = () => {
        setSpeaking(false);
        setStatus("请开始回答");
        onSpeakEndRef.current && onSpeakEndRef.current();
      };
      utterance.onerror = () => {
        setSpeaking(false);
      };

      synth.speak(utterance);
    },
    [pickChineseVoice]
  );

  const cancelSpeak = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const startListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      setStatus("当前浏览器不支持语音识别，请使用 Chrome 或 Edge。");
      return;
    }
    // 开始监听前先打断 AI 朗读，并清理上一轮状态
    cancelSpeak();
    clearAnswerTimer();
    clearSilenceTimer();
    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    submittedRef.current = false;
    manuallyStoppedRef.current = false;
    setInterimText("");
    setStatus("正在聆听你的回答...");
    try {
      recognition.start();
    } catch (error) {
      // 重复 start 会抛异常，忽略
    }

    // 单题回答倒计时：到点强制打断并提交
    const limit = maxDurationRef.current;
    if (limit && limit > 0) {
      setAnswerRemaining(limit);
      answerTimerRef.current = setInterval(() => {
        setAnswerRemaining((prev) => {
          if (prev === null || prev <= 1) {
            handleTimeout();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
  }, [cancelSpeak, clearAnswerTimer, clearSilenceTimer, handleTimeout]);

  startRef.current = startListening;

  const stopListening = useCallback(() => {
    manuallyStoppedRef.current = true;
    clearAnswerTimer();
    clearSilenceTimer();
    stopRecognition();
    setListening(false);
    setInterimText("");
  }, [clearAnswerTimer, clearSilenceTimer, stopRecognition]);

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
    setStatus,
  };
}
