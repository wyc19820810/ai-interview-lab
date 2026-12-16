"use client";

import { useEffect, useState } from "react";
import WelcomeStep from "./components/WelcomeStep";
import LoginStep from "./components/LoginStep";
import PositionStep from "./components/PositionStep";
import ConfigStep from "./components/ConfigStep";
import InterviewStep from "./components/InterviewStep";
import ReportLandingStep from "./components/ReportLandingStep";
import ReportStep from "./components/ReportStep";
import NextActionsStep from "./components/NextActionsStep";
import NotesStep from "./components/NotesStep";
import LeaderboardStep from "./components/LeaderboardStep";

const NOTES_STORAGE_KEY = "interview-notes-html";
const LEADERBOARD_STORAGE_KEY = "interview-leaderboard";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// 把心得弹窗里的纯文本转成安全的富文本 HTML
function plainToHtml(text) {
  const escaped = escapeHtml(text).replace(/\n/g, "<br>");
  return `<p>${escaped || "<br>"}</p>`;
}

// 每条星标笔记在富文本里渲染为一个带 data-note-id 的块，便于后续定位更新
function buildNoteBlock(note) {
  return (
    `<div class="note-block" data-note-id="${escapeHtml(note.id)}">` +
    `<h3>${escapeHtml(note.question)}</h3>` +
    `<div class="note-content">${note.content || "<p><br></p>"}</div>` +
    `</div>`
  );
}

function updateNoteBlock(html, id, contentHtml) {
  const safeId = escapeHtml(id);
  const re = new RegExp(
    `(<div class="note-block" data-note-id="${safeId}">[\\s\\S]*?<div class="note-content">)[\\s\\S]*?(</div>\\s*</div>)`
  );
  if (!re.test(html)) {
    return html;
  }
  return html.replace(re, `$1${contentHtml || "<p><br></p>"}$2`);
}

async function requestInterviewer(position, messages, config) {
  let response;

  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        position,
        difficulty: config.difficulty,
        stressMode: config.stressMode,
        brainTeaser: config.brainTeaser,
        messages,
      }),
    });
  } catch (error) {
    throw new Error("网络错误，请确认服务已启动后重试。");
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "请求失败，请稍后再试。");
  }

  return { role: "assistant", content: data.reply };
}

async function requestReport(position, messages) {
  let response;

  try {
    response = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ position, messages }),
    });
  } catch (error) {
    throw new Error("网络错误，请确认服务已启动后重试。");
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "生成面试报告失败，请稍后再试。");
  }

  return data;
}

async function requestPlan(position, messages) {
  let response;

  try {
    response = await fetch("/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ position, messages }),
    });
  } catch (error) {
    throw new Error("网络错误，请确认服务已启动后重试。");
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "生成提升方案失败，请稍后再试。");
  }

  return data;
}

