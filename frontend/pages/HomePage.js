"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import WelcomeStep from "../components/WelcomeStep";
import LoginStep from "../components/LoginStep";
import AppHeader from "../components/AppHeader";
import ResumeStep from "../components/ResumeStep";
import PositionStep from "../components/PositionStep";
import ConfigStep from "../components/ConfigStep";
import InterviewStep from "../components/InterviewStep";
import ReportLandingStep from "../components/ReportLandingStep";
import NextActionsStep from "../components/NextActionsStep";
import LeaderboardStep from "../components/LeaderboardStep";
import { requestJson } from "../lib/api-client";
import { DEFAULT_BRAIN_TEASER_EVERY } from "../../shared/interview-config";
import {
  DEFAULT_ACCOUNT_SETTINGS,
  normalizeAccountSettings,
} from "../../shared/account";
import {
  requestInterviewer,
  requestReport,
  requestPlan,
} from "../lib/interview-api";
import { saveInterview } from "../lib/interview-history-api";
import { plainToHtml } from "../lib/notes";
import { createNoteId } from "../lib/memo-store";
import { useCloudNotes } from "../hooks/useCloudNotes";

const ReportStep = dynamic(() => import("../components/ReportStep"), {
  loading: () => <StepLoading />,
});

const NotesStep = dynamic(() => import("../components/NotesStep"), {
  loading: () => <StepLoading />,
});

const HistoryStep = dynamic(() => import("../components/HistoryStep"), {
  loading: () => <StepLoading />,
});

const FavoritesStep = dynamic(() => import("../components/FavoritesStep"), {
  loading: () => <StepLoading />,
});

const QuestionBankStep = dynamic(
  () => import("../components/QuestionBankStep"),
  {
    loading: () => <StepLoading />,
  }
);

const AdminQuestionBankStep = dynamic(
  () => import("../components/AdminQuestionBankStep"),
  {
    loading: () => <StepLoading />,
  }
);

const AdminLeaderboardStep = dynamic(
  () => import("../components/AdminLeaderboardStep"),
  {
    loading: () => <StepLoading />,
  }
);

const AdminUsersStep = dynamic(
  () => import("../components/AdminUsersStep"),
  {
    loading: () => <StepLoading />,
  }
);

const ReportCenterStep = dynamic(
  () => import("../components/ReportCenterStep"),
  {
    loading: () => <StepLoading />,
  }
);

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
  HISTORY: 11,
  FAVORITES: 12,
  REPORT_CENTER: 13,
  QUESTION_BANK: 14,
  USERS: 15,
});

