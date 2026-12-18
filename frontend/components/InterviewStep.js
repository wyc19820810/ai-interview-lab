"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSpeech } from "../hooks/useSpeech";
import {
  getDifficulty,
  GLOBAL_INTERVIEW_SECONDS,
  MAX_ANSWERS,
} from "../../shared/interview-config";
import FavoriteButton from "./FavoriteButton";
import InterviewerAvatar from "./InterviewerAvatar";
import { useFavorites } from "../hooks/useFavorites";

const QUESTION_TYPING_INTERVAL_MS = 22;

function formatTime(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const m = Math.floor(safe / 60).toString().padStart(2, "0");
  const s = (safe % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function stripHtml(html) {
  return String(html ?? "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .trim();
}

export default function InterviewStep({
  nickname,
  position,
  difficulty,
  stressMode,
  brainTeaser,
  englishMode,
  messages,
  loading,
  input,
  setInput,
  error,
  notes,
  interviewId,
  reportLoading,
  onSend,
  onEnd,
  onBack,
  onAddNote,
  onSaveQuickNote,
}) {
  const dark = stressMode;
  const [voiceMode, setVoiceMode] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const speechLanguage = englishMode ? "en-US" : "zh-CN";
  const [lastSpeechTranscript, setLastSpeechTranscript] = useState("");

  const { voiceLimit, textLimit, textAnswerLimit } = getDifficulty(difficulty);

  const [globalRemaining, setGlobalRemaining] = useState(
    GLOBAL_INTERVIEW_SECONDS
  );
  const [pendingEnd, setPendingEnd] = useState(false);
  const endedRef = useRef(false);
  const spokenContentRef = useRef("");
  const inputRef = useRef(input);
  const onSendRef = useRef(onSend);
  const answerSubmitLockedRef = useRef(false);
  const textTimerFiredRef = useRef(false);
  const excludedQuestionRef = useRef(null);
  const messagesRef = useRef(null);
  const voiceTranscriptRef = useRef(null);
  const [textAnswerRemaining, setTextAnswerRemaining] = useState(null);
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [quickNoteDraft, setQuickNoteDraft] = useState("");
  const [quickNoteStatus, setQuickNoteStatus] = useState("");
  const quickNoteTextareaRef = useRef(null);
  const [typedQuestionKey, setTypedQuestionKey] = useState("");
  const [typedQuestionCount, setTypedQuestionCount] = useState(0);
  const textTimerDeadlineRef = useRef(0);
  const textTimerPausedAtRef = useRef(null);

  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  useEffect(() => {
    onSendRef.current = onSend;
  }, [onSend]);

  // 新问题到达时自动滚动消息区，确保最新问题出现在可见位置
  useEffect(() => {
    const container = messagesRef.current;
    if (!container) {
      return;
    }

    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.role === "assistant") {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages]);

  useEffect(() => {
    if (!quickNoteOpen) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      quickNoteTextareaRef.current?.focus();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [quickNoteOpen]);

  useEffect(() => {
    if (!loading) {
      answerSubmitLockedRef.current = false;
    }
  }, [loading]);

  const submitAnswer = useCallback((rawContent) => {
    if (pausedRef.current) {
      return;
    }
    if (answerSubmitLockedRef.current) {
      return;
    }
    const content = String(rawContent ?? "").trim();
    if (!content) {
      return;
    }
    excludedQuestionRef.current = null;
    answerSubmitLockedRef.current = true;
    onSendRef.current(content);
  }, []);

  // 心得弹窗
  const [noteIndex, setNoteIndex] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");

  const {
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
    finishAnswer,
    pausePlayback,
    resumePlayback,
    setStatus,
  } = useSpeech({
    onFinalResult: (text) => {
      setLastSpeechTranscript(text);
      submitAnswer(text);
    },
    maxDuration: voiceLimit,
    language: speechLanguage,
    // AI 朗读结束后，自动开启持续监听（仿真模式下无需手动点击）
    onSpeakEnd: () => {
      if (
        !voiceMode ||
        !supported ||
        loading ||
        reportLoading ||
        pendingEnd ||
        paused ||
        endedRef.current
      ) {
        return;
      }
      startListening();
    },
  });

  const {
    error: favoriteError,
    isFavorite,
    isPending,
    toggleFavorite,
  } = useFavorites();

  const lastMessage = messages[messages.length - 1];
  const lastAssistantMessage =
    lastMessage?.role === "assistant" ? lastMessage : null;
  const lastAssistantKey = lastAssistantMessage
    ? `${messages.length - 1}:${lastAssistantMessage.content}`
    : "";
  const lastAssistantChars = lastAssistantMessage
    ? Array.from(String(lastAssistantMessage.content || ""))
    : [];
  const waitingForAnswer =
    !loading &&
    !reportLoading &&
    !pendingEnd &&
    lastMessage?.role === "assistant";
  const canPauseInterview =
    !reportLoading && (paused || (!pendingEnd && messages.length > 0));
  const textTimerActive = !voiceMode && waitingForAnswer;

  // 全局倒计时：进入面试即开始，每秒递减
  useEffect(() => {
    if (paused || globalRemaining <= 0) {
      return;
    }
    const id = setInterval(() => {
      setGlobalRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [paused, globalRemaining]);

  // 总时长归零：标记待结束
  useEffect(() => {
    if (globalRemaining === 0) {
      setPendingEnd(true);
    }
  }, [globalRemaining]);

  // 题目答完：达到最大题数后，等当前这一轮结束再触发结束
  useEffect(() => {
    const answerCount = messages.filter((message) => message.role === "user").length;
    if (answerCount >= MAX_ANSWERS && !pendingEnd && !loading && !paused) {
      setPendingEnd(true);
    }
  }, [messages, pendingEnd, loading, paused]);

  // 到点自动结束：若当前这一轮还在进行（用户正在回答 / AI 思考中），等它完成后立刻结束
  useEffect(() => {
    const last = messages[messages.length - 1];
    const canSpeak =
      typeof window !== "undefined" &&
      typeof window.speechSynthesis !== "undefined";
    const awaitingAssistantSpeech =
      voiceMode &&
      canSpeak &&
      last?.role === "assistant" &&
      spokenContentRef.current !== last.content;

    if (
      !pendingEnd ||
      paused ||
      loading ||
      listening ||
      speaking ||
      reportLoading ||
      endedRef.current ||
      awaitingAssistantSpeech
    ) {
      return;
    }
    endedRef.current = true;
    stopListening();
    cancelSpeak();
    onEnd();
  }, [
    pendingEnd,
    paused,
    loading,
    listening,
    speaking,
    reportLoading,
    messages,
    voiceMode,
    onEnd,
    stopListening,
    cancelSpeak,
  ]);

  // 文字面试每题倒计时：题目就绪后开始，暂停时冻结，到点自动提交当前输入或超时兜底
  useEffect(() => {
    if (!textTimerActive) {
      setTextAnswerRemaining(null);
      textTimerFiredRef.current = false;
      textTimerDeadlineRef.current = 0;
      textTimerPausedAtRef.current = null;
      return undefined;
    }

    const totalSeconds = Math.max(0, Math.round(Number(textAnswerLimit) || 0));
    if (!totalSeconds) {
      setTextAnswerRemaining(null);
      textTimerDeadlineRef.current = 0;
      textTimerPausedAtRef.current = null;
      return undefined;
    }

    textTimerDeadlineRef.current = Date.now() + totalSeconds * 1000;
    textTimerPausedAtRef.current = pausedRef.current ? Date.now() : null;
    textTimerFiredRef.current = false;
    setTextAnswerRemaining(totalSeconds);
    return undefined;
  }, [textTimerActive, textAnswerLimit]);

  // 暂停会冻结文字面试的单题倒计时，恢复时把暂停时长补回截止时间
  useEffect(() => {
    if (!textTimerActive) {
      textTimerPausedAtRef.current = null;
      return undefined;
    }

    if (paused) {
      if (textTimerPausedAtRef.current === null) {
        textTimerPausedAtRef.current = Date.now();
      }
      return undefined;
    }

    if (textTimerPausedAtRef.current !== null) {
      textTimerDeadlineRef.current +=
        Date.now() - textTimerPausedAtRef.current;
      textTimerPausedAtRef.current = null;
    }

    if (!textTimerDeadlineRef.current) {
      return undefined;
    }

    const interval = setInterval(() => {
      if (pausedRef.current) {
        return;
      }
      const remaining = Math.max(
        0,
        Math.ceil((textTimerDeadlineRef.current - Date.now()) / 1000)
      );
      setTextAnswerRemaining(remaining);

      if (remaining <= 0 && !textTimerFiredRef.current) {
        textTimerFiredRef.current = true;
        clearInterval(interval);
        const fallback = englishMode
          ? "(No answer was provided before time ran out.)"
          : "（面试者思考超时，未作回答）";
        const currentInput = String(inputRef.current ?? "").trim();
        submitAnswer(currentInput || fallback);
      }
    }, 250);

    return () => clearInterval(interval);
  }, [textTimerActive, paused, englishMode, submitAnswer]);

  // 文字面试的最新问题以逐字显示的形式出现，暂停后从当前进度继续。
  useEffect(() => {
    if (voiceMode || !lastAssistantMessage) {
      setTypedQuestionKey("");
      setTypedQuestionCount(0);
      return;
    }

    setTypedQuestionKey(lastAssistantKey);
    setTypedQuestionCount(0);
  }, [lastAssistantKey, voiceMode]);

  useEffect(() => {
    if (voiceMode || paused || !lastAssistantMessage) {
      return undefined;
    }
    if (typedQuestionKey !== lastAssistantKey) {
      return undefined;
    }
    if (typedQuestionCount >= lastAssistantChars.length) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setTypedQuestionCount((prev) =>
        Math.min(prev + 1, lastAssistantChars.length)
      );
    }, QUESTION_TYPING_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [
    voiceMode,
    paused,
    lastAssistantMessage,
    lastAssistantKey,
    lastAssistantChars.length,
    typedQuestionKey,
    typedQuestionCount,
  ]);

  // 逐字显示时让最新问题持续保持在消息区可见位置
  useEffect(() => {
    if (!lastAssistantKey || voiceMode || typedQuestionKey !== lastAssistantKey) {
      return;
    }
    const container = messagesRef.current;
    if (!container) {
      return;
    }
    container.scrollTo({
      top: container.scrollHeight,
      behavior: "auto",
    });
  }, [lastAssistantKey, typedQuestionCount, typedQuestionKey, voiceMode]);

  // 语音模式的暂停/继续：朗读由 speechSynthesis 原生暂停，识别进度由 useSpeech 保存。
  useEffect(() => {
    if (!voiceMode) {
      return;
    }

    if (paused) {
      pausePlayback();
    } else {
      resumePlayback();
    }
  }, [paused, voiceMode, pausePlayback, resumePlayback]);

  useEffect(
    () => () => {
      stopListening();
      cancelSpeak();
    },
    [stopListening, cancelSpeak]
  );

  // 语音模式：AI 的最新回复自动朗读；切换到语音模式时也朗读当前最后一句
  useEffect(() => {
    if (!voiceMode || paused) {
      return;
    }

    const last = messages[messages.length - 1];

    if (last && last.role === "assistant") {
      if (spokenContentRef.current === last.content) {
        return;
      }
      spokenContentRef.current = last.content;
      speak(last.content);
    } else if (loading) {
      setStatus("面试官正在思考...");
    } else if (!listening) {
      setStatus("请开始回答");
    }
    // 不在此处 cleanup 中取消朗读：暂停时应保持当前语音，恢复时继续同一句。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, voiceMode, loading, paused]);

  const badgeBase = "rounded-full px-3 py-1 text-xs font-medium";
  const displayedSpeech = (interimText || lastSpeechTranscript || "").trim();
  const canFinishAnswer = Boolean(
    voiceMode &&
      interimText.trim() &&
      listening &&
      !speaking &&
      !paused &&
      waitingForAnswer
  );

  // 语音识别持续追加文字时，让最新识别内容始终处于可见区域底部。
  useEffect(() => {
    const container = voiceTranscriptRef.current;
    if (!voiceMode || !container) {
      return;
    }
    container.scrollTop = container.scrollHeight;
  }, [voiceMode, interimText, lastSpeechTranscript]);

  const answerTimerTotal = voiceMode
    ? Math.max(0, Math.round(Number(voiceLimit) || 0))
    : Math.max(0, Math.round(Number(textAnswerLimit) || 0));
  const rawAnswerTimerRemaining = voiceMode
    ? answerRemaining
    : textAnswerRemaining;
  const answerTimerRemaining =
    rawAnswerTimerRemaining === null ||
    rawAnswerTimerRemaining === undefined
      ? answerTimerTotal
      : Math.max(
          0,
          Math.min(answerTimerTotal, Math.round(rawAnswerTimerRemaining))
        );
  const answerTimerVisible = waitingForAnswer && answerTimerTotal > 0;
  const answerTimerPercent =
    answerTimerTotal > 0
      ? Math.max(
          0,
          Math.min(100, (answerTimerRemaining / answerTimerTotal) * 100)
        )
      : 0;
  const answerTimerLow = answerTimerVisible && answerTimerRemaining <= 10;
  const toggleBtn = (active) =>
    `px-3 py-1 text-xs font-medium transition ${
      active
        ? dark
          ? "bg-white text-black"
          : "bg-black text-white"
        : dark
        ? "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
    }`;

  function handleManualEnd() {
    if (loading || reportLoading || messages.length === 0) {
      return;
    }

    const last = messages[messages.length - 1];
    const canSpeak =
      typeof window !== "undefined" &&
      typeof window.speechSynthesis !== "undefined";
    const awaitingAssistantSpeech =
      voiceMode &&
      canSpeak &&
      last?.role === "assistant" &&
      spokenContentRef.current !== last.content;
    const excludeLastQuestion =
      voiceMode &&
      last?.role === "assistant" &&
      (speaking ||
        awaitingAssistantSpeech ||
        excludedQuestionRef.current === last.content);

    stopListening();
    cancelSpeak();
    excludedQuestionRef.current = excludeLastQuestion ? last.content : null;
    endedRef.current = true;
    onEnd(excludeLastQuestion ? { excludeLastQuestion: true } : undefined);
  }

  function handleTogglePause() {
    if (!canPauseInterview) {
      return;
    }
    setPaused((value) => !value);
  }

  function renderPauseButton(placement) {
    return (
      <div
        className={`interview-pause-anchor interview-pause-anchor-${placement}`}
      >
        <button
          type="button"
          className={`interview-pause-button ${paused ? "is-paused" : ""}`}
          onClick={handleTogglePause}
          disabled={!canPauseInterview}
          aria-label={paused ? "继续面试" : "暂停面试"}
          aria-pressed={paused}
          title={paused ? "继续面试" : "暂停面试"}
        >
          {paused ? (
            <svg
              className="interview-pause-icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M8 5.2v13.6L19 12 8 5.2Z" />
            </svg>
          ) : (
            <svg
              className="interview-pause-icon"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <rect x="6" y="5" width="4" height="14" rx="1.2" />
              <rect x="14" y="5" width="4" height="14" rx="1.2" />
            </svg>
          )}
        </button>
      </div>
    );
  }

  function closeQuickNotePanel() {
    setQuickNoteOpen(false);
    setQuickNoteStatus("");
  }

  function handleSaveQuickNote() {
    const content = quickNoteDraft.trim();
    if (!content) {
      return;
    }

    if (typeof onSaveQuickNote !== "function") {
      setQuickNoteStatus("保存失败，请稍后重试");
      return;
    }

    const saved = onSaveQuickNote(content);
    if (saved === false) {
      setQuickNoteStatus("保存失败，请稍后重试");
      return;
    }

    setQuickNoteDraft("");
    setQuickNoteStatus("已保存到笔记");
  }

  function renderQuickNoteTrigger(placement) {
    return (
      <button
        type="button"
        className={`quick-note-trigger quick-note-trigger-${placement}`}
        aria-label={quickNoteOpen ? "收起随手记" : "展开随手记"}
        aria-controls="interview-quick-note-panel"
        aria-expanded={quickNoteOpen}
        title={quickNoteOpen ? "收起随手记" : "展开随手记"}
        onClick={() => {
          setQuickNoteOpen((open) => !open);
          setQuickNoteStatus("");
        }}
      >
        <svg
          className="quick-note-trigger-icon"
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
          <path d="m13.5 5.5 5 5" />
        </svg>
        <span>随手记</span>
      </button>
    );
  }

  function renderQuickNotePanel(placement) {
    if (!quickNoteOpen) {
      return null;
    }

    return (
      <div
        id="interview-quick-note-panel"
        className={`quick-note-panel quick-note-panel-${placement}`}
        role="dialog"
        aria-label="随手记"
      >
        <div className="quick-note-head">
          <div>
            <strong>随手记</strong>
            <p>保存后会在「笔记」中新建一条</p>
          </div>
          <button
            type="button"
            className="quick-note-close"
            aria-label="关闭随手记"
            onClick={closeQuickNotePanel}
          >
            ×
          </button>
        </div>

        <textarea
          ref={quickNoteTextareaRef}
          className="quick-note-input"
          rows={5}
          value={quickNoteDraft}
          onChange={(event) => {
            setQuickNoteDraft(event.target.value);
            if (quickNoteStatus) {
              setQuickNoteStatus("");
            }
          }}
          aria-label="随手记内容"
          placeholder="写下此刻的想法，保存后可在「笔记」中查看..."
        />

        <div className="quick-note-footer">
          <span
            className={`quick-note-status ${
              quickNoteStatus === "已保存到笔记" ? "is-saved" : ""
            }`}
            role="status"
            aria-live="polite"
          >
            {quickNoteStatus}
          </span>
          <div className="quick-note-actions">
            <button
              type="button"
              className="quick-note-clear"
              disabled={!quickNoteDraft}
              onClick={() => {
                setQuickNoteDraft("");
                setQuickNoteStatus("");
                quickNoteTextareaRef.current?.focus();
              }}
            >
              清空
            </button>
            <button
              type="button"
              className="quick-note-save"
              disabled={!quickNoteDraft.trim()}
              onClick={handleSaveQuickNote}
            >
              保存
            </button>
          </div>
        </div>
      </div>
    );
  }

  const answerTimerRail = answerTimerVisible ? (
    <aside
      className={`answer-timer-rail ${answerTimerLow ? "is-low" : ""}`}
      aria-label="本题回答时间"
    >
      <span className="answer-timer-label" aria-hidden="true">
        回答时间
      </span>
      <div
        className="answer-timer-track"
        role="progressbar"
        aria-label="本题剩余回答时间"
        aria-valuemin={0}
        aria-valuemax={answerTimerTotal}
        aria-valuenow={answerTimerRemaining}
        aria-valuetext={`剩余 ${answerTimerRemaining} 秒`}
        aria-orientation="vertical"
      >
        <span
          className="answer-timer-fill"
          style={{ height: `${answerTimerPercent}%` }}
        />
        <span
          className="answer-timer-thumb"
          aria-hidden="true"
          style={{ bottom: `${answerTimerPercent}%` }}
        />
      </div>
      <span className="answer-timer-seconds" aria-hidden="true">
        {answerTimerRemaining}s
      </span>
    </aside>
  ) : null;

  return (
    <div
      className={`interview-page ${!voiceMode ? "text-interview-page" : ""} ${
        dark ? "interview-dark" : ""
      }`}
    >
      <header className="topbar">
        <div className="flex items-center gap-3">
          <div>
            <div className={`text-xl font-bold ${dark ? "text-zinc-100" : "text-gray-900"}`}>
              {position}
            </div>
            <div className={`text-xs ${dark ? "text-zinc-400" : "text-gray-500"}`}>
              候选人：{nickname}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`global-timer ${globalRemaining <= 60 ? "timer-low" : ""} ${
              dark ? "global-timer-dark" : ""
            }`}
          >
            面试剩余总时长：{formatTime(globalRemaining)}
          </span>

          <div
            className={`flex items-center rounded-full p-1 ${
              dark ? "bg-zinc-800" : "bg-gray-100"
            }`}
            role="tablist"
            aria-label="交互模式切换"
          >
            <button
              type="button"
              role="tab"
              aria-selected={voiceMode}
              onClick={() => {
                spokenContentRef.current = "";
                setVoiceMode(true);
              }}
              className={`rounded-full ${toggleBtn(voiceMode)}`}
            >
              仿真模式（语音）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!voiceMode}
              onClick={() => {
                stopListening();
                cancelSpeak();
                setVoiceMode(false);
              }}
              className={`rounded-full ${toggleBtn(!voiceMode)}`}
            >
              静音模式（文字）
            </button>
          </div>

          <span className={`${badgeBase} ${dark ? "bg-zinc-800 text-zinc-200" : "bg-gray-100 text-gray-700"}`}>
            难度：{difficulty}
          </span>
          {stressMode && (
            <span className={`${badgeBase} bg-red-600 text-white`}>压力面</span>
          )}
          {brainTeaser && (
            <span className={`${badgeBase} bg-amber-500 text-white`}>脑洞题</span>
          )}
          {englishMode && (
            <span className={`${badgeBase} bg-sky-600 text-white`}>全英文</span>
          )}
          <button
            type="button"
            onClick={onBack}
            className={`${badgeBase} ${dark ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700" : "bg-black text-white hover:bg-gray-800"} transition`}
          >
            返回配置
          </button>
        </div>
      </header>

      {voiceMode ? (
        <>
          <section className="voice-panel" aria-label="语音面试">
            <InterviewerAvatar stressMode={stressMode} size="lg" />
            {renderPauseButton("voice")}

            {!supported && (
              <p className="voice-warning">
                当前浏览器不支持语音识别，请使用 Chrome 或 Edge 浏览器，并允许麦克风权限。
              </p>
            )}

            <p className="voice-status">
              {paused
                ? "面试已暂停，点击继续按钮恢复"
                : loading
                ? "面试官正在思考..."
                : status || (listening ? "正在聆听你的回答..." : "请开始回答")}
            </p>

            {listening && (
              <div className="voice-wave" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
            )}

            {answerRemaining !== null && (
              <p className="answer-countdown">剩余时间：{answerRemaining} 秒</p>
            )}

            {error && <p className="error voice-error">{error}</p>}
            {answerTimerRail}
            <div className="quick-note-anchor quick-note-anchor-voice">
              {renderQuickNoteTrigger("voice")}
              {renderQuickNotePanel("voice")}
            </div>
          </section>

          <section className="voice-transcript" aria-label="语音转文字">
            <div className="voice-transcript-head">
              <span>语音转文字</span>
              {listening && (
                <span className="voice-transcript-live">正在识别…</span>
              )}
            </div>
            <div
              ref={voiceTranscriptRef}
              className="voice-transcript-viewport"
            >
              <p
                className={`voice-transcript-text ${
                  displayedSpeech ? "" : "voice-transcript-placeholder"
                }`}
                aria-live="polite"
              >
                {displayedSpeech || "您说出的话会显示在这里"}
              </p>
            </div>
            <button
              type="button"
              className="voice-finish-button"
              onClick={finishAnswer}
              disabled={!canFinishAnswer}
              title="结束本次回答，立即交给 AI 考官评判"
            >
              结束回答
            </button>
          </section>
        </>
      ) : (
        <>
          <div className="chat-layout text-chat-layout">
          <section
            ref={messagesRef}
            className="messages"
            aria-label="面试对话记录"
            aria-live="polite"
          >
            {messages.length === 0 && !loading && (
              <p className="empty">面试官正在准备第一道问题...</p>
            )}

            {favoriteError && (
              <p
                className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700"
                role="status"
              >
                {favoriteError}
              </p>
            )}

            {messages.map((message, index) => {
              const isAssistant = message.role === "assistant";
              const isLatestAssistant =
                isAssistant && index === messages.length - 1;
              const isTypingLatestQuestion =
                !voiceMode && isLatestAssistant;
              const displayedContent = isTypingLatestQuestion
                ? lastAssistantKey === typedQuestionKey
                  ? lastAssistantChars.slice(0, typedQuestionCount).join("")
                  : ""
                : message.content;
              const existingNote = notes.find(
                (note) =>
                  note.interviewId === interviewId &&
                  note.messageIndex === index
              );
              const noteContent = existingNote
                ? stripHtml(existingNote.content)
                : message.content;
              return (
                <div key={index} className={`message ${message.role}`}>
                  <div className="message-head">
                    <strong>{isAssistant ? "AI 面试官" : "我"}</strong>
                    {isAssistant && (
                      <div className="message-actions">
                        <FavoriteButton
                          active={isFavorite(message.content)}
                          pending={isPending(message.content)}
                          onClick={() =>
                            toggleFavorite(message.content, {
                              position,
                              interviewId,
                              messageIndex: index,
                            })
                          }
                        />
                        <button
                          type="button"
                          className={`note-btn ${
                            existingNote ? "has-note" : ""
                          }`}
                          onClick={() => {
                            setNoteIndex(index);
                            setNoteDraft(noteContent);
                          }}
                          aria-label={existingNote ? "编辑心得" : "记心得"}
                          title={existingNote ? "编辑心得" : "记心得"}
                        >
                          记心得
                        </button>
                      </div>
                    )}
                  </div>
                  <p>{displayedContent}</p>
                </div>
              );
            })}

            {loading && (
              <div className="message assistant">
                <strong>AI 面试官</strong>
                <p>正在思考...</p>
              </div>
            )}
          </section>

            <aside className="side-panel">
              <InterviewerAvatar stressMode={stressMode} size="sm" />
              {renderPauseButton("text")}
              <div className="quick-note-anchor quick-note-anchor-text">
                {renderQuickNoteTrigger("text")}
                {renderQuickNotePanel("text")}
              </div>
            </aside>
            {answerTimerRail}
          </div>

          <section
            className="composer composer-bottom"
            aria-label="回答区域"
          >
            <h2>你的回答</h2>
            <textarea
              className="input"
              rows={3}
              value={input}
              maxLength={textLimit}
              onChange={(event) => setInput(event.target.value.slice(0, textLimit))}
              placeholder={
                englishMode
                  ? "Please answer in English..."
                  : "请输入你的回答..."
              }
            />
            <p
              className={`char-counter ${
                input.length >= textLimit ? "char-full" : ""
              }`}
            >
              已输入 {input.length}/{textLimit} 字
              {input.length >= textLimit ? "（字数已满）" : ""}
            </p>
            <button
              className="send-button"
              onClick={() => submitAnswer(input)}
              disabled={loading || reportLoading || !input.trim() || paused}
            >
              {loading ? "AI 思考中..." : "发送回答"}
            </button>
            {error && <p className="error">{error}</p>}
          </section>
        </>
      )}

      <footer className="end-area">
        <button
          className="end-button"
          onClick={handleManualEnd}
          disabled={loading || reportLoading || messages.length === 0}
        >
          {reportLoading ? "正在生成报告..." : "结束面试并生成报告"}
        </button>
      </footer>

      {noteIndex !== null && (
        <div className="star-modal" role="dialog" aria-label="记录心得">
          <div className="star-modal-card">
            <h3>记录心得</h3>
            <p className="star-modal-q">题目：{messages[noteIndex]?.content}</p>
            <textarea
              className="input"
              rows={5}
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              placeholder="默认已复制题目，可直接写下你的心得..."
            />
            <div className="star-modal-actions">
              <button
                type="button"
                className="text-sm text-gray-500 transition hover:text-black"
                onClick={() => {
                  setNoteIndex(null);
                  setNoteDraft("");
                }}
              >
                取消
              </button>
              <button
                type="button"
                className="rounded-lg bg-black px-4 py-2 text-sm text-white transition hover:bg-gray-800"
                onClick={() => {
                  onAddNote &&
                    onAddNote({
                      interviewId,
                      messageIndex: noteIndex,
                      question: messages[noteIndex]?.content || "",
                      content: noteDraft.trim(),
                    });
                  setNoteIndex(null);
                  setNoteDraft("");
                }}
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