export default function Home() {
  const [step, setStep] = useState(0);
  const [nickname, setNickname] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [position, setPosition] = useState("");
  const [difficulty, setDifficulty] = useState("中");
  const [stressMode, setStressMode] = useState(false);
  const [brainTeaser, setBrainTeaser] = useState(false);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  // 面试后流程
  const [reportTab, setReportTab] = useState(null); // "report" | "plan"
  const [improvementPlan, setImprovementPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState("");

  // 全局星标笔记（跨面试保留）
  const [notes, setNotes] = useState([]);
  // 富文本笔记正文（HTML），持久化到 localStorage
  const [notesHtml, setNotesHtml] = useState("");

  // 页面刷新后向后端确认会话，保持真实登录状态
  useEffect(() => {
    let active = true;

    async function restoreLogin() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });

        if (!response.ok) {
          return;
        }

        const data = await response.json();

        if (active && data?.user?.nickname) {
          setNickname(data.user.nickname);
          setStep(2);
        }
      } catch (error) {
        // 网络异常时退回访客状态
      } finally {
        if (active) {
          setAuthLoading(false);
        }
      }
    }

    restoreLogin();

    return () => {
      active = false;
    };
  }, []);

  // 挂载时从 localStorage 恢复富文本笔记
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(NOTES_STORAGE_KEY);
      if (saved) {
        setNotesHtml(saved);
      }
    } catch (error) {
      // 忽略读取失败（如隐私模式）
    }
  }, []);

  // 富文本笔记变化时写入 localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, notesHtml);
    } catch (error) {
      // 忽略写入失败
    }
  }, [notesHtml]);

  function currentConfig() {
    return { nickname, difficulty, stressMode, brainTeaser };
  }

  // 品牌首页「开始」进入登录；已有登录会话时直接进入岗位或配置步骤
  function handleStart(selectedPosition) {
    if (selectedPosition) {
      setPosition(selectedPosition);
    }

    if (!nickname) {
      setStep(1);
      return;
    }

    setStep(selectedPosition ? 3 : 2);
  }

  function handleLogin(user) {
    const name = user?.nickname;

    if (!name) {
      return;
    }

    setNickname(name);
    setStep(position ? 3 : 2);
  }

  async function handleLogout() {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);

    try {
      await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
    } catch (error) {
      // 忽略网络失败，仍清理本地界面状态
    } finally {
      resetSession();
      setNickname("");
      setPosition("");
      setDifficulty("中");
      setStressMode(false);
      setBrainTeaser(false);
      setStep(1);
      setLoggingOut(false);
    }
  }

  function handleSelectPosition(selected) {
    setPosition(selected);
    setStep(3);
  }

  function resetSession() {
    setMessages([]);
    setInput("");
    setError("");
    setLoading(false);
    setReport(null);
    setReportLoading(false);
    setImprovementPlan(null);
    setPlanLoading(false);
    setPlanError("");
    setReportTab(null);
  }

  async function handleEnterInterview() {
    if (loading) {
      return;
    }

    const config = currentConfig();

    setStep(4);
    resetSession();
    setLoading(true);

    try {
      const firstMessage = await requestInterviewer(position, [], config);
      setMessages([firstMessage]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function sendAnswer(rawContent) {
    const content = String(rawContent ?? "").trim();

    if (!content || loading || reportLoading) {
      return;
    }

    const nextMessages = [...messages, { role: "user", content }];

    setMessages(nextMessages);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const aiMessage = await requestInterviewer(position, nextMessages, currentConfig());
      setMessages([...nextMessages, aiMessage]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSend() {
    sendAnswer(input);
  }

  // 结束面试：生成报告后进入 Step 5（手动点击 / 超时 / 答完 都走这里）
  async function handleEndInterview() {
    if (loading || reportLoading || messages.length === 0) {
      return;
    }

    setReportLoading(true);
    setError("");

    try {
      const result = await requestReport(position, messages);
      setReport(result);

      // 把本轮成绩写入本地排行榜（暂无数据库，先存 localStorage）
      try {
        const raw = window.localStorage.getItem(LEADERBOARD_STORAGE_KEY);
        const list = raw ? JSON.parse(raw) : [];
        list.push({
          nickname,
          position,
          totalScore: result.totalScore,
          date: new Date().toISOString(),
        });
        window.localStorage.setItem(
          LEADERBOARD_STORAGE_KEY,
          JSON.stringify(list)
        );
      } catch (error) {
        // 忽略排行榜写入失败
      }

      setReportTab(null);
      setStep(5);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setReportLoading(false);
    }
  }

  // 懒加载个性化提升方案（仅在 Step 6 打开方案 Tab 时调用）
  async function handleLoadPlan() {
    if (improvementPlan || planLoading || messages.length === 0) {
      return;
    }

    setPlanLoading(true);
    setPlanError("");

    try {
      const data = await requestPlan(position, messages);
      setImprovementPlan(data.plan);
    } catch (requestError) {
      setPlanError(requestError.message);
    } finally {
      setPlanLoading(false);
    }
  }

  function goToReport(tab) {
    setReportTab(tab);
    setStep(6);
  }

  // 再来一次：清空本轮对话与产物，回到选岗；全局笔记保留
  function restartInterview() {
    resetSession();
    setStep(2);
  }

  function backToConfig() {
    resetSession();
    setStep(3);
  }

  function handleAddNote(note) {
    // note.content 是心得弹窗里的纯文本，转成安全 HTML 存入富文本
    const contentHtml = note.content
      ? plainToHtml(note.content)
      : plainToHtml(note.question);

    const existingIndex = notes.findIndex(
      (item) => item.messageIndex === note.messageIndex
    );

    if (existingIndex >= 0) {
      const updated = [...notes];
      updated[existingIndex] = {
        ...updated[existingIndex],
        question: note.question,
        content: contentHtml,
      };
      setNotes(updated);
      setNotesHtml((prev) =>
        updateNoteBlock(prev, updated[existingIndex].id, contentHtml)
      );
    } else {
      const newNote = {
        id: `note-${Date.now()}-${notes.length}`,
        messageIndex: note.messageIndex,
        question: note.question,
        content: contentHtml,
        position,
        difficulty,
        createdAt: Date.now(),
      };
      setNotes([...notes, newNote]);
      setNotesHtml((prev) => prev + buildNoteBlock(newNote));
    }
  }

  // 富文本笔记保存：直接接收编辑器的 HTML 字符串
  function handleSaveNotes(html) {
    setNotesHtml(typeof html === "string" ? html : "");
  }

  if (authLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
        <p className="text-sm text-gray-500">正在确认登录状态…</p>
      </div>
    );
  }

  if (step === 0) {
    return <WelcomeStep onStart={handleStart} />;
  }

  if (step === 1) {
    return (
      <LoginStep
        onLogin={handleLogin}
        onBack={() => setStep(0)}
      />
    );
  }

  if (step === 2) {
    return (
      <PositionStep
        onSelect={handleSelectPosition}
        onBack={() => setStep(nickname ? 0 : 1)}
        nickname={nickname}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />
    );
  }

  if (step === 3) {
    return (
      <ConfigStep
        position={position}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        stressMode={stressMode}
        setStressMode={setStressMode}
        brainTeaser={brainTeaser}
        setBrainTeaser={setBrainTeaser}
        onConfirm={handleEnterInterview}
        onBack={() => setStep(2)}
        entering={loading}
      />
    );
  }

  if (step === 5) {
    return (
      <ReportLandingStep
        reportLoading={reportLoading}
        onViewReport={() => goToReport("report")}
        onViewPlan={() => goToReport("plan")}
        onSkip={() => setStep(7)}
      />
    );
  }

  if (step === 6) {
    return (
      <ReportStep
        report={report}
        initialTab={reportTab}
        plan={improvementPlan}
        planLoading={planLoading}
        planError={planError}
        onLoadPlan={handleLoadPlan}
        onBack={() => setStep(5)}
        onNext={() => setStep(7)}
      />
    );
  }

  if (step === 7) {
    return (
      <NextActionsStep
        onViewLeaderboard={() => setStep(9)}
        onRestart={restartInterview}
        onOpenNotes={() => setStep(8)}
      />
    );
  }

  if (step === 8) {
    return (
      <NotesStep
        value={notesHtml}
        onSave={handleSaveNotes}
        onBack={() => setStep(7)}
      />
    );
  }

  if (step === 9) {
    return <LeaderboardStep onBack={() => setStep(7)} />;
  }

  // step === 4（面试间）
  return (
    <InterviewStep
      nickname={nickname}
      position={position}
      difficulty={difficulty}
      stressMode={stressMode}
      brainTeaser={brainTeaser}
      messages={messages}
      loading={loading}
      input={input}
      setInput={setInput}
      error={error}
      notes={notes}
      reportLoading={reportLoading}
      onSend={handleSend}
      onSendText={sendAnswer}
      onEnd={handleEndInterview}
      onBack={backToConfig}
      onAddNote={handleAddNote}
    />
  );
}