function createInterviewId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `interview-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getElapsedSeconds(startedAt, endedAt) {
  const start = new Date(startedAt).getTime();
  const end = new Date(endedAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return 0;
  }
  return Math.round((end - start) / 1000);
}

function createEmptyInterviewReport() {
  return {
    knowledge: 0,
    experience: 0,
    communication: 0,
    logic: 0,
    match: 0,
    totalScore: 0,
    feedback: "本场面试尚未完成任何回答，暂无评分。",
  };
}

export default function Home() {
  const [step, setStep] = useState(STEPS.WELCOME);
  const [nickname, setNickname] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountId, setAccountId] = useState(null);
  const [accountSettings, setAccountSettings] = useState({
    ...DEFAULT_ACCOUNT_SETTINGS,
  });
  const [authLoading, setAuthLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [position, setPosition] = useState("");
  const [difficulty, setDifficulty] = useState("中");
  const [stressMode, setStressMode] = useState(false);
  const [brainTeaser, setBrainTeaser] = useState(false);
  const [brainTeaserEvery, setBrainTeaserEvery] = useState(
    DEFAULT_BRAIN_TEASER_EVERY
  );
  const [englishMode, setEnglishMode] = useState(false);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [interviewId, setInterviewId] = useState("");
  const [resumeSnapshot, setResumeSnapshot] = useState(null);
  const [interviewStartedAt, setInterviewStartedAt] = useState("");
  const [interviewEndedAt, setInterviewEndedAt] = useState("");
  const [historyRecordId, setHistoryRecordId] = useState(null);
  const [historySaving, setHistorySaving] = useState(false);
  const [historySaveError, setHistorySaveError] = useState("");
  const [pageReturnStep, setPageReturnStep] = useState(STEPS.RESUME);

  // 面试后流程
  const [reportTab, setReportTab] = useState(null); // "report" | "plan"
  const [reportCenterTab, setReportCenterTab] = useState("report");
  const [improvementPlan, setImprovementPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState("");

  // 全局笔记（含面试间“记心得”自动生成的笔记，登录后跟随账号保存在云端）
  const [notesReloadKey, setNotesReloadKey] = useState(0);
  const {
    notes,
    activeNoteId,
    ready: notesReady,
    saving: notesSaving,
    loadError: notesLoadError,
    saveError: notesSaveError,
    selectNote,
    createNote,
    updateNote,
    deleteNote,
    retrySave: retryNotesSave,
    flushPendingSaves,
    hasUnsavedChanges: hasUnsavedNotes,
  } = useCloudNotes(Boolean(nickname), notesReloadKey, accountId ?? "guest");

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
          const admin = data.user.role === "admin";
          setIsAdmin(admin);
          setAccountId(data.user.id ?? null);
          const settings = normalizeAccountSettings(data.user.settings);
          setAccountSettings(settings);
          applyAccountSettings(settings);
          setStep(admin ? STEPS.WELCOME : STEPS.RESUME);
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

  function currentConfig() {
    return {
      difficulty,
      stressMode,
      brainTeaser,
      brainTeaserEvery,
      englishMode,
    };
  }

  function applyAccountSettings(value) {
    const settings = normalizeAccountSettings(value);
    setDifficulty(settings.difficulty);
    setStressMode(settings.stressMode);
    setBrainTeaser(settings.brainTeaser);
    setBrainTeaserEvery(settings.brainTeaserEvery);
    setEnglishMode(settings.englishMode);
    return settings;
  }

  // 保存个人资料时同步最新昵称/角色；偏好只更新为“下次开新面试的默认值”，
  // 不覆盖用户正在编辑的本轮面试配置。
  function handleAccountUpdated(user) {
    if (!user?.nickname) {
      return;
    }
    setNickname(user.nickname);
    setIsAdmin(user.role === "admin");
    if (user.id != null) {
      setAccountId(user.id);
    }
    setAccountSettings(normalizeAccountSettings(user.settings));
  }

  // 品牌首页按登录状态显示「登录」；管理员主按钮进入管理中心，也可从次级入口开始模拟面试
  function handleStart() {
    if (!nickname) {
      setStep(STEPS.LOGIN);
      return;
    }

    if (isAdmin) {
      setPageReturnStep(STEPS.WELCOME);
      setStep(STEPS.QUESTION_BANK);
      return;
    }

    applyAccountSettings(accountSettings);
    setPosition("");
    setResumeSnapshot(null);
    setStep(STEPS.RESUME);
  }

  function handleLogin(user) {
    const name = user?.nickname;

    if (!name) {
      return;
    }

    setNickname(name);
    const admin = user?.role === "admin";
    setIsAdmin(admin);
    setAccountId(user?.id ?? null);
    setLogoutError("");
    resetSession();
    setPosition("");
    const settings = normalizeAccountSettings(user?.settings);
    setAccountSettings(settings);
    applyAccountSettings(settings);
    setResumeSnapshot(null);
    setStep(admin ? STEPS.WELCOME : STEPS.RESUME);
  }

  async function handleLogout() {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);
    setLogoutError("");

    try {
      // 先等正在保存/待保存的笔记写入云端，避免退出后丢失最后的修改。
      await flushPendingSaves();
      if (hasUnsavedNotes()) {
        setLogoutError("有笔记尚未保存到云端，请先点击笔记页的“重试保存”后再退出登录。");
        setLoggingOut(false);
        return;
      }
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
    setIsAdmin(false);
    setAccountId(null);
    const defaults = { ...DEFAULT_ACCOUNT_SETTINGS };
    setAccountSettings(defaults);
    applyAccountSettings(defaults);
    setPosition("");
    setResumeSnapshot(null);
    setStep(STEPS.LOGIN);
    setLoggingOut(false);
  }

  // 切换账号时保留当前会话：若未登录其他账号便返回首页，仍可用原账号继续
  function handleSwitchAccount() {
    setLogoutError("");
    setStep(STEPS.LOGIN);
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
    setInterviewStartedAt("");
    setInterviewEndedAt("");
    setHistoryRecordId(null);
    setHistorySaving(false);
    setHistorySaveError("");
    setPageReturnStep(STEPS.RESUME);
    setReportCenterTab("report");
  }

  async function handleEnterInterview() {
    if (loading) {
      return;
    }

    const config = currentConfig();
    const nextInterviewId = createInterviewId();

    setStep(STEPS.INTERVIEW);
    resetSession();
    setInterviewId(nextInterviewId);
    setInterviewStartedAt(new Date().toISOString());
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

  async function persistInterview(
    result,
    { plan = null, endedAt = null, messagesOverride = null } = {}
  ) {
    if (!result || !interviewId) {
      return null;
    }

    setHistorySaving(true);
    setHistorySaveError("");

    try {
      const saved = await saveInterview({
        interviewId,
        position,
        difficulty,
        stressMode,
        brainTeaser,
        messages: Array.isArray(messagesOverride) ? messagesOverride : messages,
        report: result,
        resumeName: resumeSnapshot?.originalName || "",
        resumeText: resumeSnapshot?.text || "",
        startedAt: interviewStartedAt || new Date().toISOString(),
        endedAt: endedAt || interviewEndedAt || new Date().toISOString(),
        ...(plan ? { plan } : {}),
      });

      if (!saved?.id) {
        throw new Error("服务端未返回保存后的面试记录，请重试。");
      }

      setHistoryRecordId(saved.id);
      return saved;
    } catch (requestError) {
      setHistorySaveError(
        requestError.message || "保存面试记录失败，请稍后再试。"
      );
      return null;
    } finally {
      setHistorySaving(false);
    }
  }

  // 结束面试：生成报告后进入报告导航页（手动点击 / 超时 / 答完 都走这里）
  async function handleEndInterview(options = {}) {
    const { excludeLastQuestion = false } = options || {};
    if (loading || reportLoading || messages.length === 0) {
      return;
    }

    const lastMessage = messages[messages.length - 1];
    const scoredMessages =
      excludeLastQuestion && lastMessage?.role === "assistant"
        ? messages.slice(0, -1)
        : messages;

    const endedAt = new Date().toISOString();
    setInterviewEndedAt(endedAt);
    setReportLoading(true);
    setError("");

    try {
      if (scoredMessages.length === 0) {
        setReport(createEmptyInterviewReport());
        setMessages([]);
        setReportTab(null);
        setStep(STEPS.REPORT_LANDING);
        return;
      }

      const result = await requestReport(
        position,
        scoredMessages,
        resumeSnapshot?.text || "",
        { endedAt, brainTeaser }
      );
      setReport(result);

      setReportTab(null);
      setMessages(scoredMessages);
      await persistInterview(result, {
        endedAt,
        messagesOverride: scoredMessages,
      });
      setStep(STEPS.REPORT_LANDING);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setReportLoading(false);
    }
  }

  // 懒加载个性化提升方案（仅在打开方案 Tab 时调用）
  async function handleLoadPlan(force = false) {
    if ((improvementPlan && !force) || planLoading || messages.length === 0) {
      return;
    }

    setPlanLoading(true);
    setPlanError("");

    try {
      const data = await requestPlan(
        position,
        messages,
        resumeSnapshot?.text || "",
        report,
        { brainTeaser }
      );
      setImprovementPlan(data.plan);

      if (report) {
        await persistInterview(report, { plan: data.plan });
      }
    } catch (requestError) {
      setPlanError(requestError.message);
    } finally {
      setPlanLoading(false);
    }
  }

  async function handleRetrySave() {
    if (!report || historySaving) {
      return;
    }

    await persistInterview(report, {
      plan: improvementPlan || null,
    });
  }

  function openPage(targetStep) {
    if (targetStep === step) {
      return;
    }

    setPageReturnStep(step);
    setStep(targetStep);
  }

  function closePage() {
    setStep(pageReturnStep === step ? STEPS.RESUME : pageReturnStep);
  }

  function handleOpenHistory() {
    openPage(STEPS.HISTORY);
  }

  function handleOpenFavorites() {
    openPage(STEPS.FAVORITES);
  }

  function handleOpenQuestionBank() {
    openPage(STEPS.QUESTION_BANK);
  }

  function handleOpenReport() {
    setReportCenterTab("report");
    if (step !== STEPS.REPORT_CENTER) {
      openPage(STEPS.REPORT_CENTER);
    }
  }

  function handleOpenPlan() {
    setReportCenterTab("plan");
    if (step !== STEPS.REPORT_CENTER) {
      openPage(STEPS.REPORT_CENTER);
    }
  }

  function handleOpenNotes() {
    openPage(STEPS.NOTES);
  }

  function handleOpenLeaderboard() {
    openPage(STEPS.LEADERBOARD);
  }

  function handleOpenUsers() {
    openPage(STEPS.USERS);
  }

  function handleGoHome() {
    resetSession();
    setPosition("");
    setResumeSnapshot(null);
    setStep(STEPS.WELCOME);
  }

  function goToReport(tab) {
    setReportTab(tab);
    setStep(STEPS.REPORT);
  }

  // 再来一次：清空本轮对话与产物，重新选择本轮使用的简历；全局笔记保留
  function restartInterview() {
    resetSession();
    applyAccountSettings(accountSettings);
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
    const now = Date.now();
    const contentHtml = note.content
      ? plainToHtml(note.content)
      : plainToHtml(note.question);

    const existing = notes.find(
      (item) =>
        item.interviewId === note.interviewId &&
        item.messageIndex === note.messageIndex
    );

    if (existing) {
      updateNote(existing.id, {
        question: note.question,
        content: contentHtml,
      });
      return;
    }

    createNote({
      id: createNoteId("note"),
      interviewId: note.interviewId,
      messageIndex: note.messageIndex,
      question: note.question,
      content: contentHtml,
      position,
      difficulty,
      createdAt: now,
      updatedAt: now,
    });
  }

  function handleSaveQuickNote(text) {
    if (!notesReady) {
      return false;
    }

    const content = typeof text === "string" ? text.trim() : "";
    if (!content) {
      return false;
    }

    createNote({
      id: createNoteId("note"),
      interviewId,
      content: plainToHtml(content),
      position,
      difficulty,
    });
    return true;
  }

  function handleSelectNote(id) {
    selectNote(id);
  }

  function handleCreateNote() {
    createNote();
  }

  function handleChangeNoteContent(id, html) {
    updateNote(id, { content: typeof html === "string" ? html : "" });
  }

  function handleRenameNote(id, title) {
    updateNote(id, { title: typeof title === "string" ? title : "" });
  }

  function handleDeleteNote(id) {
    deleteNote(id);
  }

  function getHeaderActive() {
    if (step === STEPS.HISTORY) {
      return "history";
    }

    if (step === STEPS.FAVORITES) {
      return "favorites";
    }

    if (step === STEPS.QUESTION_BANK) {
      return "questionBank";
    }

    if (step === STEPS.NOTES) {
      return "notes";
    }

    if (step === STEPS.LEADERBOARD) {
      return "leaderboard";
    }

    if (step === STEPS.USERS) {
      return "users";
    }

    if (step === STEPS.REPORT_CENTER) {
      return reportCenterTab === "plan" ? "plan" : "report";
    }

    if (step === STEPS.REPORT) {
      return reportTab === "plan" ? "plan" : "report";
    }

    if (
      [
        STEPS.RESUME,
        STEPS.POSITION,
        STEPS.CONFIG,
        STEPS.REPORT_LANDING,
        STEPS.NEXT_ACTIONS,
      ].includes(step)
    ) {
      return "new";
    }

    return "";
  }

  function withHeader(content) {
    return (
      <div className="app-shell">
        <AppHeader
          nickname={nickname}
          admin={isAdmin}
          active={getHeaderActive()}
          loggingOut={loggingOut}
          logoutError={logoutError}
          onGoHome={handleGoHome}
          onNewInterview={restartInterview}
          onOpenHistory={handleOpenHistory}
          onOpenFavorites={handleOpenFavorites}
          onOpenQuestionBank={handleOpenQuestionBank}
          onOpenReport={handleOpenReport}
          onOpenPlan={handleOpenPlan}
          onOpenNotes={handleOpenNotes}
          onOpenLeaderboard={handleOpenLeaderboard}
          onOpenUsers={handleOpenUsers}
          onLogout={handleLogout}
          onSwitchAccount={handleSwitchAccount}
          onProfileUpdated={handleAccountUpdated}
        />
        <main className="app-main">{content}</main>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-10">
        <p className="text-sm text-gray-500">正在确认登录状态…</p>
      </div>
    );
  }

  if (step === STEPS.WELCOME) {
    return (
      <WelcomeStep
        onStart={handleStart}
        onStartInterview={restartInterview}
        loggedIn={Boolean(nickname)}
        admin={isAdmin}
        nickname={nickname}
        onSwitchAccount={handleSwitchAccount}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        logoutError={logoutError}
        onProfileUpdated={handleAccountUpdated}
      />
    );
  }

  if (step === STEPS.LOGIN) {
    return (
      <LoginStep onLogin={handleLogin} onBack={() => setStep(STEPS.WELCOME)} />
    );
  }

  if (step === STEPS.RESUME) {
    return withHeader(
      <ResumeStep
        onUse={handleResumeUse}
        onSkip={handleResumeSkip}
      />
    );
  }

  if (step === STEPS.POSITION) {
    return withHeader(
      <PositionStep
        onSelect={handleSelectPosition}
        onBack={() => {
          setPosition("");
          setResumeSnapshot(null);
          setStep(STEPS.RESUME);
        }}
      />
    );
  }

  if (step === STEPS.CONFIG) {
    return withHeader(
      <ConfigStep
        position={position}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        stressMode={stressMode}
        setStressMode={setStressMode}
        brainTeaser={brainTeaser}
        setBrainTeaser={setBrainTeaser}
        brainTeaserEvery={brainTeaserEvery}
        setBrainTeaserEvery={setBrainTeaserEvery}
        englishMode={englishMode}
        setEnglishMode={setEnglishMode}
        onConfirm={handleEnterInterview}
        onBack={() => setStep(STEPS.POSITION)}
        entering={loading}
        resumeName={resumeSnapshot?.originalName || ""}
      />
    );
  }

  if (step === STEPS.REPORT_LANDING) {
    return withHeader(
      <ReportLandingStep
        onViewReport={() => goToReport("report")}
        onViewPlan={() => goToReport("plan")}
        onSkip={() => setStep(STEPS.NEXT_ACTIONS)}
        score={report?.totalScore ?? 0}
        answeredCount={
          messages.filter((message) => message.role === "user").length
        }
        elapsedSeconds={getElapsedSeconds(
          interviewStartedAt,
          interviewEndedAt
        )}
        historySaved={Boolean(historyRecordId)}
        historySaving={historySaving}
        historySaveError={historySaveError}
        onRetrySave={handleRetrySave}
      />
    );
  }

  if (step === STEPS.REPORT) {
    return withHeader(
      <ReportStep
        report={report}
        position={position}
        initialTab={reportTab}
        plan={improvementPlan}
        planLoading={planLoading}
        planError={planError}
        onLoadPlan={handleLoadPlan}
        onRegeneratePlan={() => handleLoadPlan(true)}
        onTabChange={setReportTab}
        onBack={() => setStep(STEPS.REPORT_LANDING)}
        onNext={() => setStep(STEPS.NEXT_ACTIONS)}
        historySaveError={historySaveError}
        historySaving={historySaving}
        onRetrySave={handleRetrySave}
      />
    );
  }

  if (step === STEPS.NEXT_ACTIONS) {
    return withHeader(
      <NextActionsStep
        onViewLeaderboard={handleOpenLeaderboard}
        onRestart={restartInterview}
        onOpenNotes={handleOpenNotes}
        historySaveError={historySaveError}
        historySaving={historySaving}
        onRetrySave={handleRetrySave}
      />
    );
  }

  if (step === STEPS.NOTES) {
    return withHeader(
      <NotesStep
        notes={notes}
        activeNoteId={activeNoteId}
        ready={notesReady}
        saveError={notesSaveError}
        saving={notesSaving}
        loadError={notesLoadError}
        onRetryLoad={() => setNotesReloadKey((key) => key + 1)}
        onRetrySave={retryNotesSave}
        onSelect={handleSelectNote}
        onCreate={handleCreateNote}
        onRenameNote={handleRenameNote}
        onDeleteNote={handleDeleteNote}
        onChangeContent={handleChangeNoteContent}
        onBack={closePage}
      />
    );
  }

  if (step === STEPS.LEADERBOARD) {
    return withHeader(
      isAdmin ? (
        <AdminLeaderboardStep />
      ) : (
        <LeaderboardStep onBack={closePage} />
      )
    );
  }

  if (step === STEPS.HISTORY) {
    return withHeader(<HistoryStep />);
  }

  if (step === STEPS.FAVORITES) {
    return withHeader(<FavoritesStep />);
  }

  if (step === STEPS.QUESTION_BANK) {
    return withHeader(
      isAdmin ? <AdminQuestionBankStep /> : <QuestionBankStep />
    );
  }

  if (step === STEPS.USERS && isAdmin) {
    return withHeader(<AdminUsersStep />);
  }

  if (step === STEPS.REPORT_CENTER) {
    return withHeader(
      <ReportCenterStep
        tab={reportCenterTab}
        onTabChange={setReportCenterTab}
        onNewInterview={restartInterview}
      />
    );
  }

  // step === STEPS.INTERVIEW（面试间）
  return (
    <InterviewStep
      nickname={nickname}
      position={position}
      difficulty={difficulty}
      stressMode={stressMode}
      brainTeaser={brainTeaser}
      englishMode={englishMode}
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
      onSaveQuickNote={handleSaveQuickNote}
    />
  );
}
