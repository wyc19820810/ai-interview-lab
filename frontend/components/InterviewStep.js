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
  const [textAnswerRemaining, setTextAnswerRemaining] = useState(null);
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [quickNoteDraft, setQuickNoteDraft] = useState("");
  const [quickNoteStatus, setQuickNoteStatus] = useState("");
  const quickNoteTextareaRef = useRef(null);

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
  const waitingForAnswer =
    !loading &&
    !reportLoading &&
    !pendingEnd &&
    lastMessage?.role === "assistant";
  const textTimerActive = !voiceMode && waitingForAnswer;

  // 全局倒计时：进入面试即开始，每秒递减
  useEffect(() => {
    if (globalRemaining <= 0) {
      return;
    }
    const id = setInterval(() => {
      setGlobalRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // 总时长归零：标记待结束
  useEffect(() => {
    if (globalRemaining === 0) {
      setPendingEnd(true);
    }
  }, [globalRemaining]);

  // 题目答完：达到最大题数后，等当前这一轮结束再触发结束
  useEffect(() => {
    const answerCount = messages.filter((message) => message.role === "user").length;
    if (answerCount >= MAX_ANSWERS && !pendingEnd && !loading) {
      setPendingEnd(true);
    }
  }, [messages, pendingEnd, loading]);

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

  // 文字面试每题倒计时：题目就绪后开始，到点自动提交当前输入或超时兜底
  useEffect(() => {
    if (!textTimerActive) {
      setTextAnswerRemaining(null);
      textTimerFiredRef.current = false;
      return undefined;
    }

    const totalSeconds = Math.max(0, Math.round(Number(textAnswerLimit) || 0));
    if (!totalSeconds) {
      setTextAnswerRemaining(null);
      return undefined;
    }

    const deadline = Date.now() + totalSeconds * 1000;
    textTimerFiredRef.current = false;
    setTextAnswerRemaining(totalSeconds);

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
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
  }, [
    textTimerActive,
    textAnswerLimit,
    englishMode,
    submitAnswer,
  ]);

  // 语音模式：AI 的最新回复自动朗读；切换到语音模式时也朗读当前最后一句
  useEffect(() => {
    if (!voiceMode) {
      return;
    }

    const last = messages[messages.length - 1];

    if (last && last.role === "assistant") {
      spokenContentRef.current = last.content;
      speak(last.content);
    } else if (loading) {
      setStatus("面试官正在思考...");
    } else if (!listening) {
      setStatus("请开始回答");
    }

    return () => {
      cancelSpeak();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, voiceMode, loading]);

  const badgeBase = "rounded-full px-3 py-1 text-xs font-medium";
  const displayedSpeech = (interimText || lastSpeechTranscript || "").trim();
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
              onClick={() => setVoiceMode(true)}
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

            {!supported && (
              <p className="voice-warning">
                当前浏览器不支持语音识别，请使用 Chrome 或 Edge 浏览器，并允许麦克风权限。
              </p>
            )}

            <p className="voice-status">
              {loading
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
            <p
              className={`voice-transcript-text ${
                displayedSpeech ? "" : "voice-transcript-placeholder"
              }`}
              aria-live="polite"
            >
              {displayedSpeech || "您说出的话会显示在这里"}
            </p>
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
                  <p>{message.content}</p>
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
              disabled={loading || reportLoading || !input.trim()}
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
