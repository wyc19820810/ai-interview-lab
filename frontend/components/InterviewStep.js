"use client";

import { useEffect, useRef, useState } from "react";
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
}) {
  const dark = stressMode;
  const [voiceMode, setVoiceMode] = useState(false);
  const speechLanguage = englishMode ? "en-US" : "zh-CN";
  const [lastSpeechTranscript, setLastSpeechTranscript] = useState("");

  const { voiceLimit, textLimit } = getDifficulty(difficulty);

  const [globalRemaining, setGlobalRemaining] = useState(
    GLOBAL_INTERVIEW_SECONDS
  );
  const [pendingEnd, setPendingEnd] = useState(false);
  const endedRef = useRef(false);
  const spokenContentRef = useRef("");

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
      onSend(text);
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
          <section className="messages" aria-label="面试对话记录" aria-live="polite">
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
            </aside>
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
              onClick={() => onSend(input)}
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
          onClick={onEnd}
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
