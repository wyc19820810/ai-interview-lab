"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import WelcomeStep from "../components/WelcomeStep";
import LoginStep from "../components/LoginStep";
import ResumeStep from "../components/ResumeStep";
import PositionStep from "../components/PositionStep";
import ConfigStep from "../components/ConfigStep";
import InterviewStep from "../components/InterviewStep";
import ReportLandingStep from "../components/ReportLandingStep";
import NextActionsStep from "../components/NextActionsStep";
import LeaderboardStep from "../components/LeaderboardStep";
import { requestJson } from "../lib/api-client";
import {
  requestInterviewer,
  requestReport,
  requestPlan,
} from "../lib/interview-api";
import {
  buildNoteBlock,
  plainToHtml,
  updateNoteBlock,
} from "../lib/notes";
import {
  LEADERBOARD_STORAGE_KEY,
  NOTES_STORAGE_KEY,
} from "../lib/storage-keys";

const ReportStep = dynamic(() => import("../components/ReportStep"), {
  loading: () => <StepLoading />,
});

const NotesStep = dynamic(() => import("../components/NotesStep"), {
  loading: () => <StepLoading />,
});

function StepLoading() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
      <p className="text-sm text-gray-500">正在加载…</p>
    </div>
  );
}

const STEPS = Object.freeze({
  WELCOME: 0,
  LOGIN: 1,
  RESUME: 2,
  POSITION: 3,
  CONFIG: 4,
  INTERVIEW: 5,
  REPORT_LANDING: 6,
  REPORT: 7,
  NEXT_ACTIONS: 8,
  NOTES: 9,
  LEADERBOARD: 10,
});

