import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import {
  DIFFICULTY_OPTIONS,
  normalizePosition,
  POSITION_VALUES,
} from "../../shared/interview-config";
import {
  normalizeInterviewMessages,
  validateInterviewMessages,
} from "../lib/messages";
import { normalizeResumeContext } from "../../shared/resume-config";
import {
  MAX_IMPROVEMENT_PLAN_LENGTH,
  getInterviewDetail,
  noStoreJson,
  normalizeResumeName,
  serializeInterviewListItem,
  serviceError,
  validateInterviewReport,
} from "../lib/interview-records";
import { syncLeaderboardAfterNewInterview } from "../lib/leaderboard";

const MAX_INTERVIEW_ID_LENGTH = 64;
const INTERVIEW_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

function parseRecordDate(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizePlan(value) {
  if (value === undefined || value === null || value === "") {
    return { plan: null };
  }

  if (typeof value !== "string") {
    return { error: "提升方案数据格式不正确。" };
  }

  const plan = value.trim();

  if (!plan) {
    return { plan: null };
  }

  if (plan.length > MAX_IMPROVEMENT_PLAN_LENGTH) {
    return { error: "提升方案内容过长。" };
  }

  return { plan };
}

export async function GET() {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  try {
    const [rows] = await getPool().execute(
      `SELECT s.id, s.client_id, s.position, s.difficulty, s.stress_mode,
              s.brain_teaser, s.resume_name, s.total_score, s.started_at,
              s.ended_at, s.created_at,
              (SELECT COUNT(*) FROM interview_messages m
                WHERE m.interview_id = s.id) AS message_count,
              (s.improvement_plan IS NOT NULL
                AND s.improvement_plan <> '') AS has_plan
         FROM interview_sessions s
        WHERE s.user_id = ?
        ORDER BY s.ended_at DESC, s.id DESC
        LIMIT 100`,
      [auth.user.id]
    );

    return noStoreJson({
      interviews: rows.map(serializeInterviewListItem),
    });
  } catch (error) {
    return serviceError(error, "读取面试记录失败，请稍后再试。");
  }
}

export async function POST(request) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  let body;

  try {
    body = await request.json();
  } catch (error) {
    return noStoreJson({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const payload = body || {};
  const interviewId =
    typeof payload.interviewId === "string" ? payload.interviewId.trim() : "";
  const normalizedPosition = normalizePosition(payload.position);

  if (
    !interviewId ||
    interviewId.length > MAX_INTERVIEW_ID_LENGTH ||
    !INTERVIEW_ID_PATTERN.test(interviewId)
  ) {
    return noStoreJson({ error: "面试记录标识格式不正确。" }, { status: 400 });
  }

  if (!POSITION_VALUES.includes(normalizedPosition)) {
    return noStoreJson({ error: "请选择有效的面试岗位。" }, { status: 400 });
  }

  if (!DIFFICULTY_OPTIONS.some((item) => item.value === payload.difficulty)) {
    return noStoreJson({ error: "面试难度不正确。" }, { status: 400 });
  }

  const messageError = validateInterviewMessages(payload.messages, {
    emptyMessage: "面试对话为空，无法保存面试记录。",
  });

  if (messageError) {
    return noStoreJson({ error: messageError }, { status: 400 });
  }

  const reportResult = validateInterviewReport(
    payload.report,
    normalizedPosition
  );

  if (reportResult.error) {
    return noStoreJson({ error: reportResult.error }, { status: 400 });
  }

  const resume = normalizeResumeContext(payload.resumeText ?? "");

  if (!resume.ok) {
    return noStoreJson({ error: resume.error }, { status: 400 });
  }

  const planResult = normalizePlan(payload.plan);

  if (planResult.error) {
    return noStoreJson({ error: planResult.error }, { status: 400 });
  }

  const report = reportResult.report;
  const messages = normalizeInterviewMessages(payload.messages);
  const resumeName = normalizeResumeName(payload.resumeName);
  const historyComparisonJson = report.historyComparison
    ? JSON.stringify(report.historyComparison)
    : null;
  const reportAnalysisJson =
    report.strengths || report.weaknesses
      ? JSON.stringify({
          strengths: report.strengths || [],
          weaknesses: report.weaknesses || [],
        })
      : null;
  const endedAt = parseRecordDate(payload.endedAt) || new Date();
  let startedAt = parseRecordDate(payload.startedAt) || endedAt;

  if (startedAt.getTime() > endedAt.getTime()) {
    startedAt = endedAt;
  }

  const pool = getPool();
  let connection;
  let interviewRecordId;
  let created = false;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [existing] = await connection.execute(
      `SELECT id
         FROM interview_sessions
        WHERE user_id = ? AND client_id = ?
        LIMIT 1
        FOR UPDATE`,
      [auth.user.id, interviewId]
    );

    if (existing.length > 0) {
      interviewRecordId = Number(existing[0].id);
      await connection.execute(
        `UPDATE interview_sessions
            SET position = ?, difficulty = ?, stress_mode = ?, brain_teaser = ?,
                resume_name = ?, resume_text = ?, knowledge = ?, experience = ?,
                communication = ?, logic = ?, match_score = ?, total_score = ?,
                feedback = ?,
                report_analysis = ?,
                history_comparison = ?,
                improvement_plan = COALESCE(?, improvement_plan),
                started_at = ?, ended_at = ?
          WHERE id = ? AND user_id = ?`,
        [
          normalizedPosition,
          payload.difficulty,
          payload.stressMode ? 1 : 0,
          payload.brainTeaser ? 1 : 0,
          resumeName,
          resume.text,
          report.knowledge,
          report.experience,
          report.communication,
          report.logic,
          report.match,
          report.totalScore,
          report.feedback,
          reportAnalysisJson,
          historyComparisonJson,
          planResult.plan,
          startedAt,
          endedAt,
          interviewRecordId,
          auth.user.id,
        ]
      );
      await connection.execute(
        "DELETE FROM interview_messages WHERE interview_id = ?",
        [interviewRecordId]
      );
    } else {
      const [result] = await connection.execute(
        `INSERT INTO interview_sessions
           (user_id, client_id, position, difficulty, stress_mode, brain_teaser,
            resume_name, resume_text, knowledge, experience, communication,
             logic, match_score, total_score, feedback, report_analysis,
             history_comparison,
             improvement_plan, started_at, ended_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          auth.user.id,
          interviewId,
          normalizedPosition,
          payload.difficulty,
          payload.stressMode ? 1 : 0,
          payload.brainTeaser ? 1 : 0,
          resumeName,
          resume.text,
          report.knowledge,
          report.experience,
          report.communication,
          report.logic,
          report.match,
          report.totalScore,
          report.feedback,
          reportAnalysisJson,
          historyComparisonJson,
          planResult.plan,
          startedAt,
          endedAt,
        ]
      );
      interviewRecordId = Number(result.insertId);
      created = true;
      await syncLeaderboardAfterNewInterview(connection, {
        userId: auth.user.id,
        interviewRecordId,
        position: normalizedPosition,
        totalScore: report.totalScore,
        recordedAt: endedAt,
      });
    }

    for (const [index, message] of messages.entries()) {
      await connection.execute(
        `INSERT INTO interview_messages
           (interview_id, message_index, role, content)
         VALUES (?, ?, ?, ?)`,
        [interviewRecordId, index, message.role, message.content]
      );
    }

    await connection.commit();
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        // 忽略回滚失败
      }
    }

    return serviceError(error, "保存面试记录失败，请稍后再试。");
  } finally {
    if (connection) {
      connection.release();
    }
  }

  try {
    const interview = await getInterviewDetail(
      auth.user.id,
      interviewRecordId
    );

    return noStoreJson(
      { interview },
      { status: created ? 201 : 200 }
    );
  } catch (error) {
    return serviceError(
      error,
      "面试记录已保存，但读取结果失败，请刷新重试。"
    );
  }
}
