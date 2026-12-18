import { requireUser } from "../lib/auth";
import { getPool } from "../lib/db";
import {
  MAX_IMPROVEMENT_PLAN_LENGTH,
  getInterviewDetail,
  noStoreJson,
  parsePositiveInteger,
  serviceError,
} from "../lib/interview-records";

async function getRecordId(context) {
  const params = await context?.params;
  return parsePositiveInteger(params?.id);
}

export async function GET(request, context) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  const interviewId = await getRecordId(context);

  if (!interviewId) {
    return noStoreJson({ error: "无效的面试记录编号。" }, { status: 400 });
  }

  const withOutlines =
    new URL(request.url).searchParams.get("withOutlines") === "1";

  try {
    const interview = await getInterviewDetail(
      auth.user.id,
      interviewId,
      getPool(),
      { withOutlines }
    );

    if (!interview) {
      return noStoreJson({ error: "面试记录不存在。" }, { status: 404 });
    }

    return noStoreJson({ interview });
  } catch (error) {
    return serviceError(error, "读取面试记录失败，请稍后再试。");
  }
}

export async function PATCH(request, context) {
  const auth = await requireUser();

  if (auth.response) {
    return auth.response;
  }

  const interviewId = await getRecordId(context);

  if (!interviewId) {
    return noStoreJson({ error: "无效的面试记录编号。" }, { status: 400 });
  }

  let body;

  try {
    body = await request.json();
  } catch (error) {
    return noStoreJson({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  if (typeof body?.plan !== "string") {
    return noStoreJson({ error: "提升方案数据格式不正确。" }, { status: 400 });
  }

  const plan = body.plan.trim();

  if (!plan) {
    return noStoreJson({ error: "提升方案内容不能为空。" }, { status: 400 });
  }

  if (plan.length > MAX_IMPROVEMENT_PLAN_LENGTH) {
    return noStoreJson({ error: "提升方案内容过长。" }, { status: 400 });
  }

  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT id
         FROM interview_sessions
        WHERE id = ? AND user_id = ?
        LIMIT 1`,
      [interviewId, auth.user.id]
    );

    if (rows.length === 0) {
      return noStoreJson({ error: "面试记录不存在。" }, { status: 404 });
    }

    await pool.execute(
      `UPDATE interview_sessions
          SET improvement_plan = ?
        WHERE id = ? AND user_id = ?`,
      [plan, interviewId, auth.user.id]
    );

    return noStoreJson({ ok: true, plan });
  } catch (error) {
    return serviceError(error, "保存提升方案失败，请稍后再试。");
  }
}