function createInterviewId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `interview-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function Home() {
  const [step, setStep] = useState(STEPS.WELCOME);
  const [nickname, setNickname] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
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
  const [interviewId, setInterviewId] = useState("");
  const [resumeSnapshot, setResumeSnapshot] = useState(null);

  // 面试后流程
  const [reportTab, setReportTab] = useState(null); // "report" | "plan"
  const [improvementPlan, setImprovementPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState("");

  // 全局星标笔记（跨面试保留）
  const [notes, setNotes] = useState([]);
  // 富文本笔记正文（HTML），持久化到 localStorage
  const [notesHtml, setNotesHtml] = useState("");
  const [notesReady, setNotesReady] = useState(false);

  // 页面刷新后向后端确认会话，保持真实登录状态
  useEffect(() => {
    let active = true;

    async function restoreLogin() {
      try {
        const data = await requestJson("/api/auth/me", {
          cache: "no-store",
          errorMessage: "确认登录状态失败",
        });

        if (active && data?.user?.nickname) {
          setNickname(data.user.nickname);
          setStep(STEPS.RESUME);
        }
      } catch (error) {
        // 未登录（401）或网络异常时退回访客状态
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
    } finally {
      setNotesReady(true);
    }
  }, []);

  // 富文本笔记变化时写入 localStorage（等首次读取完成后再写入，避免清空旧笔记）
  useEffect(() => {
    if (!notesReady) {
      return;
    }
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, notesHtml);
    } catch (error) {
      // 忽略写入失败
    }
  }, [notesHtml, notesReady]);

  function currentConfig() {
    return { difficulty, stressMode, brainTeaser };
  }

  // 品牌首页「开始」进入登录；已有登录会话时先进入简历步骤
  function handleStart(selectedPosition) {
    if (selectedPosition) {
      setPosition(selectedPosition);
    } else {
      setPosition("");
    }
    setResumeSnapshot(null);

    if (!nickname) {
      setStep(STEPS.LOGIN);
      return;
    }

    setStep(STEPS.RESUME);
  }

  function handleLogin(user) {
    const name = user?.nickname;

    if (!name) {
      return;
    }

    setNickname(name);
    setLogoutError("");
    setResumeSnapshot(null);
    setStep(STEPS.RESUME);
  }

  async function handleLogout() {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);
    setLogoutError("");

    try {
      await requestJson("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
        errorMessage: "退出登录失败，请稍后再试。",
        timeoutMs: 15_000,
      });
    } catch (requestError) {
      // 服务端未能确认退出时保留本地登录态，让用户重试
      setLogoutError(requestError.message || "退出登录失败，请稍后再试。");
      setLoggingOut(false);
      return;
    }

    resetSession();
    setNickname("");
    setPosition("");
    setDifficulty("中");
    setStressMode(false);
    setBrainTeaser(false);
    setResumeSnapshot(null);
    setStep(STEPS.LOGIN);
    setLoggingOut(false);
  }

  function handleSelectPosition(selected) {
    setPosition(selected);
    setStep(STEPS.CONFIG);
  }

  function goAfterResume(snapshot) {
    setResumeSnapshot(snapshot);
    setStep(position ? STEPS.CONFIG : STEPS.POSITION);
  }

  function handleResumeUse(resume) {
    if (!resume?.text) {
      return;
    }

    goAfterResume({
      id: resume.id,
      originalName: resume.originalName,
      text: resume.text,
    });
  }

  function handleResumeSkip() {
    goAfterResume(null);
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
    setInterviewId("");
  }

  async function handleEnterInterview() {
    if (loading) {
      return;
    }

    const config = currentConfig();

    setStep(STEPS.INTERVIEW);
    resetSession();
    setInterviewId(createInterviewId());
    setLoading(true);

    try {
      const firstMessage = await requestInterviewer(
        position,
        [],
        config,
        resumeSnapshot?.text || ""
      );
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
      const aiMessage = await requestInterviewer(
        position,
        nextMessages,
        currentConfig(),
        resumeSnapshot?.text || ""
      );
      setMessages([...nextMessages, aiMessage]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  // 结束面试：生成报告后进入报告导航页（手动点击 / 超时 / 答完 都走这里）
  async function handleEndInterview() {
    if (loading || reportLoading || messages.length === 0) {
      return;
    }

    setReportLoading(true);
    setError("");

    try {
      const result = await requestReport(
        position,
        messages,
        resumeSnapshot?.text || ""
      );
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
      setStep(STEPS.REPORT_LANDING);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setReportLoading(false);
    }
  }

  // 懒加载个性化提升方案（仅在打开方案 Tab 时调用）
  async function handleLoadPlan() {
    if (improvementPlan || planLoading || messages.length === 0) {
      return;
    }

    setPlanLoading(true);
    setPlanError("");

    try {
      const data = await requestPlan(
        position,
        messages,
        resumeSnapshot?.text || ""
      );
      setImprovementPlan(data.plan);
    } catch (requestError) {
      setPlanError(requestError.message);
    } finally {
      setPlanLoading(false);
    }
  }

  function goToReport(tab) {
    setReportTab(tab);
    setStep(STEPS.REPORT);
  }

  // 再来一次：清空本轮对话与产物，重新选择本轮使用的简历；全局笔记保留
  function restartInterview() {
    resetSession();
    setPosition("");
    setResumeSnapshot(null);
    setStep(STEPS.RESUME);
  }

  function backToConfig() {
    resetSession();
    setStep(STEPS.CONFIG);
  }

  function handleAddNote(note) {
    // note.content 是心得弹窗里的纯文本，转成安全 HTML 存入富文本
    const contentHtml = note.content
      ? plainToHtml(note.content)
      : plainToHtml(note.question);

    const existingIndex = notes.findIndex(
      (item) =>
        item.interviewId === note.interviewId &&
        item.messageIndex === note.messageIndex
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
        id: `note-${note.interviewId}-${Date.now()}-${notes.length}`,
        interviewId: note.interviewId,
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

  if (step === STEPS.WELCOME) {
    return <WelcomeStep onStart={handleStart} />;
  }

  if (step === STEPS.LOGIN) {
    return (
      <LoginStep onLogin={handleLogin} onBack={() => setStep(STEPS.WELCOME)} />
    );
  }

  if (step === STEPS.RESUME) {
    return (
      <ResumeStep
        nickname={nickname}
        onUse={handleResumeUse}
        onSkip={handleResumeSkip}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        logoutError={logoutError}
      />
    );
  }

  if (step === STEPS.POSITION) {
    return (
      <PositionStep
        onSelect={handleSelectPosition}
        onBack={() => {
          setPosition("");
          setResumeSnapshot(null);
          setStep(STEPS.RESUME);
        }}
        nickname={nickname}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        logoutError={logoutError}
      />
    );
  }

  if (step === STEPS.CONFIG) {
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
        onBack={() => setStep(STEPS.POSITION)}
        entering={loading}
        resumeName={resumeSnapshot?.originalName || ""}
      />
    );
  }

  if (step === STEPS.REPORT_LANDING) {
    return (
      <ReportLandingStep
        onViewReport={() => goToReport("report")}
        onViewPlan={() => goToReport("plan")}
        onSkip={() => setStep(STEPS.NEXT_ACTIONS)}
      />
    );
  }

  if (step === STEPS.REPORT) {
    return (
      <ReportStep
        report={report}
        initialTab={reportTab}
        plan={improvementPlan}
        planLoading={planLoading}
        planError={planError}
        onLoadPlan={handleLoadPlan}
        onBack={() => setStep(STEPS.REPORT_LANDING)}
        onNext={() => setStep(STEPS.NEXT_ACTIONS)}
      />
    );
  }

  if (step === STEPS.NEXT_ACTIONS) {
    return (
      <NextActionsStep
        onViewLeaderboard={() => setStep(STEPS.LEADERBOARD)}
        onRestart={restartInterview}
        onOpenNotes={() => setStep(STEPS.NOTES)}
      />
    );
  }

  if (step === STEPS.NOTES) {
    return (
      <NotesStep
        value={notesHtml}
        onSave={handleSaveNotes}
        onBack={() => setStep(STEPS.NEXT_ACTIONS)}
      />
    );
  }

  if (step === STEPS.LEADERBOARD) {
    return <LeaderboardStep onBack={() => setStep(STEPS.NEXT_ACTIONS)} />;
  }

  // step === STEPS.INTERVIEW（面试间）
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
      interviewId={interviewId}
      reportLoading={reportLoading}
      onSend={sendAnswer}
      onEnd={handleEndInterview}
      onBack={backToConfig}
      onAddNote={handleAddNote}
    />
  );
}
